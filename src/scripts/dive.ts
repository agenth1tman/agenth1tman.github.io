// The TV set piece (PRD §5.1): power-on, the scroll-scrubbed dive into the
// screen, and the hand-off to the hero. Kept in the main bundle and small: it
// decides between the 3D TV and its poster still, and imports Three.js only
// when the device gets the 3D version. The frame-rate probe runs while the
// boot gate is open, so the visitor is reading, not waiting.
import { gsap } from 'gsap';
import { reduced, finePointer } from './motion/env';
import { hudReadout } from './motion/hud';
import { sound } from './sound/engine';
import type { BootResult } from './boot';
import type { OpLine } from './stage/screen';
import { getStage, decideStage, dropStage } from './stage/index';
import { debug } from './stage/tune';
import type { Stage } from './stage/stage';

/** `3d` is the full set, `lite` the lighter one for mid-range GPUs (stage.ts). */
export type StageMode = '3d' | 'lite' | 'poster';

const MODE_KEY = 'file.stage';

// Mid-range phone GPUs (the Adreno 610 in a Redmi Note 12 ran the full set at
// 14fps) start on the lite tier rather than trying the full set first.
const MIDRANGE_GPU = /Adreno \(TM\) [1-6]\d\d\b|Mali-[GT]\d{1,2}\b|Mali-[34]\d\d\b|PowerVR/i;

function gpuName(gl: WebGLRenderingContext) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

// Weak device: median frame over 22ms (under ~45fps), or a frame in ten over 40ms.
const PROBE_MEDIAN_MS = 22;
const PROBE_P90_MS = 40;
// Capped, not weak: battery savers (Chrome's Energy Saver, Windows battery
// saver) and 30Hz screens hold every page to a steady 30fps. Frames sit evenly
// around 33ms; a struggling GPU gives uneven, spiky ones instead.
const capped = (median: number, p90: number) => median >= 30 && median <= 40 && p90 - median < 5;

function canWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/** Why the page shows the poster instead of the 3D set (on `html[data-stage]`, for debugging). */
function because(reason: string) {
  document.documentElement.dataset.stage = reason;
}

/**
 * The poster is for reduced motion, no WebGL, data saving and weak devices.
 * `probe` means the device looks capable and the frame-rate probe decides
 * between the full set, the lite one and the poster.
 * `?stage=3d`, `?stage=lite` or `?stage=poster` forces one, for testing.
 */
export function chooseMode({ testGl = true } = {}): StageMode | 'probe' {
  const forced = new URLSearchParams(location.search).get('stage');
  if (forced === '3d' || forced === 'lite' || forced === 'poster') return because(`forced ${forced}`), forced;
  if (reduced) return because('poster: reduced motion'), 'poster';
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (nav.connection?.saveData) return because('poster: data saver'), 'poster';
  if ((nav.deviceMemory ?? 8) < 2 || (nav.hardwareConcurrency ?? 8) < 3) return because('poster: low-end device'), 'poster';
  // Only a pass is remembered: a failed probe or a lost context is retried on
  // the next page load, so one bad moment never strands the visitor on the poster.
  try {
    const passed = sessionStorage.getItem(MODE_KEY);
    if (passed === '3d' || passed === 'lite') return because(`${passed}: passed earlier`), passed;
  } catch {}
  // A throwaway context: the first one in a browser can take most of a second
  // (Chrome on Windows), so pages that would rather just try the stage skip it.
  if (testGl && !canWebGL()) return because('poster: no WebGL (or blocked by an extension)'), 'poster';
  return 'probe';
}

export function rememberPass(tier: '3d' | 'lite') {
  try {
    sessionStorage.setItem(MODE_KEY, tier);
  } catch {}
}

/** Start on the lite tier when forced or remembered, or when the GPU is a known mid-range one. Call before building. */
export function presetTier(stage: Stage, mode: StageMode | 'probe') {
  if (mode === 'lite' || (mode === 'probe' && MIDRANGE_GPU.test(gpuName(stage.renderer.getContext())))) stage.setLite(true);
}

/** Get the shared stage and build the TV on it. Resolves null if WebGL fails to start. */
async function loadTv(track: HTMLElement, ops: OpLine[], mode: StageMode | 'probe') {
  try {
    const [stage, { createTv }] = await Promise.all([getStage(), import('./stage/tv')]);
    if (!stage) return null;
    // Set the tier before the set is built, so nothing is allocated twice.
    presetTier(stage, mode);
    await document.fonts?.load('66px "Departure Mono"').catch(() => {});
    const tv = await createTv(stage, track, ops);
    await tv.warm();
    return { stage, tv };
  } catch (err) {
    console.warn('The TV stage could not start; showing the poster.', err);
    return null;
  }
}

