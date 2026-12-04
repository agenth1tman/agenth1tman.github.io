// Every sound on the site, synthesized with the Web Audio API: no samples, no
// downloads, nothing to license. Each voice schedules its nodes at `t` on the
// bus it is given and lets them stop and be collected on their own.

export interface Kit {
  ctx: AudioContext;
  /** One second of white noise, shared by every noise voice. */
  noise: AudioBuffer;
}

type Voice = (kit: Kit, out: AudioNode, t: number) => void;

/** Gain node with an attack/decay envelope (exponential decay to silence). */
function env(ctx: AudioContext, t: number, peak: number, attack: number, decay: number) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function noise({ ctx, noise }: Kit, t: number, length: number, offset = Math.random() * 0.5) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.start(t, offset, length + 0.05);
  return src;
}

function filter(ctx: AudioContext, type: BiquadFilterType, freq: number, q = 1) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

/** A filtered noise hit. */
function hit(kit: Kit, out: AudioNode, t: number, type: BiquadFilterType, freq: number, q: number, peak: number, decay: number) {
  const g = env(kit.ctx, t, peak, 0.002, decay);
  noise(kit, t, decay + 0.01).connect(filter(kit.ctx, type, freq, q)).connect(g).connect(out);
}

/** A pitched tone, optionally gliding to `to`. */
function tone(ctx: AudioContext, out: AudioNode, t: number, type: OscillatorType, from: number, to: number, peak: number, decay: number, attack = 0.003) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  o.connect(env(ctx, t, peak, attack, decay)).connect(out);
  o.start(t);
  o.stop(t + attack + decay + 0.02);
}

/** Two inharmonic partials ringing briefly: a struck bit of steel. */
function ping(ctx: AudioContext, out: AudioNode, t: number, a: number, b: number, peak: number, decay: number) {
  tone(ctx, out, t, 'sine', a, a, peak, decay, 0.001);
  tone(ctx, out, t, 'sine', b, b, peak * 0.6, decay * 0.7, 0.001);
}

