// Runs the boot gate: the sound choice, then the intro (a CRT power-on that
// opens onto the hero). Shown once per browser session; return visitors get a
// shorter boot that skips the log and names their last choice.
import { gsap } from 'gsap';
import { reduced } from './motion/env';
import { holdScroll } from './motion/scroll';
import { scrambleTo } from './motion/decrypt';
import { sound } from './sound/engine';

const BOOTED = 'file.booted';
const VISITED = 'file.visited';

export type BootResult = 'intro' | 'skip' | 'none';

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

      sound.play('power');
      const quick = returning ? 0.6 : 1;
      const [top, bottom] = gate.querySelectorAll('.gate__half');
      const line = gate.querySelector('.gate__line');
      gsap
        .timeline({ onComplete: done })
        .to(panel, { opacity: 0, duration: 0.15, ease: 'none' })
        // The scan line draws across the tube, then the picture opens out of it.
        .fromTo(line, { opacity: 1, scaleX: 0 }, { scaleX: 1, duration: 0.16 * quick, ease: 'power2.in' })
        .to(top, { yPercent: -100, duration: 0.55 * quick, ease: 'expo.out' }, '+=0.05')
        .to(bottom, { yPercent: 100, duration: 0.55 * quick, ease: 'expo.out' }, '<')
        .to(line, { opacity: 0, scaleY: 6, duration: 0.25 * quick, ease: 'power1.out' }, '<');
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