/**
 * Frame intervals over `ms` of visible time, after a short settle. Browsers
 * throttle background tabs to a frame a second or less, so sampling pauses
 * while the tab is hidden and starts over when it comes back.
 */
function sampleFrames(ms: number, settle = 300): Promise<{ median: number; p90: number }> {
  return new Promise((resolve) => {
    let times: number[] = [];
    let last = 0;
    let startAt = performance.now() + settle;
    const restart = () => {
      times = [];
      last = 0;
      startAt = performance.now() + settle;
    };
    document.addEventListener('visibilitychange', restart);
    const tick = (now: number) => {
      if (document.hidden) {
        restart();
        requestAnimationFrame(tick);
        return;
      }
      if (now >= startAt) {
        if (last) times.push(now - last);
        last = now;
      }
      if (now < startAt + ms) requestAnimationFrame(tick);
      else {
        document.removeEventListener('visibilitychange', restart);
        times.sort((a, b) => a - b);
        const at = (q: number) => times[Math.min(times.length - 1, Math.floor(times.length * q))] ?? 999;
        resolve({ median: at(0.5), p90: at(0.9) });
      }
    };
    requestAnimationFrame(tick);
  });
}

export interface ProbeResult {
  weak: boolean;
  tier: '3d' | 'lite';
  steady30: boolean;
  median: number;
  tried: string[];
  fromLite: boolean;
}

/**
 * The frame-rate probe, run while a set piece is drawing: the full set for
 * 1.2s, and if that is too slow the lite one (after its resolution settles).
 * `alive` says whether the piece is still there to measure.
 */
export async function probeStage(stage: Stage, alive: () => boolean): Promise<ProbeResult> {
  const fromLite = stage.lite;
  // Lite: let the resolution settle first (at least 1.5s, then 1s with no
  // change, 6s at most), since each change costs a long frame of its own.
  const settled = async () => {
    const t0 = performance.now();
    const wait = () => new Promise((r) => setTimeout(r, 150));
    while (performance.now() - t0 < 1500) await wait();
    while (performance.now() - stage.ratioAt < 1000 && performance.now() - t0 < 6000) await wait();
  };
  const measure = async () => (stage.lite ? (await settled(), sampleFrames(1500)) : sampleFrames(1200));
  const judge = ({ median, p90 }: { median: number; p90: number }) => {
    const steady30 = capped(median, p90);
    return { median, p90, steady30, weak: !steady30 && (median > PROBE_MEDIAN_MS || p90 > PROBE_P90_MS) };
  };
  const tried: string[] = [];
  let r = judge(await measure());
  tried.push(`${stage.lite ? 'lite' : 'full'} ${r.median.toFixed(1)}/${r.p90.toFixed(1)}`);
  // Too slow for the full set: try the lite one before giving up on 3D.
  if (r.weak && !stage.lite && alive()) {
    stage.setLite(true);
    r = judge(await measure());
    tried.push(`lite ${r.median.toFixed(1)}/${r.p90.toFixed(1)}`);
  }
  return { weak: r.weak, tier: stage.lite ? 'lite' : '3d', steady30: r.steady30, median: r.median, tried, fromLite };
}