export const voices: Record<string, Voice> = {
  /** Hover tick. */
  tick: (kit, out, t) => hit(kit, out, t, 'bandpass', 3400 + Math.random() * 400, 9, 0.5, 0.012),

  /** Confirm blip: two quick steps up. */
  blip: ({ ctx }, out, t) => {
    const lp = filter(ctx, 'lowpass', 3800);
    lp.connect(out);
    tone(ctx, lp, t, 'square', 1320, 1320, 0.055, 0.05);
    tone(ctx, lp, t + 0.055, 'square', 1760, 1760, 0.055, 0.07);
  },

  /** Typing tick for decrypting glyphs: a dry, slightly random click. */
  type: (kit, out, t) => hit(kit, out, t, 'bandpass', 1900 + Math.random() * 1400, 4, 0.38, 0.008),

  /** Static burst for a channel flick. */
  static: (kit, out, t) => {
    const { ctx } = kit;
    const g = ctx.createGain();
    // Ragged envelope: static cuts in and out rather than fading.
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.004);
    g.gain.setValueAtTime(0.05, t + 0.04);
    g.gain.setValueAtTime(0.08, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    noise(kit, t, 0.14).connect(filter(ctx, 'highpass', 900, 0.5)).connect(filter(ctx, 'lowpass', 7000, 0.5)).connect(g).connect(out);
  },

  /** Rubber stamp on paper: a soft thump with a papery slap. */
  stamp: (kit, out, t) => {
    tone(kit.ctx, out, t, 'sine', 120, 45, 0.34, 0.14, 0.002);
    hit(kit, out, t, 'lowpass', 1100, 0.7, 0.3, 0.05);
    hit(kit, out, t + 0.004, 'bandpass', 2600, 1.2, 0.05, 0.03);
  },

  /** Pen striking a line through a word. */
  strike: (kit, out, t) => {
    const { ctx } = kit;
    const bp = filter(ctx, 'bandpass', 2200, 2.5);
    bp.frequency.linearRampToValueAtTime(3600, t + 0.22);
    const g = env(ctx, t, 0.2, 0.03, 0.2);
    noise(kit, t, 0.25).connect(bp).connect(g).connect(out);
  },

  /** Radio squelch for copying the email: a hiss that cuts off, then a pip. */
  squelch: (kit, out, t) => {
    const { ctx } = kit;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.1, t + 0.006);
    g.gain.setValueAtTime(0.1, t + 0.13);
    g.gain.linearRampToValueAtTime(0.0001, t + 0.14);
    noise(kit, t, 0.15).connect(filter(ctx, 'bandpass', 2400, 0.6)).connect(g).connect(out);
    tone(ctx, out, t + 0.17, 'sine', 1050, 1050, 0.05, 0.08);
  },

  /**
   * The hanging lamp coming on: a relay click, the filament catching with a
   * buzz that cuts out twice (in time with the flicker in tv.ts), then a low
   * mains buzz settling under the room hum.
   */
  lamp: (kit, out, t) => {
    const { ctx } = kit;
    hit(kit, out, t, 'bandpass', 2200, 3, 0.4, 0.018);
    const buzz = ctx.createOscillator();
    buzz.type = 'sawtooth';
    buzz.frequency.value = 100;
    const lp = filter(ctx, 'lowpass', 700, 0.7);
    const g = ctx.createGain();
    // On / off with the filament: catch, drop, catch, drop, hold.
    const steps: [number, number][] = [[0, 0.05], [0.05, 0.003], [0.2, 0.06], [0.3, 0.004], [0.5, 0.05], [0.6, 0.045], [1.2, 0.012], [1.8, 0.0001]];
    g.gain.setValueAtTime(0.0001, t);
    for (const [at, v] of steps) g.gain.linearRampToValueAtTime(v, t + at + 0.008);
    buzz.connect(lp).connect(g).connect(out);
    buzz.start(t);
    buzz.stop(t + 1.9);
    // A tick each time the filament catches.
    for (const at of [0.2, 0.5]) hit(kit, out, t + at, 'bandpass', 3000, 4, 0.12, 0.01);
  },

  /** CRT power-on: a relay thunk and a rising whine, kept below 10 kHz. */
  power: (kit, out, t) => {
    const { ctx } = kit;
    tone(ctx, out, t, 'sine', 70, 38, 0.35, 0.35, 0.004);
    hit(kit, out, t, 'lowpass', 600, 0.8, 0.25, 0.08);
    const whine = ctx.createOscillator();
    whine.frequency.setValueAtTime(2200, t + 0.05);
    whine.frequency.exponentialRampToValueAtTime(7800, t + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.012, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    whine.connect(g).connect(out);
    whine.start(t + 0.05);
    whine.stop(t + 0.95);
    voices.static(kit, out, t + 0.32);
  },

  /**
   * An old camera flash: the capacitor charging (a thin whine climbing for
   * just under a second), then the shutter: a click, the mirror's slap, the
   * flash firing, the second curtain closing. The shutter lands at 0.95s
   * (snapshot.ts times the picture to it).
   */
  flash: (kit, out, t) => {
    const { ctx } = kit;
    const whine = ctx.createOscillator();
    whine.frequency.setValueAtTime(1500, t);
    whine.frequency.exponentialRampToValueAtTime(6400, t + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.02, t + 0.88);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.94);
    whine.connect(filter(ctx, 'lowpass', 7000, 0.7)).connect(g).connect(out);
    whine.start(t);
    whine.stop(t + 0.96);
    // The ready pip.
    tone(ctx, out, t + 0.86, 'sine', 3200, 3200, 0.025, 0.05);
    const s = t + 0.95;
    hit(kit, out, s, 'bandpass', 2600, 3, 0.36, 0.012);
    tone(ctx, out, s + 0.006, 'sine', 150, 60, 0.28, 0.1, 0.002);
    hit(kit, out, s + 0.008, 'lowpass', 900, 0.8, 0.2, 0.04);
    hit(kit, out, s + 0.01, 'highpass', 3500, 0.7, 0.14, 0.05);
    ping(ctx, out, s + 0.012, 4800, 7100, 0.015, 0.12);
    hit(kit, out, s + 0.07, 'bandpass', 3200, 3, 0.22, 0.01);
  },

  /**
   * A steel desk drawer pulled open: the catch lets go, ball bearings roll
   * (low noise with a fast flutter) and it stops against its runners.
   */
  drawer: (kit, out, t) => {
    const { ctx } = kit;
    hit(kit, out, t, 'bandpass', 2400, 3, 0.16, 0.012);
    const roll = ctx.createGain();
    roll.gain.setValueAtTime(0.0001, t + 0.01);
    roll.gain.exponentialRampToValueAtTime(0.11, t + 0.06);
    roll.gain.setValueAtTime(0.1, t + 0.26);
    roll.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    const flutter = ctx.createOscillator();
    flutter.frequency.value = 38;
    const depth = ctx.createGain();
    depth.gain.value = 0.045;
    flutter.connect(depth).connect(roll.gain);
    flutter.start(t);
    flutter.stop(t + 0.4);
    const lp = filter(ctx, 'lowpass', 520, 0.9);
    lp.frequency.linearRampToValueAtTime(380, t + 0.34);
    noise(kit, t + 0.01, 0.36).connect(filter(ctx, 'highpass', 90, 0.7)).connect(lp).connect(roll).connect(out);
    // The stop: a dull knock with a little ring from the steel.
    const stop = t + 0.34;
    tone(ctx, out, stop, 'sine', 140, 70, 0.22, 0.08, 0.002);
    hit(kit, out, stop, 'lowpass', 900, 0.8, 0.14, 0.035);
    ping(ctx, out, stop + 0.002, 1180, 1790, 0.012, 0.16);
  },

  /** The drawer pushed shut: a quicker roll, then it slams home. */
  shut: (kit, out, t) => {
    const { ctx } = kit;
    const roll = env(ctx, t, 0.09, 0.03, 0.14);
    noise(kit, t, 0.18).connect(filter(ctx, 'lowpass', 600, 0.9)).connect(roll).connect(out);
    const home = t + 0.16;
    tone(ctx, out, home, 'sine', 110, 48, 0.34, 0.12, 0.002);
    hit(kit, out, home, 'lowpass', 1300, 0.8, 0.26, 0.05);
    hit(kit, out, home + 0.003, 'bandpass', 2900, 2, 0.06, 0.02);
    ping(ctx, out, home + 0.004, 980, 1530, 0.02, 0.22);
  },

  /** A locked drawer tugged twice: it catches on the bolt and the lock rattles. */
  rattle: (kit, out, t) => {
    const { ctx } = kit;
    for (const [at, k] of [[0, 1], [0.12, 0.75]] as const) {
      tone(ctx, out, t + at, 'sine', 120, 70, 0.2 * k, 0.05, 0.002);
      hit(kit, out, t + at, 'bandpass', 1500, 2, 0.2 * k, 0.025);
      ping(ctx, out, t + at + 0.004, 2650, 3970, 0.018 * k, 0.07);
    }
    // The key cylinder's loose rattle after.
    for (const at of [0.2, 0.235, 0.262]) hit(kit, out, t + at, 'bandpass', 4200, 6, 0.05, 0.008);
  },

  /** A hanging file lifted out of its drawer: a short papery brush. */
  paper: (kit, out, t) => {
    const { ctx } = kit;
    const g = env(ctx, t, 0.05, 0.03, 0.09);
    const bp = filter(ctx, 'bandpass', 2300, 0.9);
    bp.frequency.linearRampToValueAtTime(3400, t + 0.1);
    noise(kit, t, 0.13).connect(filter(ctx, 'highpass', 900, 0.7)).connect(bp).connect(g).connect(out);
  },

  /** Charging handle: pulled back over the slide, released, slams home. */
  rack: (kit, out, t) => {
    const { ctx } = kit;
    // Pull: catch, then the bolt grinding back.
    hit(kit, out, t, 'bandpass', 3000, 3, 0.3, 0.012);
    ping(ctx, out, t, 2900, 4300, 0.035, 0.05);
    const slide = env(ctx, t + 0.012, 0.07, 0.01, 0.08);
    const bp = filter(ctx, 'bandpass', 1500, 1.2);
    bp.frequency.linearRampToValueAtTime(2600, t + 0.1);
    noise(kit, t + 0.012, 0.1).connect(bp).connect(slide).connect(out);
    // Release: the bolt runs forward and locks.
    const home = t + 0.19;
    hit(kit, out, home, 'bandpass', 1500, 1.5, 0.42, 0.018);
    tone(ctx, out, home, 'sine', 190, 85, 0.3, 0.07, 0.002);
    ping(ctx, out, home + 0.002, 2400, 3650, 0.04, 0.09);
  },
};

