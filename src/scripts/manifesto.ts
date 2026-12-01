// The manifesto (Manifesto.astro), scrubbed by scroll through its track: five
// beats. On each, the giant word decodes to the next, the line beside it
// changes, a scan line passes down Umer, and the ground flips between dark
// and light (through the site's flash limiter, so never more than two a
// second, however fast the scroll). Within a beat the word drifts and Umer
// draws a little nearer. Reduced motion keeps the still frame.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reduced } from './motion/env';
import { scrambleTo } from './motion/decrypt';
import { claimFlash } from './motion/flick';
import { sound } from './sound/engine';

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function initManifesto() {
  const section = document.querySelector<HTMLElement>('[data-manifesto]');
  if (!section || reduced) return;
  const word = section.querySelector<HTMLElement>('[data-manifesto-word]')!;
  const who = section.querySelector<HTMLElement>('.manifesto__who')!;
  const scan = section.querySelector<HTMLElement>('[data-manifesto-scan]')!;
  const count = section.querySelector<HTMLElement>('[data-manifesto-count]')!;
  const lines = [...section.querySelectorAll<HTMLElement>('.manifesto__line')];
  const n = lines.length;

  let top = 0;
  let span = 1;
  const measure = () => {
    top = section.getBoundingClientRect().top + scrollY;
    span = Math.max(1, section.offsetHeight - innerHeight);
  };
  measure();
  addEventListener('resize', measure);
  ScrollTrigger.addEventListener('refresh', measure);

  // Decode the portrait before it arrives, so its first frame on screen is not the one that pays.
  const img = section.querySelector<HTMLImageElement>('img');
  if (img) {
    img.loading = 'eager';
    new IntersectionObserver(
      ([e], io) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        void img.decode().catch(() => {});
      },
      { rootMargin: '150% 0px' },
    ).observe(section);
  }

  let beat = 0;
  let light = false;
  const show = (i: number) => {
    const from = lines[beat];
    beat = i;
    const to = lines[i];
    scrambleTo(word, (to.dataset.word ?? '').toUpperCase(), { frames: 3 });
    count.textContent = String(i + 1).padStart(2, '0');
    // A fast scroll passes several beats at once: stop any line still fading
    // in, or it carries on and two lines show over each other.
    gsap.killTweensOf(lines);
    for (const l of lines) if (l !== to) gsap.set(l, { opacity: 0, y: 0 });
    from.classList.remove('is-on');
    to.classList.add('is-on');
    gsap.fromTo(to, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' });
    gsap.fromTo(scan, { top: '0%', opacity: 1 }, { top: '100%', opacity: 0, duration: 0.7, ease: 'power2.inOut' });
    sound.play('type');
  };

  let lastP = -1;
  gsap.ticker.add(() => {
    const p = clamp01((scrollY - top) / span);
    if (p === lastP) return;
    lastP = p;
    const i = Math.min(n - 1, Math.floor(p * n));
    if (i !== beat) show(i);
    // Odd beats are light; the flip waits for a free flash slot.
    const wantLight = i % 2 === 1;
    if (wantLight !== light && claimFlash()) {
      light = wantLight;
      section.classList.toggle('is-light', light);
    }
    // Within the beat: the word drifts across, Umer comes a touch closer.
    const within = p * n - i;
    gsap.set(word, { x: `${(0.5 - within) * 8}vw` });
    gsap.set(who, { scale: 1 + 0.05 * p, transformOrigin: '50% 100%' });
  });
}
