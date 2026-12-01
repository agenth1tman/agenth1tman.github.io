// The interlude (PRD §5.3), scrubbed by scroll through its track: the shards
// assemble over the first half, the caption comes in while the phrase holds,
// then it blows out and the white cuts back to dark for Operations. With the
// 3D stage it is the shards (stage/shatter.ts); without it, the still phrase
// slides together. Reduced motion keeps the still frame (no track).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reduced } from './motion/env';
import { onScrollTime } from './motion/scroll';
import { hudReadout } from './motion/hud';
import { claimFlash } from './motion/flick';
import { sound } from './sound/engine';
import { stageVerdict, getStage } from './stage/index';

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number, a: number, b: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

export function initInterlude() {
  const section = document.querySelector<HTMLElement>('[data-interlude]');
  const frame = section?.querySelector<HTMLElement>('[data-interlude-frame]');
  const phrase = section?.querySelector<HTMLElement>('[data-interlude-phrase]');
  const caption = section?.querySelector<HTMLElement>('[data-interlude-caption]');
  const hint = section?.querySelector<HTMLElement>('[data-interlude-hint]');
  if (!section || !frame || !phrase || !caption || reduced) return;
  const lines = [...phrase.querySelectorAll<HTMLElement>(':scope > span')];

  // ---- Geometry, measured on resize only.
  let top = 0;
  let span = 1;
  const measure = () => {
    top = section.getBoundingClientRect().top + scrollY;
    span = Math.max(1, section.offsetHeight - innerHeight);
  };
  measure();
  addEventListener('resize', measure);
  ScrollTrigger.addEventListener('refresh', measure);

  // ---- Scroll time: the loose shards drift only while you scroll.
  let drift = 0;
  onScrollTime((dt) => (drift += dt));

  // ---- The 3D shards, if this device runs the stage.
  let three: Awaited<ReturnType<typeof import('./stage/shatter').createShatter>> | null = null;
  const near = new Promise<void>((resolve) => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        resolve();
      },
      { rootMargin: '150% 0px' },
    );
    io.observe(section);
  });
  void Promise.all([stageVerdict, near, document.fonts?.ready]).then(async ([ok]) => {
    if (!ok) return;
    try {
      const [stage, { createShatter }] = await Promise.all([getStage(), import('./stage/shatter')]);
      if (!stage || stage.isLost) return;
      const s = createShatter(stage, { host: frame, phrase, onLock: () => sound.play('shard') });
      await s.warm();
      if (stage.isLost) return;
      three = s;
      section.classList.add('is-3d');
      for (const l of lines) gsap.set(l, { clearProps: 'transform,opacity' });
      stage.onLost(() => {
        three = null;
        section.classList.remove('is-3d');
      });
    } catch (err) {
      console.warn('The interlude shards could not start; showing the still.', err);
    }
  });

  // ---- Per frame.
  const flash = [244, 243, 239];
  const ink = [10, 11, 10];
  let last = { p: -1, drift: -1 };
  let blown = false;
  let hinting = false;
  gsap.ticker.add(() => {
    const p = clamp01((scrollY - top) / span);
    if (p === last.p && drift === last.drift) return;
    last = { p, drift };
    const t = smooth(p, 0, 0.5); // assembly
    const s = smooth(p, 0.7, 0.9); // the blow-out
    const dark = smooth(p, 0.82, 0.98); // the cut back to dark

    caption.style.opacity = String(smooth(p, 0.46, 0.56) * (1 - smooth(p, 0.68, 0.76)));
    if (hint) hint.style.opacity = String(1 - smooth(p, 0.3, 0.48));
    const bg = `rgb(${mix(flash, ink, dark).join(' ')})`;
    section.style.backgroundColor = bg;

    // The blow-out is the one big change of the scene: it takes a flash slot
    // (and plays its sound) going forward.
    if (s > 0.02 && !blown) {
      blown = true;
      if (claimFlash()) sound.play('shatter');
    } else if (s <= 0.02) blown = false;

    // "Scroll to run time" in the HUD while the shards are loose and on screen.
    const showHint = p > 0 && p < 0.45;
    if (showHint !== hinting) {
      hinting = showHint;
      hudReadout(showHint ? '▶ Scroll to run time' : null);
    }

    if (three) three.set(t, s, drift, dark);
    else {
      // The still, playing the same beats: the lines slide together, then apart.
      const apart = (1 - t) + s;
      lines.forEach((l, i) => gsap.set(l, { xPercent: (i ? 1 : -1) * 12 * apart, opacity: 1 - s }));
    }
  });
}
