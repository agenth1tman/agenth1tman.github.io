// Channel flick: a ~120ms static burst over a media plate, as if the set
// changed channel. One flash per flick, and flicks are rate-limited site-wide so
// fast scrolling can never flash more than twice a second (WCAG 2.3.1 allows 3).
import { gsap } from 'gsap';
import { reduced } from './env';

const COOLDOWN_MS = 500;
let last = -Infinity;

/**
 * Take the next flash slot, if there is one. Everything that flashes (these
 * flicks, the Operations monitor's channel changes) shares it, so together
 * they stay at two a second at most.
 */
export function claimFlash() {
  const now = performance.now();
  if (now - last < COOLDOWN_MS) return false;
  last = now;
  return true;
}

function overlay(plate: HTMLElement) {
  let fx = plate.querySelector<HTMLElement>(':scope > .flick');
  if (!fx) {
    fx = document.createElement('span');
    fx.className = 'flick';
    fx.setAttribute('aria-hidden', 'true');
    fx.append(document.createElement('span'));
    plate.append(fx);
  }
  return fx;
}

/**
 * Play a flick on a plate. `strength` is the peak opacity of the static; keep it
 * low on large areas. Returns false when skipped by the rate limit.
 */
export function flick(plate: HTMLElement, { onFlick, strength = 0.55 }: { onFlick?: () => void; strength?: number } = {}) {
  const media = plate.querySelector('picture, img, video');
  if (reduced) {
    // Reduced motion: a plain 150ms fade instead of static.
    if (media) gsap.fromTo(media, { opacity: 0 }, { opacity: 1, duration: 0.15, ease: 'none' });
    return true;
  }
  if (!claimFlash()) return false;

  const fx = overlay(plate);
  const grain = fx.firstElementChild!;
  onFlick?.();
  gsap
    .timeline()
    // A single rise and fall in brightness; the grain and picture jump about underneath it.
    .fromTo(fx, { opacity: strength }, { opacity: 0, duration: 0.12, ease: 'power1.in' }, 0)
    .set(grain, { x: -37, y: -21 }, 0)
    .set(grain, { x: -11, y: -53 }, 0.04)
    .set(grain, { x: -58, y: -8 }, 0.08);
  if (media) gsap.fromTo(media, { x: 7 }, { x: 0, duration: 0.12, ease: 'steps(3)', clearProps: 'transform' });
  return true;
}
