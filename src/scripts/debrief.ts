// Case-study motion, lighter than the home page's: the cover's monitor powers
// on and takes a static hit, section labels decode and their text settles in as
// they arrive, the after-action report gets its stamp, and intel captures flick
// on. Every exhibit opens full size in the viewer (keyboard, arrows, swipe).
// The page is complete without this; reduced motion keeps only the viewer.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reduced, finePointer } from './motion/env';
import { prepareDecrypt } from './motion/decrypt';
import { flick } from './motion/flick';
import { holdScroll } from './motion/scroll';
import { sound } from './sound/engine';

const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
const below = (el: Element) => el.getBoundingClientRect().top > innerHeight * 0.92;

/** The cover's monitor switches on: the picture opens out of a line, then a burst of static. */
function powerOn(glass: HTMLElement) {
  // The page's CSS holds it on standby (squashed) until now, so it never shows first.
  glass.style.animation = 'none';
  gsap
    .timeline({ delay: 0.35 })
    .fromTo(glass, { scaleY: 0.006, scaleX: 0.6, filter: 'brightness(3)' }, { scaleX: 1, duration: 0.16, ease: 'power2.in' })
    .to(glass, { scaleY: 1, filter: 'brightness(1)', duration: 0.5, ease: 'expo.out', clearProps: 'transform,filter' })
    .add(() => void flick(glass, { strength: 0.45, onFlick: () => sound.play('static') }), '-=0.3');
}

/** Section labels decode and the text under them settles in, once. */
function sections() {
  for (const sec of $$('.debrief .dsec')) {
    const title = sec.querySelector<HTMLElement>('.dsec__name');
    const parts = $$(':scope > .dsec__body > *', sec).slice(0, 8);
    if (!title || !below(sec)) continue;
    const d = prepareDecrypt(title, { frames: 4, onGlyph: () => sound.play('type') });
    gsap.set(parts, { opacity: 0, y: 14 });
    ScrollTrigger.create({
      trigger: sec,
      start: 'top 82%',
      once: true,
      onEnter: () => {
        void d.play();
        gsap.to(parts, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out', stagger: 0.04, clearProps: 'transform' });
      },
    });
  }
}

/** The after-action report's stamp comes down once the slip is in view. */
function stamp() {
  const sec = document.querySelector<HTMLElement>('.dsec--outcome');
  const slip = sec?.querySelector<HTMLElement>('.dsec__body');
  if (!sec || !slip || !below(slip)) return;
  sec.classList.add('is-armed');
  ScrollTrigger.create({
    trigger: slip,
    start: 'bottom 85%',
    once: true,
    onEnter: () => {
      gsap.delayedCall(0.35, () => {
        sec.classList.add('is-stamped');
        sec.classList.remove('is-armed');
        // The slam lands at the end of its 180ms drop.
        gsap.delayedCall(0.16, () => {
          sound.play('stamp');
          gsap.fromTo(slip, { y: 3 }, { y: 0, duration: 0.28, ease: 'power3.out', clearProps: 'transform' });
        });
      });
    },
  });
}

/** Intel captures flick on as they come into view (as the flash limit allows). */
function intel() {
  for (const fig of $$('.debrief__intel .tube, .debrief__intel .exhibit')) {
    if (!below(fig)) continue;
    gsap.set(fig, { opacity: 0, y: 18 });
    ScrollTrigger.create({
      trigger: fig,
      start: 'top 86%',
      once: true,
      onEnter: () => {
        gsap.to(fig, { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out', clearProps: 'transform' });
        const glass = fig.querySelector<HTMLElement>('[data-tube-glass]');
        if (glass) gsap.delayedCall(0.15, () => void flick(glass, { strength: 0.4 }));
      },
    });
  }
}

/** NEXT OPERATION: the next file's little screen takes a hit when pointed at. */
function nextScreen() {
  const next = document.querySelector<HTMLElement>('.next');
  const screen = next?.querySelector<HTMLElement>('[data-tube-glass]');
  if (!next || !screen || !finePointer) return;
  next.addEventListener('pointerenter', () => void flick(screen, { strength: 0.5 }));
}

/** The exhibit viewer: every picture on the page, full size, one at a time. */
function viewer() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-viewer]');
  const figures = $$('[data-intel] figure');
  if (!dialog || !figures.length) return;
  const plate = dialog.querySelector<HTMLElement>('[data-viewer-plate]')!;
  const code = dialog.querySelector<HTMLElement>('[data-viewer-code]')!;
  const count = dialog.querySelector<HTMLElement>('[data-viewer-count]')!;
  const caption = dialog.querySelector<HTMLElement>('[data-viewer-caption]')!;
  const steps = $$<HTMLButtonElement>('[data-viewer-step]', dialog);
  const pad = (n: number) => String(n).padStart(2, '0');
  let at = 0;

  const show = (i: number, burst: boolean) => {
    at = (i + figures.length) % figures.length;
    const fig = figures[at];
    const pic = fig.querySelector('picture')!.cloneNode(true) as HTMLElement;
    // The full-size version: let the browser pick the largest source for the screen.
    for (const s of $$<HTMLSourceElement | HTMLImageElement>('source, img', pic)) s.sizes = '100vw';
    const img = pic.querySelector('img')!;
    img.loading = 'eager';
    img.removeAttribute('fetchpriority');
    plate.replaceChildren(pic);
    plate.classList.toggle('is-screen', fig.classList.contains('tube'));
    code.textContent = fig.querySelector('.frame__label span')?.textContent?.split(' — ')[0] ?? '';
    count.textContent = `${pad(at + 1)} / ${pad(figures.length)}`;
    caption.textContent = img.alt;
    if (burst) flick(plate, { strength: 0.35, onFlick: () => sound.play('static') });
  };

  const open = (i: number) => {
    show(i, false);
    dialog.showModal();
    holdScroll(true);
    sound.play('blip');
  };
  dialog.addEventListener('close', () => holdScroll(false));
  dialog.querySelector('[data-viewer-close]')!.addEventListener('click', () => dialog.close());
  // A click on the dark ground round the picture closes it too.
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target === plate) dialog.close();
  });
  for (const b of steps) b.addEventListener('click', () => show(at + Number(b.dataset.viewerStep), true));
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') show(at + 1, true);
    else if (e.key === 'ArrowLeft') show(at - 1, true);
    else return;
    e.preventDefault();
  });
  // Swipe sideways to step.
  let x0: number | null = null;
  plate.addEventListener('pointerdown', (e) => (x0 = e.pointerType === 'mouse' ? null : e.clientX));
  plate.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 48) show(at + (dx < 0 ? 1 : -1), true);
  });
  if (figures.length < 2) for (const b of steps) b.hidden = true;

  figures.forEach((fig, i) => {
    const host = fig.querySelector<HTMLElement>('.tube__set, .exhibit__plate');
    const alt = fig.querySelector('img')?.alt;
    if (!host) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'zoom';
    btn.setAttribute('aria-label', `View ${pad(i + 1)} of ${pad(figures.length)} full size${alt ? `: ${alt}` : ''}`);
    btn.addEventListener('click', () => open(i));
    host.append(btn);
  });
}

export function initDebrief() {
  if (!document.querySelector('.debrief')) return;
  viewer();
  if (reduced) return;
  const cover = document.querySelector<HTMLElement>('.debrief__tube [data-tube-glass]');
  if (cover) powerOn(cover);
  sections();
  stamp();
  intel();
  nextScreen();
}
