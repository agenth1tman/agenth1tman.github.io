// HUD: the timecode since boot, the section counter and the nav's current state.
import { gsap } from 'gsap';
import { reduced } from './env';
import { scrambleTo } from './decrypt';

const pad = (n: number) => String(n).padStart(2, '0');

function timecode(el: HTMLElement) {
  const t0 = performance.now();
  let last = '';
  let next = 0;
  gsap.ticker.add(() => {
    const now = performance.now();
    // Redraw 12 times a second (the grain's rhythm), not every frame: each
    // redraw is a layout and paint, and phones feel it while scrolling.
    if (now < next) return;
    next = now + 1000 / 12;
    const ms = now - t0;
    const s = Math.floor(ms / 1000);
    // Reduced motion: the clock still runs, but only the seconds tick.
    const f = reduced ? 0 : Math.floor((ms % 1000) / (1000 / 30));
    const text = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f)}`;
    if (text !== last) el.textContent = last = text;
  });
}

type Section = { id: string; label: string };

let readoutLabel: ((text: string | null) => void) | null = null;

/** Show a short readout in the HUD label (a hovered loadout item); null restores the section. */
export function hudReadout(text: string | null) {
  readoutLabel?.(text);
}

function counter(hud: HTMLElement, sections: Section[], onChange?: (s: Section) => void) {
  const count = hud.querySelector<HTMLElement>('[data-hud-count]');
  const label = hud.querySelector<HTMLElement>('[data-hud-label]');
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.site-header__link')];
  const total = pad(sections.length);
  let current = '';
  let overridden = false;
  readoutLabel = (text) => {
    if (!label) return;
    const i = sections.findIndex((s) => s.id === current);
    overridden = text !== null;
    const next = text ?? sections[i]?.label ?? '';
    if (reduced) label.textContent = next;
    else scrambleTo(label, next, { frames: 3 });
  };

  const set = (id: string) => {
    if (id === current) return;
    current = id;
    const i = sections.findIndex((s) => s.id === id);
    if (count) count.textContent = `${pad(i + 1)} / ${total}`;
    if (label && !overridden) {
      if (reduced) label.textContent = sections[i].label;
      else scrambleTo(label, sections[i].label);
    }
    for (const a of links) {
      if (a.hash === `#${id}`) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
    onChange?.(sections[i]);
  };

  // A thin band just above the middle of the viewport: whichever section
  // crosses it is current. The interlude is not counted, so it keeps the last.
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) set((e.target as HTMLElement).dataset.hudSection ?? e.target.id);
    },
    { rootMargin: '-42% 0px -57% 0px' },
  );
  for (const s of sections) {
    const el = document.getElementById(s.id);
    if (el) io.observe(el);
  }
  // Parts of the page that count as a section without being one (the finale is Contact's).
  for (const el of document.querySelectorAll('[data-hud-section]')) io.observe(el);
}

export function initHud(onSection?: (s: Section) => void) {
  const hud = document.querySelector<HTMLElement>('[data-hud]');
  if (!hud) return;
  const tc = hud.querySelector<HTMLElement>('[data-hud-tc]');
  if (tc) timecode(tc);
  if (hud.dataset.sections) counter(hud, JSON.parse(hud.dataset.sections), onSection);
}
