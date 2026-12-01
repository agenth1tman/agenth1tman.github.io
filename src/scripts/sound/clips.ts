// Recorded clips (CC0, see public/audio/CREDITS.md). Each clip is one or more
// segments of a recording, laid end to end with short fades at the joins.
// They are fetched only once sound is switched on.

export interface Segment {
  /** Start and end in the recording, in seconds. */
  from: number;
  to: number;
}

export interface Clip {
  src: string;
  segments: Segment[];
  gain: number;
}

export const clips: Record<string, Clip> = {
  /** MP5 magazine seated, then the charging handle pulled and slapped home. */
  rack: { src: '/audio/mp5-reload.mp3', segments: [{ from: 0.45, to: 1.47 }], gain: 0.95 },
  /**
   * Three rounds: the first two shots of a long string, joined to its last shot
   * so the burst ends on the recording's real echo. The join keeps the 88 ms
   * cadence between shots.
   */
  burst: {
    src: '/audio/mp5-burst.mp3',
    segments: [
      { from: 0.0, to: 0.2 },
      { from: 1.69, to: 2.42 },
    ],
    gain: 0.8,
  },
};

const FADE = 0.005;

/** Schedules a clip's segments on `out` from time `t`. */
export function playClip(ctx: BaseAudioContext, buffer: AudioBuffer, clip: Clip, out: AudioNode, t: number) {
  let at = t;
  for (const { from, to } of clip.segments) {
    const len = Math.min(to, buffer.duration) - from;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(clip.gain, at + FADE);
    g.gain.setValueAtTime(clip.gain, at + len - FADE);
    g.gain.linearRampToValueAtTime(0, at + len);
    src.connect(g).connect(out);
    src.start(at, from, len);
    at += len - FADE;
  }
}
