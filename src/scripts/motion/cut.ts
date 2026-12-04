// The cut between pages. Leaving for another page of the site, the picture
// collapses to the red line (the first half of the teleport) while the
// destination's label decodes; the next page paints already closed on the same
// line (BaseLayout's head script) and opens out. Each page is still an ordinary
// page load, so the header, HUD, reticle, menu and sound all start fresh, and
// the address is a plain URL. Reduced motion and no JS: ordinary navigation.
import { gsap } from 'gsap';
import { reduced } from './env';
import { scrambleTo } from './decrypt';
import { warp } from './teleport';
import { sound } from '../sound/engine';
import { holdStage, stageInfo } from '../stage/index';
import { sections } from '../../data/site';

const pad = (n: number) => String(n).padStart(2, '0');
const path = (p: string) => p.replace(/\/index\.html$|\/$/, '') || '/';

/** What the cut reads while it travels: the destination's section or page. */
function labelFor(url: URL, a?: HTMLAnchorElement | null) {
  // Links can name their destination (a case study's op code); the monitor's
  // case file borrows its file's link.
  a ??= url.hash ? null : document.querySelector<HTMLAnchorElement>(`a[data-cut][href="${url.pathname}"]`);
  if (a?.dataset.cut) return a.dataset.cut;
  if (path(url.pathname) === '/') {
    let id = decodeURIComponent(url.hash.slice(1)) || 'top';
    if (id.startsWith('op-')) id = 'operations';
    const i = sections.findIndex((s) => s.id === id);
    return i >= 0 ? `${pad(i + 1)} / ${pad(sections.length)} — ${sections[i].label}` : 'Return to base';
  }
  if (path(url.pathname) === '/cv') return 'CV — print copy';
  if (path(url.pathname) === '/ops') return 'Archive — every file';
  return 'Changing channel';
}

/** A link this cut should carry: another page of this site, opened here. */
function pageLink(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return null;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || path(url.pathname) === path(location.pathname)) return null;
  // Pages only: files (the CV's PDF) open the usual way.
  if (/\.(?!html$)[a-z0-9]+$/i.test(url.pathname)) return null;
  return { a, url };
}

let leaving = false;

// Work a page wants finished before an arriving cut opens on it (a 3D set
// building): opening during it, the shutters stalled half open.
const holds: Promise<unknown>[] = [];
export function holdCut(work: Promise<unknown>) {
  holds.push(work);
}
let cutTo: (href: string, text?: string) => void = (href) => void (location.href = href);

/** Go to another page of the site through the cut (the Operations monitor's case file uses this). */
export function goTo(href: string) {
  cutTo(href);
}

