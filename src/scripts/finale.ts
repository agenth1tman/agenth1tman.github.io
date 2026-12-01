// The end of the file (Finale.astro): the name drawn as a dot-matrix display.
// Its letters are sampled onto a grid of cells; when the section comes into
// view each column rains down in red glyphs that settle into dots, left to
// right, and the full stop lands last, in red. Afterwards a few cells flicker
// back to a glyph and settle again, like a live board. Run a pointer or a
// finger across it and the dots scatter from it as red glyphs, like a
// disturbed signal, and spring back into the name. Also the Lahore clock.
import { reduced } from './motion/env';
import { site } from '../data/site';
import { sound } from './sound/engine';

const GLYPHS = 'ابپتٹجچدڈرڑسشکگلمنوہی0123456789ABCDEFHKLMNPRSTUVXZ#%&<>';
const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
const BONE = '#e8e6df';
const RED = '#e1251b';

interface Cell {
  x: number;
  y: number;
  red: boolean;
  /** When this cell settles, in seconds from the start. */
  at: number;
  /** Knocked out of place by the pointer: offset and velocity, springing back. */
  dx: number;
  dy: number;
  vx: number;
  vy: number;
}

function lahoreClock() {
  const el = document.querySelector<HTMLElement>('[data-lhr-time]');
  if (!el) return;
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  let timer = 0;
  const tick = () => (el.textContent = fmt.format(new Date()));
  new IntersectionObserver(([e]) => {
    clearInterval(timer);
    if (e.isIntersecting) {
      tick();
      timer = window.setInterval(tick, 1000);
    }
  }).observe(el);
}

