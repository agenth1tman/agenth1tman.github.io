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
import { holdStage } from '../stage/index';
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
    gsap
      .timeline({ delay: 0.04, onComplete: () => el.classList.remove('is-on') })
      .to(line, { scaleY: 3, opacity: 0, duration: 0.3, ease: 'power2.out' })
      .to(label, { opacity: 0, duration: 0.2 }, '<')
      .to([top, bottom], { scaleY: 0, duration: 0.42, ease: 'expo.out' }, '<0.04')
      .set(line, { scaleY: 1 });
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
    // The 3D set stops drawing: the shutters are about to cover it, and a busy
    // GPU would hold up both the cut and the page's unloading.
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
    // The next page is asked for the moment the shutters meet (on a timer, not
    // the animation, so slow frames can't hold it up); the line and label
    // finish drawing while it loads, and it paints closed on the same line.
    setTimeout(go, 220);
    gsap
      .timeline()
      .set([top, bottom], { scaleY: 0 })
      .set(line, { scaleX: 0, opacity: 1 })
      .set(label, { opacity: 1 })
      .to([top, bottom], { scaleY: 1, duration: 0.22, ease: 'power3.in' })
      .to(line, { scaleX: 1, duration: 0.2, ease: 'power2.out' }, '-=0.1')
      .add(() => void scrambleTo(label, text, { frames: 3 }), '<');
  };

  document.addEventListener('click', (e) => {
    const link = pageLink(e);
    if (!link) return;
    e.preventDefault();
    cutTo(link.url.href, labelFor(link.url, link.a));
  });
}
