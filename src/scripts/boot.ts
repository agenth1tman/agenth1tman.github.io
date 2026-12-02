// Runs the boot gate, the film's title card: a loading count while the type,
// the pictures and the 3D set come in, then the sound choice, then the card
// dissolves, the cover lifts on the dark room, the lamp flickers on and the TV
// powers on (dive.ts), while the letterbox bars draw back. Shown once per
// browser session; return visitors get a shorter boot that skips the log and
// names their last choice.
import { gsap } from 'gsap';
import { reduced } from './motion/env';
import { holdScroll } from './motion/scroll';
import { scrambleTo } from './motion/decrypt';
import { sound } from './sound/engine';
import { stageVerdict } from './stage/index';
import { createGlobe } from './globe';
import { site } from '../data/site';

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

/** Resolves when `p` settles or after `ms`, whichever is first. */
const within = (p: Promise<unknown>, ms: number) =>
  Promise.race([p.then(() => undefined, () => undefined), new Promise<void>((r) => window.setTimeout(r, ms))]);

/**
 * The loading count: each task fills its share of the meter when it is done,
 * and the count creeps on through the task in hand so it never sits still.
 * The 3D set is done once its verdict is in (built and passed the frame-rate
 * probe, or sent to its poster), which dive.ts gives up on after 12s.
 */