export function initFinale() {
  lahoreClock();
  const mark = document.querySelector<HTMLElement>('[data-finale]');
  const canvas = mark?.querySelector<HTMLCanvasElement>('[data-finale-canvas]');
  const g = canvas?.getContext('2d');
  if (!mark || !canvas || !g) return;

  const text = site.name.toUpperCase();
  let cells: Cell[] = [];
  let size = 8;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let start = -1;
  let raf = 0;
  let flick = new Map<Cell, number>();

  /** Sample the name onto a grid: one cell per `size` px where the letters are. */
  function layout() {
    w = mark!.clientWidth;
    size = w < 600 ? 5 : w < 1000 ? 7 : 9;
    // Extra-condensed, like the display face elsewhere (Archivo's width axis).
    const font = (px: number) => `800 extra-condensed ${px}px "Archivo Variable", "Arial Narrow", sans-serif`;
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    // Phones stack it (UMER / SHAHID.) so the letters stay large.
    const lines = w < 600 ? text.split(' ') : [text];
    probe.font = font(Math.round(w * 0.2));
    const widest = Math.max(...lines.map((l) => probe.measureText(l).width)) + probe.measureText('.').width;
    const fontPx = Math.round(w * 0.2 * (w / widest));
    const lineH = Math.ceil(fontPx * 0.78);
    const gap = Math.round(fontPx * 0.12);
    h = lineH * lines.length + gap * (lines.length - 1);
    const pc = probe.canvas;
    pc.width = Math.ceil(w);
    pc.height = h;
    probe.font = font(fontPx);
    probe.textBaseline = 'alphabetic';
    lines.forEach((line, k) => {
      const base = lineH * (k + 1) + gap * k;
      probe.fillStyle = '#fff';
      probe.fillText(line, 0, base);
      if (k === lines.length - 1) {
        probe.fillStyle = '#f00';
        probe.fillText('.', probe.measureText(line).width, base);
      }
    });
    const data = probe.getImageData(0, 0, pc.width, pc.height).data;

    cells = [];
    const cols = Math.floor(w / size);
    const rows = Math.floor(h / size);
    for (let cx = 0; cx < cols; cx++)
      for (let cy = 0; cy < rows; cy++) {
        const px = Math.floor(cx * size + size / 2);
        const py = Math.floor(cy * size + size / 2);
        const i = (py * pc.width + px) * 4;
        if (data[i + 3] < 128) continue;
        const red = data[i + 1] < 100;
        // Columns fall left to right over ~1.4s, each one top to bottom in ~0.45s.
        const at = (cx / cols) * 1.4 + (cy / rows) * 0.45 + (red ? 0.25 : 0) + Math.random() * 0.06;
        cells.push({ x: cx * size, y: cy * size, red, at, dx: 0, dy: 0, vx: 0, vy: 0 });
      }
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas!.width = Math.round(w * dpr);
    canvas!.height = Math.round(h * dpr);
    canvas!.style.height = `${h}px`;
    g!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function dot(c: Cell) {
    const r = size * 0.36;
    g!.fillStyle = c.red ? RED : BONE;
    g!.beginPath();
    g!.arc(c.x + c.dx + size / 2, c.y + c.dy + size / 2, r, 0, Math.PI * 2);
    g!.fill();
  }
  function letter(c: Cell, alpha: number) {
    g!.fillStyle = `rgba(225, 37, 27, ${alpha})`;
    g!.fillText(glyph(), c.x + c.dx + size / 2, c.y + c.dy + size * 0.85);
  }

  function draw(t: number) {
    g!.clearRect(0, 0, w, h);
    g!.font = `${Math.round(size * 1.05)}px "Departure Mono", monospace`;
    g!.textAlign = 'center';
    let busy = false;
    for (const c of cells) {
      const dt = t - c.at;
      if (dt >= 0) {
        const f = flick.get(c);
        // Knocked loose (or flickering), a cell shows as a glyph until it settles.
        if ((f !== undefined && t < f) || Math.abs(c.dx) + Math.abs(c.dy) > size * 0.35) letter(c, 0.9);
        else dot(c);
      } else if (dt > -0.3) {
        // The falling trail: glyphs just above the settling front.
        letter(c, 1 + dt / 0.3);
        busy = true;
      } else busy = true;
    }
    return busy;
  }

  function loop(now: number) {
    const t = (now - start) / 1000;
    const busy = draw(t);
    if (busy) raf = requestAnimationFrame(loop);
    else {
      raf = 0;
      idle(t);
    }
  }

  // Afterwards, now and then a handful of cells flicker back to a glyph for a
  // moment: a live board, not a still. About four times a second at most, and small.
  let idleTimer = 0;
  function idle(t0: number) {
    clearInterval(idleTimer);
    if (reduced) return;
    let t = t0;
    idleTimer = window.setInterval(() => {
      t += 0.25;
      flick = new Map();
      for (let k = 0; k < 6; k++) {
        const c = cells[(Math.random() * cells.length) | 0];
        if (c) flick.set(c, t + 0.12);
      }
      boardT = t;
      if (!stir) {
        draw(t);
        window.setTimeout(() => !stir && draw(t + 0.2), 140);
      }
    }, 250);
  }

  async function play() {
    await prepare();
    mark!.classList.add('is-drawn');
    cancelAnimationFrame(raf);
    if (reduced) {
      draw(99);
      return;
    }
    start = performance.now();
    raf = requestAnimationFrame(loop);
  }

  // ---- The pointer (or a finger sliding across) scatters the dots.
  const pointer = { x: 0, y: 0, on: false };
  let stir = 0;
  let lastNoise = 0;
  let boardT = 99;
  function stirLoop() {
    const step = 1 / 60;
    const R = size * 13;
    let moving = false;
    for (const c of cells) {
      if (pointer.on) {
        const ox = c.x + c.dx + size / 2 - pointer.x;
        const oy = c.y + c.dy + size / 2 - pointer.y;
        const d = Math.hypot(ox, oy);
        if (d < R && d > 0.01) {
          const f = (1 - d / R) ** 2 * 4200;
          c.vx += (ox / d) * f * step;
          c.vy += (oy / d) * f * step;
        }
      }
      // Springs home, a little under-damped so the letters wobble back.
      c.vx += (-140 * c.dx - 13 * c.vx) * step;
      c.vy += (-140 * c.dy - 13 * c.vy) * step;
      c.dx += c.vx * step;
      c.dy += c.vy * step;
      if (Math.abs(c.dx) + Math.abs(c.dy) > 0.05 || Math.abs(c.vx) + Math.abs(c.vy) > 0.5) moving = true;
      else c.dx = c.dy = c.vx = c.vy = 0;
    }
    draw(boardT);
    stir = moving || pointer.on ? requestAnimationFrame(stirLoop) : 0;
  }
  const local = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
  };
  if (!reduced) {
    canvas.addEventListener('pointermove', (e) => {
      if (!played || raf) return;
      local(e);
      pointer.on = true;
      if (!stir) stir = requestAnimationFrame(stirLoop);
      // A faint crackle as the signal is disturbed.
      const now = performance.now();
      if (now - lastNoise > 90) {
        lastNoise = now;
        sound.play('type');
      }
    });
    const off = () => (pointer.on = false);
    canvas.addEventListener('pointerleave', off);
    canvas.addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && off());
    canvas.addEventListener('pointercancel', off);
  }

  // Lay the board out before it arrives (it reads the name's pixels: a few ms), so the
  // frame it scrolls into view is not the one that pays for it.
  let ready: Promise<void> | null = null;
  const prepare = () =>
    (ready ??= (document.fonts?.load('800 100px "Archivo Variable"') ?? Promise.resolve())
      .catch(() => {})
      .then(() => layout()));
  new IntersectionObserver(
    ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
      if (idle) idle(() => void prepare());
      else void prepare();
    },
    { rootMargin: '120% 0px' },
  ).observe(mark);

  let played = false;
  let visible = false;
  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (visible && !played) {
        played = true;
        void play();
      }
      // The live flicker runs only while the board is on screen.
      if (!visible) clearInterval(idleTimer);
      else if (played && start >= 0 && !raf) idle(99);
    },
    { threshold: 0.35 },
  ).observe(mark);

  let lastW = 0;
  new ResizeObserver(() => {
    if (!played || Math.abs(mark.clientWidth - lastW) < 2) return;
    lastW = mark.clientWidth;
    layout();
    draw(99);
  }).observe(mark);
}