/**
 * The room hum: 50 Hz mains and its harmonics with a little low noise and a
 * soft mains buzz, swaying slowly. Returns a stop function that fades it out.
 */
export function hum(kit: Kit, out: AudioNode) {
  const { ctx } = kit;
  const t = ctx.currentTime;
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, t);
  bus.gain.exponentialRampToValueAtTime(1, t + 2);
  bus.connect(out);

  const sway = ctx.createGain();
  sway.gain.value = 1;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.13;
  const depth = ctx.createGain();
  depth.gain.value = 0.25;
  lfo.connect(depth).connect(sway.gain);
  sway.connect(bus);

  const sources: AudioScheduledSourceNode[] = [lfo];
  for (const [f, g] of [
    [50, 0.022],
    [100, 0.013],
    [150, 0.0055],
    [250, 0.0018],
  ]) {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const gain = ctx.createGain();
    gain.gain.value = g;
    o.connect(gain).connect(sway);
    sources.push(o);
  }
  const n = ctx.createBufferSource();
  n.buffer = kit.noise;
  n.loop = true;
  const ng = ctx.createGain();
  ng.gain.value = 0.0055;
  n.connect(filter(ctx, 'lowpass', 320, 0.5)).connect(ng).connect(sway);
  sources.push(n);

  // What small speakers can actually play. Phone and laptop speakers roll off
  // below ~200 Hz, so the 50 Hz body alone was silent on most devices: a soft
  // mains buzz (a 100 Hz sawtooth's harmonics, kept under ~600 Hz so it never
  // rings) carries the hum there.
  const buzz = ctx.createOscillator();
  buzz.type = 'sawtooth';
  buzz.frequency.value = 100;
  const bg = ctx.createGain();
  bg.gain.value = 0.03;
  buzz.connect(filter(ctx, 'lowpass', 600, 0.5)).connect(filter(ctx, 'highpass', 180, 0.7)).connect(bg).connect(sway);
  sources.push(buzz);

  for (const s of sources) s.start(t);

  return () => {
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    for (const s of sources) s.stop(now + 0.45);
  };
}

