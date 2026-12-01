// The Loadout's assignment matrix (Loadout.astro): a crosshair follows the
// pointer, lighting the row and the column under it, and the HUD names the
// item and how many operations used it (or the operation and what it used).
// When the matrix first comes into view, its red dots power up together.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reduced } from './motion/env';
import { hudReadout } from './motion/hud';
import { sound } from './sound/engine';

export function initMatrix() {
  const box = document.querySelector<HTMLElement>('[data-matrix]');
  const table = box?.querySelector<HTMLTableElement>('table');
  if (!box || !table) return;
  const rows = [...table.querySelectorAll<HTMLTableRowElement>('tr[data-row]')];
  const heads = [...table.querySelectorAll<HTMLElement>('thead th[data-col]')];
  const titles = heads.map((h) => h.querySelector('a')?.getAttribute('title') ?? '');
  const codes = heads.map((h) => h.querySelector('.matrix__code')?.textContent ?? '');
  const read = box.querySelector<HTMLElement>('[data-matrix-read]');
  const rName = read?.querySelector<HTMLElement>('[data-read-name]');
  const rKick = read?.querySelector<HTMLElement>('[data-read-kicker]');
  const rSub = read?.querySelector<HTMLElement>('[data-read-sub]');
  const rList = read?.querySelector<HTMLElement>('[data-read-list]');
  const idle = { kick: rKick?.textContent ?? '', name: rName?.textContent ?? '', sub: rSub?.textContent ?? '' };
  const slotOf = (r: HTMLTableRowElement) => {
    let el = r.previousElementSibling;
    while (el && !el.classList.contains('matrix__group')) el = el.previousElementSibling;
    return el?.textContent?.trim() ?? '';
  };
  let shownKey = '';
  /** The readout: the row's item and where it was used, or the column's operation and what it used. */
  const readout = () => {
    if (!read || !rName || !rKick || !rSub || !rList) return;
    const key = row ? `r:${row.dataset.row}` : col >= 0 ? `c:${col}` : '';
    if (key === shownKey) return;
    shownKey = key;
    rList.replaceChildren();
    const item = (code: string, text: string) => {
      const li = document.createElement('li');
      const sp = document.createElement('span');
      sp.textContent = code;
      li.append(sp, text);
      rList.append(li);
    };
    if (row) {
      const used = [...row.querySelectorAll<HTMLElement>('td.is-used')].map((td) => Number(td.dataset.col));
      rKick.textContent = slotOf(row);
      rName.textContent = row.dataset.row ?? '';
      rSub.textContent = `Used in ${used.length} operation${used.length === 1 ? '' : 's'}.`;
      used.forEach((c) => item(codes[c], titles[c]));
    } else if (col >= 0) {
      const used = rows.filter((r) => r.querySelector(`td.is-used[data-col="${col}"]`));
      rKick.textContent = codes[col];
      rName.textContent = titles[col];
      rSub.textContent = `Ran on ${used.length} item${used.length === 1 ? '' : 's'}:`;
      item('', used.map((r) => r.dataset.row).join(' · '));
    } else {
      rKick.textContent = idle.kick;
      rName.textContent = idle.name;
      rSub.textContent = idle.sub;
    }
    rName.classList.toggle('is-idle', !key);
    if (!reduced && key) gsap.fromTo(rName, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' });
  };

  let row: HTMLTableRowElement | null = null;
  let col = -1;
  const paint = () => {
    for (const r of rows) {
      r.classList.toggle('is-row', r === row);
      // With a column picked, the items it used stay bright.
      r.classList.toggle('is-on', col >= 0 && !!r.querySelector(`td.is-used[data-col="${col}"]`));
      for (const td of r.querySelectorAll<HTMLElement>('td')) td.classList.toggle('is-col', Number(td.dataset.col) === col);
    }
    heads.forEach((h, i) => h.classList.toggle('is-col', i === col));
    table.classList.toggle('is-col-on', col >= 0 && !row);
    readout();
    if (row) {
      const n = Number(row.dataset.uses);
      hudReadout(`${row.dataset.row} — ${n} op${n === 1 ? '' : 's'}${col >= 0 ? ` · ${titles[col]}` : ''}`);
    } else if (col >= 0) hudReadout(titles[col]);
    else hudReadout(null);
  };
  table.addEventListener('pointerover', (e) => {
    const el = e.target as Element;
    const r = el.closest<HTMLTableRowElement>('tr[data-row]');
    const cell = el.closest<HTMLElement>('[data-col]');
    const c = cell ? Number(cell.dataset.col) : -1;
    if (r === row && c === col) return;
    row = r;
    col = c;
    paint();
  });
  table.addEventListener('pointerleave', () => {
    row = null;
    col = -1;
    paint();
  });
  table.addEventListener('focusin', (e) => {
    const el = e.target as Element;
    row = el.closest('tr[data-row]');
    const cell = el.closest<HTMLElement>('[data-col]');
    col = cell ? Number(cell.dataset.col) : -1;
    paint();
  });
  table.addEventListener('focusout', () => {
    row = null;
    col = -1;
    paint();
  });

  if (reduced) return;
  // Power-up: every dot at once, like an old halogen lamp on a struggling
  // generator, timed to the MP5 clip that plays with it: a faint catch as the
  // magazine seats, a stutter while the handle grinds back, a sag as it is
  // released, then full glow (with a flare) as it slams home. One CSS
  // variable on the table drives every dot.
  box.classList.add('is-armed');
  const lit = (v: number) => table.style.setProperty('--lit', v.toFixed(3));
  lit(0);
  const level = { v: 0 };
  const set = () => lit(level.v);
  ScrollTrigger.create({
    trigger: box,
    start: 'top 75%',
    once: true,
    onEnter: () => {
      box.classList.remove('is-armed');
      sound.play('rack');
      // [seconds into the clip, level, ramp]
      const steps: [number, number, number][] = [
        [0.25, 0.32, 0.02],
        [0.29, 0.12, 0.04],
        [0.33, 0.42, 0.02],
        [0.4, 0.22, 0.12],
        [0.58, 0.4, 0.02],
        [0.62, 0.26, 0.03],
        [0.66, 0.46, 0.02],
        [0.69, 0.3, 0.02],
        [0.71, 0.55, 0.02],
        [0.74, 0.36, 0.03],
        [0.82, 0.16, 0.04],
        [0.87, 1.35, 0.03],
        [0.9, 1.15, 0.1],
        [1.0, 1, 0.45],
      ];
      const tl = gsap.timeline({ onUpdate: set, onComplete: () => table.style.removeProperty('--lit') });
      for (const [at, v, ramp] of steps) tl.to(level, { v, duration: ramp, ease: 'none' }, at);
    },
  });
}
