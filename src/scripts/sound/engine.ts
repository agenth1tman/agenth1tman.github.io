// The sound engine: one AudioContext, a master gain and two buses (ui and
// ambience). Nothing plays until the visitor turns sound on with a click (the
// boot gate or the header toggle). The choice is remembered; the audio ducks
// when the tab is hidden; every voice is rate-limited. Voices with a recorded
// clip wait for it to load, and fall back to the synthesized voice only if it
// fails.
import { voices, hum, chatter, type Kit } from './voices';
import { clips, playClip } from './clips';

const KEY = 'file.sound';
const LEVEL = { master: 0.8, ui: 0.55, ambience: 0.5 };

/** Shortest gap between two plays of the same voice, in ms. */
const LIMIT: Record<string, number> = {
  tick: 45,
  type: 32,
  static: 180,
  stamp: 90,
  strike: 200,
  blip: 80,
  squelch: 300,
  power: 2000,
  lamp: 2000,
  flash: 3000,
  rack: 20000,
  drawer: 250,
  shut: 250,
  rattle: 380,
  paper: 90,
};

export type VoiceName = keyof typeof voices;

function stored(): 'on' | 'off' | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'on' || v === 'off' ? v : null;
  } catch {
    return null;
  }
}

class Engine {
  private kit: Kit | null = null;
  private master: GainNode | null = null;
  private ui: GainNode | null = null;
  private ambience: GainNode | null = null;
  private stopHum: (() => void) | null = null;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private last = new Map<string, number>();
  private listeners = new Set<(on: boolean) => void>();
  on = false;

  /** The remembered choice, or null on a first visit. */
  readonly saved = stored();

  /** Create (or wake) the AudioContext. Call from inside a user gesture. */
  private wake() {
    // iOS mutes web audio in silent mode unless the session says this is
    // playback the visitor asked for (Safari 17+). Only ever set after a click.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    if (!this.kit) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return false;
      const ctx = new Ctx();
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.kit = { ctx, noise };
      this.master = ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(ctx.destination);
      this.ui = ctx.createGain();
      this.ui.gain.value = LEVEL.ui;
      this.ui.connect(this.master);
      this.ambience = ctx.createGain();
      this.ambience.gain.value = LEVEL.ambience;
      this.ambience.connect(this.master);
      document.addEventListener('visibilitychange', () => this.duck(document.hidden));
      this.load(ctx);
    }
    // 'interrupted' is iOS (a call, another app took the audio).
    if (this.kit.ctx.state !== 'running') void this.kit.ctx.resume();
    return true;
  }

  /** Decodes the recorded clips in the background. A failed load resolves to null. */
  private load(ctx: AudioContext) {
    const data = import('./clip-data').then((m) => m.data);
    for (const name of Object.keys(clips)) {
      this.buffers.set(
        name,
        data
          .then((d) => fetch(d[name]))
          .then((r) => r.arrayBuffer())
          .then((bytes) => ctx.decodeAudioData(bytes))
          .catch(() => null),
      );
    }
  }

  private ramp(to: number, seconds: number) {
    if (!this.kit || !this.master) return;
    const now = this.kit.ctx.currentTime;
    const g = this.master.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(g.value, 0.0001), now);
    g.exponentialRampToValueAtTime(Math.max(to, 0.0001), now + seconds);
  }

  private duck(hidden: boolean) {
    if (!this.on) return;
    this.ramp(hidden ? 0 : LEVEL.master, hidden ? 0.25 : 0.6);
  }

  /** Turn sound on or off. Turning it on must happen inside a user gesture. */
  set(on: boolean, { persist = true } = {}) {
    if (persist) {
      try {
        localStorage.setItem(KEY, on ? 'on' : 'off');
      } catch {}
    }
    if (on === this.on) return;
    if (on && !this.wake()) return;
    this.on = on;
    if (on) {
      this.ramp(LEVEL.master, 0.15);
      if (this.kit && this.ambience && !this.stopHum) this.stopHum = hum(this.kit, this.ambience);
    } else {
      this.ramp(0, 0.2);
      this.stopHum?.();
      this.stopHum = null;
    }
    for (const fn of this.listeners) fn(on);
  }

  /**
   * Leaving the page: fade everything out (the hum, whatever is still ringing)
   * so the browser never cuts a sound off mid-wave, which clicks. The choice
   * itself is unchanged; `restore()` brings it back if the page stays.
   */
  fadeOut(seconds = 0.3) {
    if (this.on) this.ramp(0, seconds);
  }

  restore() {
    if (this.on && !document.hidden) this.ramp(LEVEL.master, 0.3);
  }

  /** Called with the new state whenever sound is switched. */
  onChange(fn: (on: boolean) => void) {
    this.listeners.add(fn);
  }

  /**
   * Pages without the boot gate: if sound was left on, start it at the
   * visitor's first click or key press (browsers block audio before one).
   */
  resumeOnGesture() {
    if (this.saved !== 'on') return;
    const go = () => {
      removeEventListener('pointerdown', go, true);
      removeEventListener('keydown', go, true);
      this.set(true, { persist: false });
    };
    addEventListener('pointerdown', go, true);
    addEventListener('keydown', go, true);
  }

  /**
   * Start a looping voice (the walkie-talkie's chatter). Returns its stop
   * function, or null if sound is off.
   */
  loop(name: 'chatter'): (() => void) | null {
    if (!this.on || !this.kit || !this.ui || document.hidden) return null;
    void name;
    return chatter(this.kit, this.ui, this.radioCalls());
  }

  /** The walkie-talkie's recorded calls, fetched and decoded on first use. */
  private calls: Promise<AudioBuffer[]> | null = null;
  private radioCalls() {
    const ctx = this.kit!.ctx;
    this.calls ??= import('./radio-data')
      .then(({ calls }) => Promise.all(calls.map((url) => fetch(url).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)))))
      .catch(() => [] as AudioBuffer[]);
    return this.calls;
  }

  play(name: VoiceName, delay = 0) {
    if (!this.on || !this.kit || !this.ui || document.hidden) return;
    const now = performance.now();
    if (now - (this.last.get(name) ?? -Infinity) < (LIMIT[name] ?? 60)) return;
    this.last.set(name, now);
    const { kit, ui } = this;
    const t = kit.ctx.currentTime + delay;
    const clip = this.buffers.get(name);
    if (!clip) return voices[name](kit, ui, t);
    void clip.then((buffer) => {
      if (!this.on) return;
      const at = Math.max(t, kit.ctx.currentTime);
      if (buffer) playClip(kit.ctx, buffer, clips[name], ui, at);
      else voices[name](kit, ui, at);
    });
  }
}

export const sound = new Engine();
