// Runs the boot gate: the sound choice, then the intro (the cover lifts on the
// TV, which powers on: see dive.ts). Shown once per browser session; return
// visitors get a shorter boot that skips the log and names their last choice.
import { gsap } from 'gsap';
import { reduced } from './motion/env';
import { holdScroll } from './motion/scroll';
import { scrambleTo } from './motion/decrypt';
import { sound } from './sound/engine';

const BOOTED = 'file.booted';
const VISITED = 'file.visited';

export type BootResult = 'intro' | 'skip' | 'none';

/** Whether this visitor has been here before (their power-on runs quicker). */
export let returningVisit = false;

function remember(store: Storage, key: string) {
  try {
    store.setItem(key, '1');
  } catch {}
}
function recall(store: Storage, key: string) {
  try {
    return store.getItem(key) === '1';
  } catch {
    return false;
  }
}

/** Everything behind the gate, made inert while it is open. */
const behind = () => document.querySelectorAll<HTMLElement>('.skip-link, .site-header, .hudbar, main, .site-footer');

export function runBoot(): Promise<BootResult> {
  const html = document.documentElement;
  const gate = document.querySelector<HTMLElement>('[data-gate]');
  if (!gate || !html.classList.contains('is-booting')) {
    gate?.remove();
    return Promise.resolve('none');
  }

  const returning = recall(localStorage, VISITED);
  returningVisit = returning;
  const fallback = reduced ? 'off' : 'on';
  const preferred = sound.saved ?? fallback;
  const choices = [...gate.querySelectorAll<HTMLButtonElement>('[data-gate-choice]')];
  const skip = gate.querySelector<HTMLButtonElement>('[data-gate-skip]')!;
  const panel = gate.querySelector<HTMLElement>('[data-gate-panel]')!;

  holdScroll(true);
  for (const el of behind()) el.inert = true;
  gate.classList.toggle('is-return', returning);

  for (const b of choices) b.classList.toggle('btn--primary', b.dataset.gateChoice === preferred);
  if (returning && sound.saved) {
    const last = gate.querySelector<HTMLElement>('[data-gate-last]')!;
    last.textContent = `Last time: sound ${sound.saved}`;
    last.hidden = false;
  }
  choices.find((b) => b.dataset.gateChoice === preferred)?.focus();

  // First visit: the log lines decode one after another while the choice waits.
  if (!returning && !reduced) {
    gate.querySelectorAll<HTMLElement>('[data-gate-value]').forEach((el, i) => {
      const text = el.dataset.gateValue ?? '';
      el.textContent = '';
      gsap.delayedCall(0.25 + i * 0.3, () => void scrambleTo(el, text, { frames: 5 }));
    });
  }

  return new Promise((resolve) => {
    const close = (intro: boolean) => {
      remember(sessionStorage, BOOTED);
      remember(localStorage, VISITED);
      for (const b of [...choices, skip]) b.disabled = true;
      const done = () => {
        html.classList.remove('is-booting');
        for (const el of behind()) el.inert = false;
        holdScroll(false);
        gate.remove();
        resolve(intro ? 'intro' : 'skip');
      };

      if (!intro || reduced) {
        gsap.to(gate, { opacity: 0, duration: 0.15, ease: 'none', onComplete: done });
        return;
      }

      // The choice fades, then the cover lifts on the dark room. The TV's
      // power-on (dive.ts) takes it from there.
      gsap
        .timeline({ onComplete: done })
        .to(panel, { opacity: 0, duration: 0.15, ease: 'none' })
        .to(gate, { opacity: 0, duration: 0.3, ease: 'power1.out' }, 0.1);
    };

    for (const b of choices) {
      b.addEventListener('click', () => {
        sound.set(b.dataset.gateChoice === 'on');
        close(true);
      });
    }
    const skipIntro = () => {
      // The skip click still counts as a gesture, so a remembered "on" can resume.
      if (sound.saved === 'on') sound.set(true, { persist: false });
      close(false);
    };
    skip.addEventListener('click', skipIntro);
    gate.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') skipIntro();
    });
  });
}