/** Record the probe's verdict on `html[data-stage-probe]` and `html[data-stage]` (the ?debug readout and the HUD egg read them). */
export function reportProbe(r: ProbeResult) {
  document.documentElement.dataset.stageProbe = `${r.tried.join(' → ')}${r.weak ? ' poster' : ` ${r.tier}${r.steady30 ? ' (capped at 30fps)' : ''}`}`;
  if (r.weak) return because(`poster: too slow (${r.median.toFixed(0)}ms frames)`);
  because(
    r.steady30
      ? `${r.tier}: steady 30fps (battery saver or frame cap)`
      : r.tier === 'lite'
        ? r.fromLite
          ? 'lite: mid-range GPU, passed the probe'
          : 'lite: full set too slow, lite passed'
        : '3d: passed the probe',
  );
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number, a: number, b: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

interface Options {
  gate: Promise<BootResult>;
  /** Whether the visitor has been before: their power-on runs quicker. */
  returning: () => boolean;
  /** Called once, when the dive reaches the hero (or the page starts past it). */
  onArrive: () => void;
}

/** Returns false if the page has no dive (no JS track), so the hero plays as before. */
export function initDive({ gate, returning, onArrive }: Options) {
  const html = document.documentElement;
  const track = document.querySelector<HTMLElement>('[data-dive]');
  const poster = document.querySelector<HTMLElement>('[data-tv-poster]');
  if (!track || !poster || !html.classList.contains('has-dive')) return false;
  const picture = poster.querySelector<HTMLElement>('[data-tv-picture]')!;
  const cue = document.querySelector<HTMLElement>('[data-dive-cue]');
  const cueText = cue?.querySelector<HTMLElement>('[data-dive-cue-text]');
  const header = document.querySelector<HTMLElement>('.site-header');
  const ops: OpLine[] = JSON.parse(track.dataset.ops ?? '[]');

  let mode = chooseMode();
  if (debug) void import('./debug').then((d) => d.showDebug());
  let three: Awaited<ReturnType<typeof loadTv>> = null;
  let probing = false;
  let powered = false;
  let arrived = false;
  let progress = 0;
  // Animated by the power-on and the 3D fade-in; combined with scroll each frame.
  const look = { canvas: 0, cue: reduced ? 1 : 0 };

  // ---- Scroll geometry, measured on resize only (no layout reads per frame).
  let start = 0;
  let length = 1;
  const measure = () => {
    start = track.getBoundingClientRect().top + scrollY - (header?.offsetHeight ?? 0);
    length = Math.max(1, track.offsetHeight);
  };
  measure();
  addEventListener('resize', measure);
  document.fonts?.ready.then(measure);

  // ---- The picture's initial state. Behind an open gate the room is dark.
  const gateOpen = html.classList.contains('is-booting');
  if (gateOpen && !reduced) gsap.set(picture, { opacity: 0 });
  poster.classList.add('is-live');

  /** Whether the visitor can play with the set right now. */
  const playing = () => !!three && look.canvas >= 0.999 && powered && progress < 0.45;

  // ---- Per frame: scroll → dive, fades, the poster's push-in, the cue and the tuning state.
  let last = { canvas: -1, poster: -1, scale: -1, cue: -1, cueText: '', tuning: false, play: false };
  gsap.ticker.add(() => {
    const p = clamp01((scrollY - start) / length);
    progress = p;
    const fade = 1 - smooth(p, 0.86, 1);
    if (!arrived && p >= 0.9) {
      arrived = true;
      onArrive();
    }

    const canvas = three ? fade * look.canvas : 0;
    // The poster sits under the canvas. Once the 3D set is fully in, the poster
    // stays off, even while the canvas fades to the hero: switching a
    // full-screen image layer back on mid-scroll costs a long frame.
    const posterAlpha = three && look.canvas >= 0.999 ? 0 : fade;
    // Poster mode pushes into the screen (reduced motion only crossfades).
    const scale = reduced ? 1 : 1 + Math.pow(smooth(p, 0, 0.95), 1.6) * 2.6;
    const cueAlpha = look.cue * (1 - smooth(p, 0, 0.08));
    // While the 3D set is still on its way, the poster "tunes in".
    const tuning = powered && mode !== 'poster' && look.canvas < 0.999;
    const text = tuning ? 'Acquiring signal' : three && look.canvas >= 0.999 ? (finePointer ? 'Scroll to enter · or click the set' : 'Scroll to enter · or touch the set') : 'Scroll to enter';

    if (three) {
      three.tv.state.dive = clamp01(p / 0.95);
      three.tv.idle = !probing && canvas <= 0;
      three.tv.opacity = canvas;
    }
    if (posterAlpha !== last.poster) {
      poster.style.opacity = String(posterAlpha);
      poster.classList.toggle('is-live', posterAlpha > 0);
    }
    if (scale !== last.scale) gsap.set(poster, { scale });
    if (cue && cueAlpha !== last.cue) {
      cue.style.opacity = String(cueAlpha);
      cue.classList.toggle('is-live', cueAlpha > 0);
    }
    if (cueText && text !== last.cueText) cueText.textContent = text;
    if (tuning !== last.tuning) html.classList.toggle('tv-tuning', tuning);
    const play = playing();
    if (play !== last.play) html.classList.toggle('tv-play', play);
    if (!playing() && hovered) hover(null);
    if (!playing() && radioUntil) radio(false);
    last = { canvas, poster: posterAlpha, scale, cue: cueAlpha, cueText: text, tuning, play };
  });

  // ---- Play: lean toward the pointer, drag round the set, click its parts.
  const labels: Record<string, string> = {
    channel: 'Dial — change channel',
    hold: 'Dial — vertical hold',
    lamp: 'Lamp — give it a push',
    file: 'File 0001 — open',
    radio: finePointer ? 'Radio — click to make contact' : 'Radio — tap again to make contact',
    screen: 'Screen — change channel',
  };
  let hovered: string | null = null;
  // The radio: on while hovered (or for a while after a tap on touch screens),
  // crackling with chatter if sound is on.
  let stopChatter: (() => void) | null = null;
  let radioUntil = 0;
  let radioTimer = 0;
  function radio(on: boolean) {
    if (!three) return;
    three.tv.radio = on;
    if (on && !stopChatter) stopChatter = sound.loop('chatter');
    if (!on) {
      stopChatter?.();
      stopChatter = null;
      radioUntil = 0;
    }
  }
  /** Jump to a section the way the nav's own link does (native anchor scrolling). */
  function goTo(id: string) {
    sound.play('tick');
    const link = document.querySelector<HTMLAnchorElement>(`.site-header a[href$="#${id}"]`);
    if (link) link.click();
    else document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }
  let drag: { x: number; moved: boolean } | null = null;
  const ndc = (e: PointerEvent) => [(e.clientX / innerWidth) * 2 - 1, -(e.clientY / (three?.stage.height || innerHeight)) * 2 + 1] as const;

  function hover(name: string | null) {
    if (name === hovered) return;
    if (finePointer && (hovered === 'radio' || name === 'radio')) radio(name === 'radio');
    hovered = name;
    three?.tv.hover(name as never);
    hudReadout(name ? labels[name] : null);
    if (name && finePointer) sound.play('tick');
  }
  const cursor = () => (track.style.cursor = !playing() ? '' : hovered ? 'pointer' : drag?.moved ? 'grabbing' : 'grab');

  track.addEventListener('pointermove', (e) => {
    if (!three || !playing()) return cursor();
    const [x, y] = ndc(e);
    if (drag) {
      const dx = (e.clientX - drag.x) / innerWidth;
      if (Math.abs(dx) > 0.01) drag.moved = true;
      if (drag.moved) three.tv.orbit(dx * 1.8, true);
    }
    // The lean holds still while dragging, so the two never fight.
    if (e.pointerType === 'mouse' && !drag?.moved) three.tv.lean(x, y);
    if (e.pointerType === 'mouse' && !drag?.moved) hover(three.tv.pick(x, y));
    cursor();
  });
  track.addEventListener('pointerdown', (e) => {
    if (!playing() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag = { x: e.clientX, moved: false };
    if (e.pointerType === 'mouse') {
      e.preventDefault();
      track.setPointerCapture(e.pointerId);
    }
  });
  const release = () => {
    drag = null;
    three?.tv.orbit(0, false);
    cursor();
  };
  track.addEventListener('pointerup', (e) => {
    const tap = drag && !drag.moved;
    release();
    if (!tap || !three || !playing()) return;
    const [x, y] = ndc(e);
    act(three.tv.pick(x, y), x, e.pointerType === 'mouse');
  });

  /** Work a part of the set: from a click or tap on it, or the touch pad. */
  function act(name: string | null, x = 0, mouse = false) {
    if (!three || !name) return;
    if (name === 'file') goTo('file');
    else if (name === 'radio') {
      // Mouse: it is already on from the hover, so a click makes contact.
      // Touch: the first tap switches it on for a few seconds, the second makes contact.
      if (mouse || performance.now() < radioUntil) {
        radio(false);
        goTo('contact');
      } else {
        radio(true);
        hudReadout(labels.radio);
        radioUntil = performance.now() + 6000;
        clearTimeout(radioTimer);
        radioTimer = window.setTimeout(() => {
          if (hovered !== 'radio') {
            radio(false);
            hudReadout(null);
          }
        }, 6000);
      }
    } else {
      three.tv.press(name as never, x);
      if (!mouse) {
        hudReadout(labels[name] ?? null);
        window.setTimeout(() => hovered || hudReadout(null), 1400);
      }
    }
  }
  // A touch that turns into a scroll is cancelled: let the set spring back.
  track.addEventListener('pointercancel', release);
  track.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    three?.tv.lean(0, 0);
    hover(null);
  });
  // Phones: the set leans with the phone's tilt, where the browser gives it
  // without asking (Android). iOS asks permission, so it gets touch only.
  if (!finePointer) {
    let base: number | null = null;
    addEventListener('deviceorientation', (e) => {
      if (e.gamma == null || e.beta == null || !three || !playing()) return;
      base ??= e.beta;
      three.tv.lean(e.gamma / 25, (base - e.beta) / 25);
    });
  }

  // ---- Power-on.
  const showCue = () => gsap.to(look, { cue: 1, duration: 0.4, ease: 'power1.out' });

  /** Already on: the skip, a return in the same session, reduced motion. */
  function setOn() {
    powered = true;
    gsap.set(picture, { scaleY: 1, opacity: 1 });
    if (three) Object.assign(three.tv.state, { line: 1, open: 1, on: 1, static: 0, typed: three.tv.total, cursor: true, led: 1, lamp: 1 });
    look.cue = 1;
  }

  /**
   * The room comes up out of the dark: the lamp flickers on, then the TV's
   * thunk, a scan line, the picture opening out of it with one burst of
   * static, and the readout typed in (tv.ts). The poster flickers up the same
   * way, already lit. Return visits run the power-on at 60% time.
   */
  function powerOn(quick: number) {
    powered = true;
    if (three && look.canvas > 0) {
      const tv = three.tv;
      return tv.lightUp(() => tv.powerOn(quick, showCue));
    }
    sound.play('lamp');
    gsap
      .timeline({ onComplete: showCue })
      .set(picture, { scaleY: 1, opacity: 0 })
      .to(picture, { opacity: 0.5, duration: 0.04, ease: 'none' })
      .to(picture, { opacity: 0.04, duration: 0.07, ease: 'none' })
      .to(picture, { opacity: 0.85, duration: 0.05, ease: 'none' }, '+=0.09')
      .to(picture, { opacity: 0.1, duration: 0.08, ease: 'none' }, '+=0.05')
      .to(picture, { opacity: 0.7, duration: 0.05, ease: 'none' }, '+=0.12')
      .to(picture, { opacity: 1, duration: 0.5, ease: 'power2.out' }, '+=0.04')
      .add(() => sound.play('power'));
  }

  function toPoster(reason: string) {
    because(`poster: ${reason}`);
    mode = 'poster';
    if (three) {
      look.canvas = 0;
      hover(null);
      three = null;
    }
    // Every 3D piece follows the TV's verdict, so they all go to their posters.
    dropStage();
    track.style.cursor = '';
    if (powered) gsap.set(picture, { scaleY: 1, opacity: 1 });
  }

  // ---- Load the 3D set and decide.
  async function bring3d() {
    // If the set isn't ready in 12s (a stalled download or GPU), settle on the
    // poster instead of tuning in forever.
    let late = false;
    const giveUp = window.setTimeout(() => {
      late = true;
      if (!three) toPoster('took too long to load');
    }, 12000);
    const loaded = await loadTv(track!, ops, mode);
    clearTimeout(giveUp);
    if (late) return;
    three = loaded;
    if (!three) return toPoster('WebGL failed to start');
    three.stage.onLost(() => three && toPoster('graphics context lost'));
    three.tv.sound = (name) => sound.play(name);
    if (import.meta.env.DEV) (window as unknown as { __tv: unknown }).__tv = three.tv; // test hook, dev only
    if (powered) setOn(); // the 3D set joins already on
    // Behind the open gate the room waits in the dark for the intro.
    else if (html.classList.contains('is-booting') && !reduced) three.tv.state.lamp = 0;

    if (mode === 'probe') {
      probing = true;
      const r = await probeStage(three.stage, () => !!three);
      probing = false;
      reportProbe(r);
      if (r.weak) return toPoster(`too slow (${r.median.toFixed(0)}ms frames)`);
      if (!three) return;
      mode = r.tier;
      rememberPass(r.tier);
    }
    if (!three) return;
    decideStage(true);
    if (powered) setOn(); // the gate may have closed while the probe ran
    // Behind the gate it can simply be there; on screen it fades in over the poster.
    if (html.classList.contains('is-booting')) look.canvas = 1;
    else gsap.to(look, { canvas: 1, duration: 0.6, ease: 'power1.inOut' });
  }

  if (mode !== 'poster') void bring3d();
  else decideStage(false);

  void gate.then((result) => {
    measure();
    if (result === 'intro' && !reduced) powerOn(returning() ? 0.6 : 1);
    else setOn();
  });

  return true;
}