/**
 * The walkie-talkie: carrier hiss while it is on, and real air-to-ground calls
 * (radio-data.ts) taking turns once they have decoded. Each transmission opens
 * and closes with Quindar tones (2525 Hz in, 2475 Hz out, 250 ms, as on the
 * Apollo and Shuttle loops), then a squelch tail and a pause. Calls go through
 * a small radio speaker (300 Hz–3 kHz, lightly overdriven). Returns a stop
 * function.
 */
export function chatter(kit: Kit, out: AudioNode, calls: Promise<AudioBuffer[]>) {
  const { ctx } = kit;
  const t0 = ctx.currentTime;
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, t0);
  bus.gain.exponentialRampToValueAtTime(0.4, t0 + 0.05);
  bus.connect(out);

  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) curve[i] = Math.tanh(((i / 255) * 2 - 1) * 1.8);
  shaper.curve = curve;
  const speaker = filter(ctx, 'highpass', 300, 0.7);
  speaker.connect(filter(ctx, 'lowpass', 3000, 0.8)).connect(shaper).connect(bus);

  const hiss = ctx.createBufferSource();
  hiss.buffer = kit.noise;
  hiss.loop = true;
  const hissGain = ctx.createGain();
  hissGain.gain.value = 0.05;
  hiss.connect(filter(ctx, 'bandpass', 1900, 0.6)).connect(hissGain).connect(bus);
  hiss.start(t0);
  hit(kit, bus, t0, 'bandpass', 2200, 0.6, 0.18, 0.08);

  const sources: AudioScheduledSourceNode[] = [hiss];
  let stopped = false;
  let timer = 0;
  let next = 0;
  let last = -1;

  const quindar = (t: number, f: number) => tone(ctx, bus, t, 'sine', f, f, 0.07, 0.24, 0.005);

  void calls.then((buffers) => {
    if (stopped || !buffers.length) return;
    next = Math.max(next, ctx.currentTime + 0.25);
    const plan = () => {
      if (stopped) return;
      while (next < ctx.currentTime + 2) {
        let i = Math.floor(Math.random() * buffers.length);
        if (i === last) i = (i + 1) % buffers.length;
        last = i;
        const buf = buffers[i];
        quindar(next, 2525);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const g = ctx.createGain();
        g.gain.value = 1.1;
        src.connect(g).connect(speaker);
        const at = next + 0.3;
        src.start(at);
        sources.push(src);
        const end = at + buf.duration;
        quindar(end + 0.05, 2475);
        hit(kit, bus, end + 0.32, 'bandpass', 2200, 0.6, 0.12, 0.09);
        next = end + 0.9 + Math.random() * 1.2;
      }
      timer = window.setTimeout(plan, 500);
    };
    plan();
  });

  return () => {
    stopped = true;
    clearTimeout(timer);
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(Math.max(bus.gain.value, 0.0001), now);
    bus.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    for (const s of sources) {
      try {
        s.stop(now + 0.2);
      } catch {}
    }
    window.setTimeout(() => bus.disconnect(), 400);
  };
}
