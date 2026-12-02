// The interlude (Interlude.astro): FILE 0002, on the visitor. Each line is
// worked out in the browser (nothing is sent anywhere) and typed out as the
// sheet scrolls past: time moves only while you scroll. The running lines
// (time on file, distance) keep counting once typed. At the end the sheet is
// stamped CLEARED. Reduced motion shows it all at once, stamped.
import { reduced } from './motion/env';
import { sound } from './sound/engine';
import { site, sections } from '../data/site';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const LAHORE = 'Asia/Karachi';

/** Minutes a time zone is ahead of UTC right now. */
function offset(zone: string) {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour12: false, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const local = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'));
  return Math.round((local - now.getTime()) / 60000);
}

function terminal() {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'a browser';
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'a Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'an unknown system';
  const dark = matchMedia('(prefers-color-scheme: dark)').matches ? ', dark mode' : '';
  return `${browser} on ${os}, ${innerWidth}×${innerHeight}${dark}`;
}

/** A 32-bit hash (FNV-1a) of everything the browser says about itself. */
function hashOf(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * A fingerprint for this browser: ridges spiralling out of a core, as
 * polylines in a unit box. The hash sets the whorl's tightness, its lean and
 * offset, how the ridges wander, and where they break or fork.
 */
function printRidges(seed: number, density = 1) {
  const r = rng(seed);
  const cx = 0.5 + (r() - 0.5) * 0.12;
  const cy = 0.46 + (r() - 0.5) * 0.1;
  const tilt = (r() - 0.5) * 0.8;
  const squash = 0.72 + r() * 0.2;
  // A small print gets fewer, wider ridges, or they run together.
  const spacing = (0.0118 + r() * 0.0018) / density;
  const turns = Math.round(40 * density);
  const waves = [1 + Math.floor(r() * 3), 2 + Math.floor(r() * 4), 5 + Math.floor(r() * 4)];
  const phase = waves.map(() => r() * Math.PI * 2);
  const amp = [0.12 + r() * 0.1, 0.05 + r() * 0.05, 0.015 + r() * 0.01];
  // A loop pattern pulls the upper ridges into a U; a whorl keeps them round.
  const loop = r() * 0.6;
  const lines: [number, number][][] = [];
  let line: [number, number][] = [];
  const steps = turns * 90;
  for (let i = 0; i < steps; i++) {
    const a = (i / 90) * Math.PI * 2;
    const k = a / (Math.PI * 2);
    let rad = spacing * (k + 0.6);
    rad *= 1 + amp[0] * Math.sin(a * waves[0] + phase[0]) * Math.min(1, k / 4) + amp[1] * Math.sin(a * waves[1] + phase[1]) + amp[2] * Math.sin(a * waves[2] + phase[2] + k);
    let x = Math.cos(a) * rad;
    let y = Math.sin(a) * rad * squash;
    // The loop: the top of each ridge is drawn up and over to one side.
    if (y < 0) x += loop * y * y * 4;
    const rx = x * Math.cos(tilt) - y * Math.sin(tilt);
    const ry = x * Math.sin(tilt) + y * Math.cos(tilt);
    const px = cx + rx;
    const py = cy + ry;
    // Inside the fingertip's oval only; ridges end and fork now and then.
    const inside = ((px - 0.5) / 0.42) ** 2 + ((py - 0.5) / 0.47) ** 2 < 1;
    const gap = r() < 0.0035;
    if (!inside || gap) {
      if (line.length > 3) lines.push(line);
      line = [];
      if (gap) i += 4 + Math.floor(r() * 10);
      continue;
    }
    line.push([px, py]);
  }
  if (line.length > 3) lines.push(line);
  return lines;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
function duration(s: number) {
  const m = Math.floor(s / 60);
  return m ? `${plural(m, 'min')} ${Math.floor(s % 60)} s` : `${Math.floor(s)} s`;
}

export function initInterlude() {
  const section = document.querySelector<HTMLElement>('[data-interlude]');
  const rows = section?.querySelector<HTMLElement>('[data-visitor]');
  const stampEl = section?.querySelector<HTMLElement>('[data-visitor-stamp]');
  if (!section || !rows || !stampEl) return;
  const cell = (k: string) => rows.querySelector<HTMLElement>(`[data-v="${k}"]`)!;
  const t0 = performance.now();

  // ---- The print: drawn from the browser's own details, inked out from the core.
  const canvas = section.querySelector<HTMLCanvasElement>('[data-print]');
  const nav = navigator as Navigator & { deviceMemory?: number };
  const seed = hashOf([navigator.userAgent, navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone, screen.width, screen.height, devicePixelRatio, navigator.hardwareConcurrency, nav.deviceMemory ?? 0].join('|'));
  const caseEl = section.querySelector<HTMLElement>('[data-v-case]');
  if (caseEl) caseEl.textContent = `Case 0002-${seed.toString(16).toUpperCase().padStart(8, '0').slice(0, 4)}`;
  let ridges: [number, number][][] = [];
  let builtFor = 0;
  let inked = -1;
  const ink = (share: number) => {
    if (!canvas) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w) return;
    if (w !== builtFor) {
      builtFor = w;
      ridges = printRidges(seed, Math.min(1, Math.max(0.45, w / 230)));
      inked = -1;
    }
    const count = Math.round(ridges.length * share);
    if (count === inked) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      inked = -1;
    }
    g.setTransform(dpr * w, 0, 0, dpr * h, 0, 0);
    if (count < inked || inked < 0) {
      g.clearRect(0, 0, 1, 1);
      inked = 0;
    }
    // Ink: a deep red, a little uneven, thinner toward the edge of the pad.
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = inked; i < count; i++) {
      const pts = ridges[i];
      g.strokeStyle = `rgba(150, 22, 16, ${0.72 + ((i * 37) % 10) / 40})`;
      g.lineWidth = (Math.min(1.7, w / 110) - (i / ridges.length) * 0.4) / w;
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]);
      g.stroke();
    }
    inked = count;
  };

  // ---- What the browser says, and what it has counted.
  let scrolled = 0;
  let lastY = scrollY;
  addEventListener(
    'scroll',
    () => {
      scrolled += Math.abs(scrollY - lastY);
      lastY = scrollY;
    },
    { passive: true },
  );
  // Time on the subject's own file (the dossier) while at least half of it shows.
  let onFile = 0;
  let since = 0;
  const dossier = document.getElementById('file');
  if (dossier)
    new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) since = performance.now();
        else if (since) {
          onFile += (performance.now() - since) / 1000;
          since = 0;
        }
      },
      { threshold: 0.35 },
    ).observe(dossier);
  const fileTime = () => onFile + (since ? (performance.now() - since) / 1000 : 0);

  // The route: each section the visitor has had in view, in the order they
  // came to it, and how many times they jumped instead of scrolling (a
  // teleport announces itself with header:show).
  const route: string[] = [];
  const before = sections.filter((x) => x.id !== 'contact');
  const seenIO = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const label = before.find((x) => x.id === e.target.id)?.label;
        if (label && !route.includes(label)) route.push(label);
      }
    },
    // A reading line across the middle of the view: sections taller than the
    // screen (Operations) never show a quarter of themselves at once.
    { rootMargin: '-50% 0px -50% 0px' },
  );
  for (const { id } of before) {
    const el = document.getElementById(id);
    if (el) seenIO.observe(el);
  }
  let jumps = 0;
  addEventListener('header:show', () => jumps++);

  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const lhr = new Intl.DateTimeFormat('en-GB', { timeZone: LAHORE, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const returning = (() => {
    try {
      return localStorage.getItem('file.visited') === '1';
    } catch {
      return false;
    }
  })();

  const values: Record<string, () => string> = {
    opened: () => `${lhr.format(new Date())} PKT in ${site.city}. ${returning ? 'Not your first visit.' : 'First visit on record.'}`,
    clock: () => {
      if (zone === LAHORE) return 'Same clock as Lahore. Local, then.';
      const d = Math.round((offset(LAHORE) - offset(zone)) / 60);
      const city = zone.split('/').pop()!.replace(/_/g, ' ');
      return `${city} time, ${d === 0 ? 'same as Lahore' : `${plural(Math.abs(d), 'hour')} ${d > 0 ? 'behind' : 'ahead of'} Lahore`}.`;
    },
    terminal,
    time: () => `${duration((performance.now() - t0) / 1000)} on this page, ${duration(fileTime())} of it on the subject's file.`,
    distance: () => {
      const m = (scrolled / 96) * 0.0254;
      return `${m < 1 ? `${Math.round(m * 100)} cm` : `${m.toFixed(1)} m`} of file scrolled so far.`;
    },
    route: () => {
      const skipped = before.length - route.length;
      const path = route.length ? `${route.join(' › ')}.` : 'Straight here.';
      const how = jumps ? ` Jumped ${jumps === 1 ? 'once' : `${jumps} times`}.` : skipped ? '' : ' Every section, in order.';
      return `${path}${skipped ? ` ${skipped} skipped.` : ''}${how}`;
    },
    assessment: () => (sound.on ? 'Listening with sound on. ' : '') + 'Cleared to make contact.',
  };
  const keys = Object.keys(values);
  const text: Record<string, string> = {};
  const shown: Record<string, number> = {};

  let stamped = false;

  if (reduced) {
    ink(1);
    // All at once, and the counters keep counting.
    const fill = () => keys.forEach((k) => (cell(k).textContent = values[k]()));
    fill();
    stampEl.classList.add('is-down');
    window.setInterval(fill, 1000);
    return;
  }

  // ---- Typed out with scroll through the track; the live lines refresh as they show.
  let top = 0;
  let span = 1;
  const measure = () => {
    top = section.getBoundingClientRect().top + scrollY;
    span = Math.max(1, section.offsetHeight - innerHeight);
  };
  measure();
  addEventListener('resize', measure);
  ScrollTrigger.addEventListener('refresh', measure);
  for (const k of keys) {
    cell(k).textContent = '';
    shown[k] = 0;
  }

  let lastTick = 0;
  gsap.ticker.add(() => {
    const p = clamp01((scrollY + innerHeight * 0.2 - top) / span);
    ink(clamp01((p - 0.02) / 0.7));
    const now = performance.now();
    // Refresh the values at most twice a second (the counters tick).
    const fresh = now - lastTick > 500;
    if (fresh) lastTick = now;
    keys.forEach((k, i) => {
      const a = 0.06 + i * 0.1;
      const t = clamp01((p - a) / 0.12);
      if (fresh || !text[k]) text[k] = values[k]();
      const n = Math.round(text[k].length * t);
      const el = cell(k);
      if (n !== shown[k] || (fresh && n === text[k].length)) {
        if (n > shown[k] && n < text[k].length) sound.play('type');
        shown[k] = n;
        el.textContent = text[k].slice(0, n);
      }
      el.classList.toggle('is-typing', n > 0 && n < text[k].length);
    });
    // CLEARED slams down once the sheet is typed (and lifts if you scroll back up).
    if (!stamped && p > 0.86) {
      stamped = true;
      gsap.fromTo(stampEl, { scale: 1.7, rotate: -8, opacity: 0 }, { scale: 1, rotate: -8, opacity: 0.9, duration: 0.18, ease: 'back.out(2.2)', onComplete: () => sound.play('stamp') });
    } else if (stamped && p < 0.7) {
      stamped = false;
      gsap.to(stampEl, { opacity: 0, duration: 0.2 });
    }
  });
}
