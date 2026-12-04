// Page motion and sound wiring. Each section's markup is complete without this
// file: it only adds motion and sound on top (the static build is the no-JS and
// reduced-motion form).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reduced, finePointer } from './motion/env';
import { initScroll, onScrollTime } from './motion/scroll';
import { initHud, hudReadout } from './motion/hud';
import { initNoise } from './motion/crt';
import { prepareDecrypt } from './motion/decrypt';
import { redact } from './motion/redact';
import { stampDossier, stampSeal } from './motion/stamp';
import { flick } from './motion/flick';
import { countUp } from './motion/count';
import { sound } from './sound/engine';
import { runBoot, returningVisit } from './boot';
import { initDive } from './dive';
import { initOperations } from './operations';
import { decideStage, stageVerdict } from './stage/index';
import { initDeployCall } from './deploy-call';
import { initFinale } from './finale';
import { initInterlude } from './interlude';
import { initMatrix } from './matrix';
import { initSnapshot } from './snapshot';
import { initManifesto } from './manifesto';
import { initCursor } from './motion/cursor';
import { initMenu } from './motion/menu';
import { initHeader } from './motion/header';
import { initTeleport } from './motion/teleport';
import { initCut, holdCut } from './motion/cut';
import { initDebrief } from './debrief';
import { initNoSignal } from './nosignal';
import { initArchive } from './archive';

const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string) => [...document.querySelectorAll<T>(sel)];

const type = () => sound.play('type');

/** Section headings decrypt as they enter the view. */
function decryptHeadings() {
  for (const h of $$('main .h2:not(.debrief__title)')) {
    const d = prepareDecrypt(h, { onGlyph: type });
    ScrollTrigger.create({ trigger: h, start: 'top 88%', once: true, onEnter: () => void d.play() });
  }
}

/** The hero's readout lines and name, held until the boot gate opens. */
function prepareHero() {
  const lines = $$('.signal__readout > span').map((el) => prepareDecrypt(el, { frames: 4, maxFrames: 16, onGlyph: type }));
  const name = $('.signal__name, .debrief__title');
  const title = name ? prepareDecrypt(name, { frames: 8, maxFrames: 26, onGlyph: type }) : null;
  return {
    play() {
      lines.forEach((d, i) => gsap.delayedCall(i * 0.12, () => void d.play()));
      if (title) gsap.delayedCall(lines.length ? 0.2 : 0, () => void title.play());
    },
    finish() {
      for (const d of [...lines, title]) d?.finish();
    },
  };
}

/** The CCTV still's clock runs on scroll time: it stops when you stop. */
function cctvClock() {
  const el = $('.cctv__time');
  if (!el) return;
  const [h, m, s] = (el.textContent ?? '22:14:07').split(':').map(Number);
  let t = h * 3600 + m * 60 + s;
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  let last = '';
  let visible = false;
  let since = 0;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(el);
  onScrollTime((dt) => {
    t += dt;
    since += dt;
    // Redraw only on screen, and at most 12 times a second of scroll time.
    if (!visible || since < 1 / 12) return;
    since = 0;
    const text = `${pad(t / 3600)}:${pad((t / 60) % 60)}:${pad(t % 60)}:${pad((t % 1) * 30)}`;
    if (text !== last) el.textContent = last = text;
  });
}

function soundToggle() {
  const btn = $<HTMLButtonElement>('[data-sound-toggle]');
  if (!btn) return;
  const state = btn.querySelector<HTMLElement>('[data-sound-state]');
  const show = (on: boolean) => {
    btn.setAttribute('aria-pressed', String(on));
    if (state) state.textContent = on ? ' on' : ' off';
  };
  show(sound.saved === 'on');
  btn.hidden = false;
  btn.addEventListener('click', () => {
    sound.set(!sound.on);
    sound.play('blip');
  });
  sound.onChange(show);
}

