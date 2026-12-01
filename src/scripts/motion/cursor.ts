// The reticle: a custom cursor for mouse and trackpad. A red point that
// follows the pointer exactly, and corner brackets that trail it. Over
// anything you can press, the brackets lock round it and the thing itself
// leans a few pixels toward the pointer (the magnet). Over the 3D sets it
// says what a drag or a click will do. The brackets are bone on dark grounds
// and turn ink over light ones (a short fade). Touch screens and reduced motion keep
// the system cursor; keyboard focus is unchanged.
import { gsap } from 'gsap';
import { reduced, finePointer } from './env';

const TARGETS = 'a[href], button:not(:disabled), [data-magnet], [role="button"], summary, label[for]';
// Lean toward the pointer by this share of the offset, up to MAX pixels.
const PULL = 0.22;
const MAX = 7;

/**
 * Whether the ground under a point is light: the first solid, visible
 * background behind it. Layers faded out (a light ground waiting at opacity 0)
 * are looked through.
 */
function lightAt(x: number, y: number) {
  for (const node of document.elementsFromPoint(x, y)) {
    if (node.closest('.reticle')) continue;
    const css = getComputedStyle(node);
    if (Number(css.opacity) < 0.5) continue;
    const m = css.backgroundColor.match(/[\d.]+/g);
    if (m && (m[3] === undefined || Number(m[3]) > 0.5)) {
      const [r, g, b] = m.map(Number);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
    }
  }
  return false;
}

export function initCursor() {
  if (!finePointer || reduced) return;
  const root = document.documentElement;
  const el = document.createElement('div');
  el.className = 'reticle';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<span class="reticle__dot"></span><span class="reticle__box"><i></i><i></i><i></i><i></i></span><span class="reticle__tag"></span>';
  document.body.append(el);
  const dot = el.querySelector<HTMLElement>('.reticle__dot')!;
  const box = el.querySelector<HTMLElement>('.reticle__box')!;
  const tag = el.querySelector<HTMLElement>('.reticle__tag')!;
  root.classList.add('has-reticle');

  const mouse = { x: -100, y: -100 };
  // The brackets' box: where it is and where it is going (centre and size).
  const cur = { x: -100, y: -100, w: 26, h: 26 };
  const goal = { x: -100, y: -100, w: 26, h: 26 };
  let target: HTMLElement | null = null;
  let visible = false;
  let down = false;

  // How far each pulled element is nudged now; released ones ease back to rest.
  const pulled = new Map<HTMLElement, { x: number; y: number }>();
  const release = (t: HTMLElement | null) => {
    t?.classList.remove('is-magnet');
  };

  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      if (!visible) {
        visible = true;
        el.classList.add('is-on');
        cur.x = goal.x = mouse.x;
        cur.y = goal.y = mouse.y;
      }
      const hit = (e.target as Element | null)?.closest<HTMLElement>(TARGETS) ?? null;
      if (hit !== target) {
        release(target);
        target = hit;
        target?.classList.add('is-magnet');
      }
      // The 3D sets set their own cursor while you are on a part of them.
      const host = (e.target as Element | null)?.closest<HTMLElement>('[data-dive], [data-ops-host], [data-locker-host]');
      const want = host?.style.cursor ?? '';
      tag.textContent = !target && want === 'grab' ? 'Drag' : '';
      el.classList.toggle('is-part', !target && want === 'pointer');
      el.classList.toggle('is-drag', !target && (want === 'grab' || want === 'grabbing'));
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => {
    visible = false;
    el.classList.remove('is-on');
    release(target);
    target = null;
  });
  addEventListener('pointerdown', (e) => e.pointerType === 'mouse' && (down = true));
  addEventListener('pointerup', () => (down = false));
  // A click that navigates or removes the element should not leave it pulled.
  addEventListener('blur', () => {
    release(target);
    target = null;
  });

  // What the brackets sit on: checked a few times a second (the page scrolls under a still pointer too).
  let lastLook = 0;
  gsap.ticker.add((_t, dtMs) => {
    if (!visible) return;
    const now = performance.now();
    if (now - lastLook > 120) {
      lastLook = now;
      el.classList.toggle('on-light', lightAt(mouse.x, mouse.y));
    }
    const k = 1 - Math.pow(1 - 0.28, dtMs / 16.67);
    // Ease every pulled element toward its goal: the target toward the
    // pointer, the rest back to rest.
    for (const [node, d] of pulled) {
      let gx = 0;
      let gy = 0;
      if (node === target) {
        const r = node.getBoundingClientRect();
        // The box as measured includes the nudge; take it off to find the rest position.
        gx = Math.max(-MAX, Math.min(MAX, (mouse.x - (r.left + r.width / 2 - d.x)) * PULL));
        gy = Math.max(-MAX, Math.min(MAX, (mouse.y - (r.top + r.height / 2 - d.y)) * PULL));
      }
      d.x += (gx - d.x) * k;
      d.y += (gy - d.y) * k;
      if (node !== target && Math.abs(d.x) < 0.05 && Math.abs(d.y) < 0.05) {
        node.style.removeProperty('translate');
        pulled.delete(node);
      } else node.style.translate = `${d.x.toFixed(2)}px ${d.y.toFixed(2)}px`;
    }
    if (target && !pulled.has(target)) pulled.set(target, { x: 0, y: 0 });
    if (target && target.isConnected) {
      const r = target.getBoundingClientRect();
      // Lock round the target where it sits now (nudged toward the pointer).
      goal.x = r.left + r.width / 2;
      goal.y = r.top + r.height / 2;
      goal.w = r.width + 14;
      goal.h = r.height + 12;
    } else {
      if (target) {
        release(target);
        target = null;
      }
      const big = el.classList.contains('is-drag') ? 54 : el.classList.contains('is-part') ? 34 : 26;
      goal.x = mouse.x;
      goal.y = mouse.y;
      goal.w = goal.h = big;
    }
    const press = down ? 0.86 : 1;
    cur.x += (goal.x - cur.x) * k;
    cur.y += (goal.y - cur.y) * k;
    cur.w += (goal.w * press - cur.w) * k;
    cur.h += (goal.h * press - cur.h) * k;
    dot.style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;
    box.style.transform = `translate(${cur.x - cur.w / 2}px, ${cur.y - cur.h / 2}px)`;
    box.style.width = `${cur.w}px`;
    box.style.height = `${cur.h}px`;
    tag.style.transform = `translate(${cur.x + cur.w / 2 + 6}px, ${cur.y - cur.h / 2}px)`;
    el.classList.toggle('is-locked', !!target);
  });
}