function load(gate: HTMLElement) {
  const pct = gate.querySelector<HTMLElement>('[data-gate-pct]')!;
  const meter = gate.querySelector<HTMLElement>('[data-gate-meter]')!;
  const status = gate.querySelector<HTMLElement>('[data-gate-status]')!;
  const tasks: [string, number, Promise<unknown>][] = [
    ['type', 0.2, within(document.fonts?.ready ?? Promise.resolve(), 4000)],
    ['pictures', 0.35, within(document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true })), 8000)],
    ['set', 0.45, within(stageVerdict, 13000)],
  ];
  let target = 0;
  let shown = 0;
  let creep = 0;
  const settled = tasks.map(([id, share, done]) =>
    done.then(() => {
      target += share;
      const row = gate.querySelector<HTMLElement>(`[data-gate-task="${id}"]`);
      row?.classList.add('is-ready');
      const state = row?.querySelector<HTMLElement>('[data-gate-state]');
      if (state) reduced ? (state.textContent = 'Ready') : void scrambleTo(state, 'Ready', { frames: 3 });
    }),
  );
  const draw = () => {
    // Creep toward the next share while waiting, never past 90% of it.
    creep = Math.min(creep + 0.0009, 0.09);
    const goal = Math.min(1, target + (target < 0.999 ? creep : 0));
    shown += (goal - shown) * (reduced ? 1 : 0.12);
    pct.textContent = String(Math.round(shown * 100)).padStart(3, '0');
    meter.style.transform = `scaleX(${shown})`;
  };
  gsap.ticker.add(draw);
  // A beat at least, so a fast load still reads as a count, not a flash.
  return Promise.all([...settled, new Promise((r) => window.setTimeout(r, reduced ? 0 : 900))]).then(
    () =>
      new Promise<void>((resolve) => {
        target = 1;
        creep = 0;
        status.textContent = 'Loaded.';
        window.setTimeout(() => {
          gsap.ticker.remove(draw);
          pct.textContent = '100';
          meter.style.transform = 'scaleX(1)';
          resolve();
        }, reduced ? 0 : 450);
      }),
  );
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
  const panel = gate.querySelector<HTMLElement>('[data-gate-panel]')!;
  const card = gate.querySelector<HTMLElement>('[data-gate-card]')!;
  const loader = gate.querySelector<HTMLElement>('[data-gate-load]')!;
  const reel = gate.querySelector<HTMLElement>('[data-gate-reel]');

  holdScroll(true);
  for (const el of behind()) el.inert = true;
  gate.classList.toggle('is-return', returning);
  gate.classList.add('is-loading');
  card.inert = true;

  for (const b of choices) b.classList.toggle('btn--primary', b.dataset.gateChoice === preferred);
  if (returning && sound.saved) {
    const last = gate.querySelector<HTMLElement>('[data-gate-last]')!;
    last.textContent = `Last time: sound ${sound.saved}`;
    last.hidden = false;
  }
  const values = [...gate.querySelectorAll<HTMLElement>('[data-gate-value]')];
  if (!returning && !reduced) for (const el of values) el.textContent = '';

  // Loaded: the count lifts away and the card comes up in its place; on a
  // first visit its log lines decode one after another while the choice waits.
  // The globe turns while the file loads; loaded, it finds Lahore and says so.
  const globeCanvas = gate.querySelector<HTMLCanvasElement>('[data-gate-globe]');
  const globe = globeCanvas ? createGlobe(globeCanvas, reduced) : null;
  const found = gate.querySelector<HTMLElement>('[data-gate-found]');
  const where = gate.querySelector<HTMLElement>('[data-gate-where]');
  const locate = async () => {
    await globe?.locate();
    loader.classList.add('is-found');
    if (reel) reel.textContent = 'Located';
    if (reduced) {
      if (found) found.textContent = 'Agent located';
      if (where) where.textContent = `${site.city} · ${site.readout.replace(/^LHR /, '')}`;
      return;
    }
    if (found) void scrambleTo(found, 'Agent located', { frames: 4 });
    if (where) void scrambleTo(where, `${site.city} · ${site.readout.replace(/^LHR /, '')}`, { frames: 4 });
    await new Promise((r) => window.setTimeout(r, 1300));
  };

  void load(gate).then(locate).then(() => {
    const reveal = () => {
      globe?.stop();
      gate.classList.remove('is-loading');
      card.inert = false;
      choices.find((b) => b.dataset.gateChoice === preferred)?.focus();
    };
    if (reduced) return reveal();
    gsap
      .timeline()
      .to(loader, { opacity: 0, y: -18, filter: 'blur(6px)', duration: 0.4, ease: 'power2.in' })
      .add(reveal)
      .from([...card.children].filter((el) => !(el as HTMLElement).hidden), { opacity: 0, y: 16, duration: 0.6, ease: 'power3.out', stagger: 0.06 });
    if (!returning)
      values.forEach((el, i) => gsap.delayedCall(0.55 + i * 0.3, () => void scrambleTo(el, el.dataset.gateValue ?? '', { frames: 5 })));
  });

  return new Promise((resolve) => {
    const close = (intro: boolean) => {
      remember(sessionStorage, BOOTED);
      remember(localStorage, VISITED);
      for (const b of choices) b.disabled = true;
      const done = () => {
        html.classList.remove('is-booting');
        for (const el of behind()) el.inert = false;
        holdScroll(false);
        // The chosen button is disabled and goes with the gate: hand focus to
        // the page so the next Tab starts at the top of it, not at <body>.
        document.getElementById('main')?.focus({ preventScroll: true });
        resolve(intro ? 'intro' : 'skip');
      };
      const leave = () => {
        done();
        gate.remove();
      };

      if (!intro || reduced) {
        gsap.to(gate, { opacity: 0, duration: 0.15, ease: 'none', onComplete: leave });
        return;
      }

      // The card dissolves upward; the cover lifts on the dark room and the
      // page is handed over (the lamp and the TV take it from there); the
      // letterbox bars hold a beat for the lamp, then draw back.
      const cover = gate.querySelector<HTMLElement>('[data-gate-cover]');
      const [top, bottom] = gate.querySelectorAll<HTMLElement>('[data-gate-bar]');
      gate.style.pointerEvents = 'none';
      gate.classList.add('is-leaving');
      gsap
        .timeline({ onComplete: () => gate.remove() })
        .to(panel, { opacity: 0, y: -14, filter: 'blur(6px)', duration: 0.5, ease: 'power2.in' })
        .to(cover ?? [], { opacity: 0, duration: 0.45, ease: 'power1.inOut' }, '-=0.15')
        .add(done)
        .to(top ?? [], { yPercent: -100, duration: 1.4, ease: 'power3.inOut' }, '+=1.1')
        .to(bottom ?? [], { yPercent: 100, duration: 1.4, ease: 'power3.inOut' }, '<');
    };

    for (const b of choices) {
      b.addEventListener('click', () => {
        sound.set(b.dataset.gateChoice === 'on');
        close(true);
      });
    }
    // Escape, once loaded, goes straight in without the power-on. The key
    // still counts as a gesture, so a remembered "on" can resume.
    gate.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || gate.classList.contains('is-loading')) return;
      if (sound.saved === 'on') sound.set(true, { persist: false });
      close(false);
    });
  });
}
