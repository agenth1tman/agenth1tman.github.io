// The Service record's photo is taken as it comes into view: the frame waits
// dark while an old flash charges (a meter fills, READY), then the shutter
// blinks, the flash fires and the picture develops out of the glare. Timed to
// the `flash` voice, whose shutter lands at 0.95s. The white of the flash goes
// through the site's flash limiter; reduced motion shows the photo as is.
import { gsap } from 'gsap';
import { reduced } from './motion/env';
import { claimFlash } from './motion/flick';
import { sound } from './sound/engine';

const SHUTTER = 0.95;

export function initSnapshot() {
  const fig = document.querySelector<HTMLElement>('.cctv');
  const screen = fig?.querySelector<HTMLElement>('.cctv__screen');
  const pic = screen?.querySelector<HTMLElement>('picture');
  const img = pic?.querySelector<HTMLImageElement>('img');
  if (!fig || !screen || !pic || !img || reduced) return;

  const charge = document.createElement('div');
  charge.className = 'cctv__charge hud';
  charge.setAttribute('aria-hidden', 'true');
  charge.innerHTML = '<span class="cctv__charge-text">Flash</span><span class="cctv__charge-bar"><span></span></span>';
  const shutter = document.createElement('span');
  shutter.className = 'cctv__shutter';
  shutter.setAttribute('aria-hidden', 'true');
  const glare = document.createElement('span');
  glare.className = 'cctv__glare';
  glare.setAttribute('aria-hidden', 'true');
  screen.append(charge, shutter, glare);
  const text = charge.querySelector<HTMLElement>('.cctv__charge-text')!;
  const bar = charge.querySelector<HTMLElement>('.cctv__charge-bar span')!;
  fig.classList.add('is-armed');

  const shoot = () => {
    sound.play('flash');
    text.textContent = 'Charging';
    gsap
      .timeline({ onComplete: () => fig.classList.remove('is-shooting') })
      .add(() => fig.classList.add('is-shooting'))
      .fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 0.86, ease: 'power1.in' }, 0)
      .add(() => (text.textContent = 'Ready'), 0.86)
      // The shutter: a blink of black, then the flash and the picture.
      .set(shutter, { opacity: 1 }, SHUTTER)
      .add(() => fig.classList.remove('is-armed'), SHUTTER)
      .set(shutter, { opacity: 0 }, SHUTTER + 0.05)
      .add(() => {
        if (claimFlash()) gsap.fromTo(glare, { opacity: 0.95 }, { opacity: 0, duration: 0.7, ease: 'power2.out' });
      }, SHUTTER + 0.05)
      .fromTo(
        img,
        { filter: 'grayscale(1) contrast(0.45) brightness(2.6)' },
        { filter: 'grayscale(1) contrast(1.25) brightness(0.85)', duration: 1.6, ease: 'power2.out', clearProps: 'filter' },
        SHUTTER + 0.05,
      )
      .to(charge, { opacity: 0, duration: 0.3 }, SHUTTER + 0.1);
  };

  new IntersectionObserver(
    ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      shoot();
    },
    { threshold: 0.55 },
  ).observe(screen);
}
