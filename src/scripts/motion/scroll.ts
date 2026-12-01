// Lenis smooth scrolling wired into ScrollTrigger, and the scroll-velocity →
// timeScale bridge: "time moves only while you scroll".
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { reduced } from './env';

gsap.registerPlugin(ScrollTrigger);

export let lenis: Lenis | null = null;

/** Scroll speed as a playback rate: 0 at rest, 1 at a steady reading scroll, clamped to 2. */
export const time = { scale: 0 };

// Speed (px/s) that counts as normal playback.
const NORMAL_SPEED = 1200;

type Playable = { timeScale(value: number): unknown };
const bound = new Set<Playable>();

/** Let scroll speed drive an animation's playback rate. Returns an unbind function. */
export function runOnScroll(anim: Playable) {
  bound.add(anim);
  anim.timeScale(time.scale);
  return () => bound.delete(anim);
}

/** Advance a value by elapsed scroll time: `tick(dtSeconds * time.scale)` each frame. */
export function onScrollTime(tick: (dt: number) => void) {
  gsap.ticker.add((_t, dtMs) => tick((dtMs / 1000) * time.scale));
}

export function initScroll() {
  // Touch keeps native scrolling (syncTouch off); wheel and trackpad are smoothed.
  // Reduced motion gets no smoothing at all.
  if (!reduced) {
    // A little snappier than Lenis's default glide, so the wheel never feels behind the hand.
    lenis = new Lenis({ lerp: 0.16, smoothWheel: true, syncTouch: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis?.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  let lastY = window.scrollY;
  gsap.ticker.add((_t, dtMs) => {
    const y = window.scrollY;
    const speed = (Math.abs(y - lastY) / Math.max(dtMs, 1)) * 1000;
    lastY = y;
    const target = Math.min(speed / NORMAL_SPEED, 2);
    // Fast attack so time starts the moment you scroll, slower release so it eases to a stop.
    const k = target > time.scale ? 0.35 : 0.08;
    time.scale += (target - time.scale) * (1 - Math.pow(1 - k, dtMs / 16.67));
    if (time.scale < 0.003) time.scale = 0;
    for (const anim of bound) anim.timeScale(time.scale);
  });

  // Web fonts change line breaks and heights; re-measure trigger positions once they land.
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

/** Pause or resume scrolling (the boot gate holds the page still). */
export function holdScroll(hold: boolean) {
  document.documentElement.classList.toggle('is-held', hold);
  if (hold) lenis?.stop();
  else lenis?.start();
}
