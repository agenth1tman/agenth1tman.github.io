// Page motion wiring. Each section's markup is complete without this file: it
// only adds motion on top (the static build is the no-JS and reduced-motion form).
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reduced } from './motion/env';
import { initScroll, onScrollTime } from './motion/scroll';
import { initHud } from './motion/hud';
import { initNoise } from './motion/crt';
import { prepareDecrypt, type Decrypt } from './motion/decrypt';
import { redact } from './motion/redact';
import { stampDossier, stampSeal } from './motion/stamp';
import { flick } from './motion/flick';
import { countUp } from './motion/count';

const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string) => [...document.querySelectorAll<T>(sel)];

/** Headings that decrypt as they enter the view. The hero h1 is held for the boot. */
function decryptHeadings(): Decrypt | null {
  const hero = $('.signal__name, .debrief__title');
  const heroDecrypt = hero ? prepareDecrypt(hero, { frames: 8, maxFrames: 26 }) : null;

  for (const h of $$('main .h2:not(.debrief__title)')) {
    const d = prepareDecrypt(h);
    ScrollTrigger.create({ trigger: h, start: 'top 88%', once: true, onEnter: () => void d.play() });
  }
  return heroDecrypt;
}

/** The CCTV still's clock runs on scroll time: it stops when you stop. */
function cctvClock() {
  const el = $('.cctv__time');
  if (!el) return;
  const [h, m, s] = (el.textContent ?? '22:14:07').split(':').map(Number);
  let t = h * 3600 + m * 60 + s;
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  let last = '';
  onScrollTime((dt) => {
    t += dt;
    const text = `${pad(t / 3600)}:${pad((t / 60) % 60)}:${pad(t % 60)}:${pad((t % 1) * 30)}`;
    if (text !== last) el.textContent = last = text;
  });
}

function start() {
  if (document.body.classList.contains('is-bare')) return;

  initScroll();
  initHud();

  if (reduced) {
    // Reduced motion keeps the static build; only the channel-change fade remains.
    for (const plate of $$('.ops .exhibit__plate')) {
      ScrollTrigger.create({ trigger: plate, start: 'top 75%', once: true, onEnter: () => void flick(plate) });
    }
    return;
  }

  const crt = $('.crt');
  if (crt) initNoise(document.documentElement);

  const hero = decryptHeadings();
  void hero?.play();

  for (const p of $$('.sheet__bio p')) redact(p);
  const stamps = $('.sheet__stamp');
  if (stamps) stampDossier(stamps);
  const seal = $('.citation .seal');
  if (seal) stampSeal(seal);

  for (const plate of $$('.ops .exhibit__plate')) {
    const go = () => void flick(plate);
    ScrollTrigger.create({ trigger: plate, start: 'top 62%', end: 'bottom 38%', onEnter: go, onEnterBack: go });
  }

  for (const n of $$('[data-count]')) countUp(n);
  cctvClock();
}

start();
