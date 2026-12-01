// The interlude (Interlude.astro): FILE 0002, on the visitor. Each line is
// worked out in the browser (nothing is sent anywhere) and typed out as the
// sheet scrolls past: time moves only while you scroll. The running lines
// (time on file, distance) keep counting once typed. At the end the sheet is
// stamped CLEARED. Reduced motion shows it all at once, stamped.
import { reduced } from './motion/env';
import { sound } from './sound/engine';
import { site } from '../data/site';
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
    interest: () => (fileTime() > 25 ? 'High. You read the file properly.' : fileTime() > 8 ? 'Moderate. You skimmed the file.' : 'Low so far. The good part is next.'),
    assessment: () => (sound.on ? 'Listening with sound on. ' : '') + 'Cleared to proceed to Operations.',
  };
  const keys = Object.keys(values);
  const text: Record<string, string> = {};
  const shown: Record<string, number> = {};

  let stamped = false;

  if (reduced) {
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