/** Hover ticks on the controls, and the loadout's tick plus HUD readout. */
function uiSounds() {
  if (finePointer) {
    document.addEventListener('pointerover', (e) => {
      const sel = '.site-header__link, .btn, .sound, [data-item], .rail__link';
      const el = (e.target as Element).closest(sel);
      const from = (e.relatedTarget as Element | null)?.closest(sel);
      if (el && el !== from) sound.play('tick');
    });
  }

  for (const item of $$('[data-item]')) {
    const uses = Number(item.dataset.uses);
    const text = `${item.dataset.item} — ${uses} op${uses === 1 ? '' : 's'}`;
    const enter = () => hudReadout(text);
    const leave = () => hudReadout(null);
    item.addEventListener('pointerenter', enter);
    item.addEventListener('pointerleave', leave);
    item.addEventListener('focusin', enter);
    item.addEventListener('focusout', leave);
  }
}

/** Links off the site open in a new tab (and can't reach back into this one). */
function externalLinks() {
  for (const a of $$<HTMLAnchorElement>('a[href^="http"]')) {
    if (a.origin === location.origin) continue;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    // Say so to screen readers, who can't see the tab open.
    if (a.hasAttribute('aria-label')) a.setAttribute('aria-label', `${a.getAttribute('aria-label')} (opens in a new tab)`);
    else a.insertAdjacentHTML('beforeend', '<span class="visually-hidden"> (opens in a new tab)</span>');
  }
}

async function start() {
  externalLinks();
  if (document.body.classList.contains('is-bare')) return;
  (window as unknown as { __fileBoot: boolean }).__fileBoot = true;

  initCut();
  initScroll();
  initHeader();
  initTeleport();
  initHud();
  soundToggle();
  uiSounds();
  initDeployCall();
  initCursor();
  initMenu();
  const gate = runBoot();
  // The TV: power-on after the gate, then the dive into the hero. Arrival can
  // come before the hero is ready (a reload part-way down), so it is queued.
  let arrived = false;
  let onArrive = () => void (arrived = true);
  const dive = initDive({ gate, returning: () => returningVisit, onArrive: () => onArrive() });
  // No TV, no probe: the other 3D pieces keep their stills.
  if (!dive) decideStage(false);
  // An arriving cut opens once the TV has been built and probed (or sent to its poster).
  holdCut(stageVerdict);
  void gate.then((r) => r === 'none' && sound.resumeOnGesture());
  initOperations();
  initInterlude();
  initMatrix();
  initSnapshot();
  initManifesto();
  initFinale();
  initDebrief();
  initNoSignal();
  initArchive();

  // Reduced motion keeps the static build (Operations changes file with a fade).
  if (reduced) return;

  initNoise(document.documentElement);
  const hero = prepareHero();
  decryptHeadings();

  for (const p of $$('.sheet__bio p')) redact(p, { onLine: type });
  const stamps = $('.sheet__stamp');
  if (stamps) stampDossier(stamps, { onHit: () => sound.play('stamp'), onStrike: () => sound.play('strike') });
  const seal = $('.citation .seal');
  if (seal) stampSeal(seal, { onHit: () => sound.play('stamp') });

  for (const n of $$('[data-count]')) countUp(n);
  cctvClock();

  // The hero waits for the gate, and with the TV, for the dive to reach it:
  // the screen takes a faint static hit as you come through the glass, then
  // the name decodes. Skipping the intro skips the decode too.
  const result = await gate;
  const screen = $('.signal__screen');
  if (result === 'skip') hero.finish();
  if (!dive) {
    if (result === 'intro' && screen) flick(screen, { strength: 0.18 });
    if (result !== 'skip') hero.play();
    return;
  }
  const arrive = () => {
    if (screen) flick(screen, { strength: 0.18, onFlick: () => sound.play('static') });
    if (result !== 'skip') hero.play();
  };
  if (arrived) arrive();
  else onArrive = arrive;
}

void start();
