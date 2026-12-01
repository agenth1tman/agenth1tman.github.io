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

  /** One short, muffled three-round burst. */
  burst: (kit, out, t) => {
    const { ctx } = kit;
    for (let i = 0; i < 3; i++) {
      const s = t + i * 0.075;
      const lp = filter(ctx, 'lowpass', 2600, 0.7);
      lp.frequency.exponentialRampToValueAtTime(500, s + 0.09);
      noise(kit, s, 0.1).connect(lp).connect(env(ctx, s, 0.16 - i * 0.015, 0.001, 0.09)).connect(out);
      tone(ctx, out, s, 'sine', 150, 48, 0.19, 0.07, 0.001);
    }
    // The last case hitting the floor.
    ping(ctx, out, t + 0.42, 3900, 5600, 0.012, 0.05);
  },
};

/**
 * The room hum: 50 Hz mains and its harmonics with a little low noise, a
 * mains buzz and a faint tube hiss, swaying slowly. Returns a stop function that fades it out.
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
  // below ~200 Hz, so the 50 Hz body alone was silent on most devices: a mains
  // buzz (a 100 Hz sawtooth's harmonics up to ~1 kHz) and a faint tube hiss
  // carry the hum there.
  const buzz = ctx.createOscillator();
  buzz.type = 'sawtooth';
  buzz.frequency.value = 100;
  const bg = ctx.createGain();
  bg.gain.value = 0.085;
  buzz.connect(filter(ctx, 'lowpass', 950, 0.8)).connect(filter(ctx, 'highpass', 180, 0.7)).connect(bg).connect(sway);
  sources.push(buzz);
  const tube = ctx.createBufferSource();
  tube.buffer = kit.noise;
  tube.loop = true;
  const tg = ctx.createGain();
  tg.gain.value = 0.012;
  tube.connect(filter(ctx, 'bandpass', 3800, 0.8)).connect(tg).connect(sway);
  sources.push(tube);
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
 * Radio chatter for the walkie-talkie: band-limited static with a squelch pip,
 * and two voices taking turns. The voices are synthesized and never form
 * words: a buzzing glottal tone through two formant filters that jump between
 * vowel shapes syllable by syllable, then squeezed through a small radio
 * speaker (300 Hz–3 kHz, overdriven). Returns a stop function.
 */
export function chatter(kit: Kit, out: AudioNode) {
  const { ctx } = kit;
  const t0 = ctx.currentTime;
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, t0);
  // About −30 dBFS RMS on the UI bus: present, under the stamps and the Loadout.
  bus.gain.exponentialRampToValueAtTime(0.4, t0 + 0.05);
  bus.connect(out);

  // The radio's own speaker.
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * 2 - 1;
    curve[i] = Math.tanh(x * 2.6);
  }
  shaper.curve = curve;
  const speaker = filter(ctx, 'highpass', 320, 0.7);
  speaker.connect(filter(ctx, 'lowpass', 2900, 0.9)).connect(shaper).connect(bus);

  // Carrier hiss, always there while the radio is on.
  const hiss = ctx.createBufferSource();
  hiss.buffer = kit.noise;
  hiss.loop = true;
  const hissGain = ctx.createGain();
  hissGain.gain.value = 0.035;
  hiss.connect(filter(ctx, 'bandpass', 1900, 0.6)).connect(hissGain).connect(bus);
  hiss.start(t0);
  tone(ctx, bus, t0, 'sine', 1150, 1150, 0.06, 0.07);

  const vowels = [
    [730, 1090],
    [530, 1840],
    [270, 2290],
    [570, 840],
    [300, 870],
    [660, 1720],
    [490, 1350],
  ];
  const sources: AudioScheduledSourceNode[] = [hiss];
  let next = t0 + 0.35;
  let speaker2 = false;
  let timer = 0;
  let stopped = false;

  /** One transmission: a phrase of syllables, then the roger pip and a gap. */
  function phrase(at: number) {
    const pitch = speaker2 ? 138 : 104;
    const syllables = 5 + Math.floor(Math.random() * 9);
    const glottal = ctx.createOscillator();
    glottal.type = 'sawtooth';
    glottal.frequency.setValueAtTime(pitch, at);
    const f1 = filter(ctx, 'bandpass', 500, 7);
    const f2 = filter(ctx, 'bandpass', 1500, 9);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, at);
    glottal.connect(f1).connect(amp);
    glottal.connect(f2).connect(amp);
    amp.connect(speaker);
    let t = at;
    for (let i = 0; i < syllables; i++) {
      const len = 0.09 + Math.random() * 0.13;
      const [a, b] = vowels[Math.floor(Math.random() * vowels.length)];
      f1.frequency.setTargetAtTime(a, t, 0.02);
      f2.frequency.setTargetAtTime(b, t, 0.02);
      // Speech melody: a little rise and fall over the phrase.
      glottal.frequency.setTargetAtTime(pitch * (0.9 + Math.random() * 0.25), t, 0.05);
      amp.gain.setTargetAtTime(0.9 + Math.random() * 0.5, t, 0.012);
      amp.gain.setTargetAtTime(0.05, t + len * 0.75, 0.02);
      // A consonant: a short burst of hiss at some syllable starts.
      if (Math.random() < 0.45) hit(kit, speaker, t, 'highpass', 2500, 0.7, 0.25, 0.03);
      t += len + (Math.random() < 0.15 ? 0.12 : 0.02);
    }
    amp.gain.setTargetAtTime(0.0001, t, 0.03);
    glottal.start(at);
    glottal.stop(t + 0.2);
    sources.push(glottal);
    // Over: the squelch tail and the pip.
    hit(kit, bus, t + 0.05, 'bandpass', 2200, 0.6, 0.12, 0.09);
    tone(ctx, bus, t + 0.16, 'sine', 1150, 1150, 0.05, 0.06);
    speaker2 = !speaker2;
    return t + 0.45 + Math.random() * 0.9;
  }

  // Schedule phrases a little ahead of time, for as long as the radio is on.
  const plan = () => {
    if (stopped) return;
    while (next < ctx.currentTime + 1.5) next = phrase(next);
    timer = window.setTimeout(plan, 400);
  };
  plan();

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
