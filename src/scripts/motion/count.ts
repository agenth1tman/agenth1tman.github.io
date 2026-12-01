// Count-up for a number as it enters the view. Screen readers get the final
// number from a hidden copy; the counting digits are aria-hidden.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const fmt = new Intl.NumberFormat('en-GB');

export function countUp(el: HTMLElement, { onDone }: { onDone?: () => void } = {}) {
  const target = Number(el.dataset.count);
  if (!Number.isFinite(target)) return;

  const spoken = document.createElement('span');
  spoken.className = 'visually-hidden';
  spoken.textContent = fmt.format(target);
  const shown = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  // Hold the final width so the digits never shift their neighbours.
  shown.style.cssText = `display:inline-block;min-width:${fmt.format(target).length}ch;text-align:left`;
  shown.textContent = '0';
  el.replaceChildren(spoken, shown);

  const state = { v: 0 };
  ScrollTrigger.create({
    trigger: el,
    start: 'top 88%',
    once: true,
    onEnter: () =>
      gsap.to(state, {
        v: target,
        duration: Math.min(0.6 + target / 800, 1.2),
        ease: 'power3.out',
        onUpdate: () => (shown.textContent = fmt.format(Math.round(state.v))),
        onComplete: onDone,
      }),
  });
}