export function initCut() {
  const fx = warp();
  if (!fx) return;
  const root = document.documentElement;
  const { el, top, bottom, line, label } = fx;

  // Arriving: open the picture the head script painted closed.
  if (root.classList.contains('is-cut')) {
    (window as unknown as { __fileCut: boolean }).__fileCut = true;
    el.classList.add('is-on');
    gsap.set([top, bottom], { scaleY: 1 });
    gsap.set(line, { scaleX: 1, scaleY: 1, opacity: 1 });
    gsap.set(label, { opacity: 1 });
    label.textContent = root.dataset.cut ?? '';
    root.classList.remove('is-cut');
    delete root.dataset.cut;
    const open = gsap
      .timeline({ paused: true, onComplete: () => el.classList.remove('is-on') })
      .to(line, { scaleY: 3, opacity: 0, duration: 0.3, ease: 'power2.out' })
      .to(label, { opacity: 0, duration: 0.2 }, '<')
      // power3, not expo: expo did most of its travel in the first two frames, which read as a jump.
      .to([top, bottom], { scaleY: 0, duration: 0.5, ease: 'power3.out' }, '<0.04')
      .set(line, { scaleY: 1 });
    // A newly arrived page is busy for a while: its script starts, its
    // pictures decode, a 3D set builds. Stay closed on the line (a scan runs
    // along it, on the compositor, so it keeps moving) until the page has
    // loaded, its holds are done (holdCut) and it has drawn six quick frames
    // in a row (8s at most), then open one
    // step per drawn frame rather than by the clock, so a late frame slows the
    // opening a touch instead of making it jump. 30 steps: half a second at 60fps.
    root.classList.add('cut-wait');
    // The page's own start has run by the first frame, so every hold is in by then.
    let ready = false;
    requestAnimationFrame(() => void Promise.allSettled(holds).then(() => (ready = true)));
    const t0 = performance.now();
    let last = 0;
    let quick = 0;
    let step = -1;
    const STEPS = 30;
    const run = (now: number) => {
      if (step < 0) {
        quick = last && now - last < 25 && ready && document.readyState === 'complete' ? quick + 1 : 0;
        last = now;
        if (quick >= 6 || now - t0 > 8000) {
          step = 0;
          root.classList.remove('cut-wait');
        }
      } else open.progress(Math.min(1, ++step / STEPS));
      if (step < STEPS) requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }

  if (reduced) return;

  // Back to a page kept in the back/forward cache: it was left closed. Open it.
  const reset = () => {
    leaving = false;
    sound.restore();
    holdStage(false);
    gsap.killTweensOf([top, bottom, line, label]);
    gsap.set([top, bottom], { scaleY: 0 });
    gsap.set(line, { scaleX: 0, scaleY: 1, opacity: 1 });
    el.classList.remove('is-on');
  };
  addEventListener('pageshow', (e) => {
    if (e.persisted) reset();
  });

  cutTo = (href, text) => {
    if (leaving) return;
    leaving = true;
    const url = new URL(href, location.href);
    text ??= labelFor(url);
    // The static goes out with the picture: everything fades under the
    // collapse, so nothing is cut off mid-sound when the page goes.
    sound.play('static');
    sound.fadeOut(0.3);
    // Over a 3D set the shutters skipped frames (the browser composites the big
    // canvas under them slowly), so there the picture cuts straight to black and
    // the line draws on it. Either way the set stops drawing: a busy GPU would
    // hold up both the cut and the page's unloading.
    const hard = !!stageInfo();
    holdStage(true);
    label.textContent = '';
    el.classList.add('is-on');
    const go = () => {
      try {
        sessionStorage.setItem('file.cut', JSON.stringify({ t: Date.now(), label: text }));
      } catch {}
      location.href = url.href;
      // A navigation that is stopped (Escape) or never arrives leaves this
      // page closed: open it again after a while.
      setTimeout(() => {
        if (document.visibilityState === 'visible' && leaving) reset();
      }, 6000);
    };
    // The next page is asked for once the cut has finished drawing here (asked
    // for sooner, the browser stopped drawing this page mid-cut, which read as
    // a glitch), or after 0.9s if this page's frames are too slow to get there.
    // It paints closed on the same line.
    let asked = false;
    const ask = () => {
      if (asked) return;
      asked = true;
      go();
    };
    setTimeout(ask, 900);
    gsap
      .timeline({ onComplete: () => requestAnimationFrame(() => requestAnimationFrame(ask)) })
      .set([top, bottom], { scaleY: hard ? 1 : 0 })
      .set(line, { scaleX: 0, opacity: 1 })
      .set(label, { opacity: 1 })
      .to([top, bottom], { scaleY: 1, duration: hard ? 0 : 0.22, ease: 'power3.in' })
      .to(line, { scaleX: 1, duration: 0.2, ease: 'power2.out' }, hard ? 0 : '-=0.1')
      .add(() => void scrambleTo(label, text, { frames: 3 }), '<')
      .to({}, { duration: 0.12 });
  };

  document.addEventListener('click', (e) => {
    const link = pageLink(e);
    if (!link) return;
    e.preventDefault();
    cutTo(link.url.href, labelFor(link.url, link.a));
  });
}
