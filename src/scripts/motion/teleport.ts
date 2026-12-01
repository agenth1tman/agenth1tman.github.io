// Teleport: links to a place on the home page (the nav, RE-ENGAGE, the mark,
// the index) cut there like a CRT changing channel instead of scrolling. The
// picture collapses to a red line while the destination's label decodes, the
// page jumps, and the picture opens back out. The address bar is left alone
// (no #hash). Reduced motion jumps straight there. Arriving from another page
// with a #hash, the hash is tidied out of the address after the jump.
import { gsap } from 'gsap';
import { reduced } from './env';
import { scrambleTo } from './decrypt';
import { sound } from '../sound/engine';
import { sections } from '../../data/site';

const pad = (n: number) => String(n).padStart(2, '0');

function labelFor(target: HTMLElement) {
  const section = target.closest<HTMLElement>('section[id], [data-hud-section]');
  const id = section?.dataset.hudSection ?? section?.id ?? target.id;
  const i = sections.findIndex((s) => s.id === id);
  if (i >= 0) return `${pad(i + 1)} / ${pad(sections.length)} — ${sections[i].label}`;
  return (target.querySelector('h2, h3')?.textContent ?? target.id).trim();
}

/**
 * Put `target` at the top of the view at once, and give it focus for keyboard
 * and screen readers. A whole section lands flush with the top, not below the
 * page's padding for the bar: sections pad their own tops, and the padding
 * would leave a strip of the section before showing above it. Anything else
 * (a file in Operations) keeps the usual offset.
 */
function land(target: HTMLElement) {
  dispatchEvent(new Event('header:show'));
  if (target.matches('section')) scrollTo({ top: target.getBoundingClientRect().top + scrollY, behavior: 'instant' as ScrollBehavior });
  else target.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'start' });
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}

export function initTeleport() {
  const home = location.pathname === '/' || location.pathname === '/index.html';
  if (!home) return;

  // Arrived with a #hash (from another page): the browser has jumped; tidy the address.
  if (location.hash) {
    const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (t) requestAnimationFrame(() => land(t));
    history.replaceState(null, '', location.pathname + location.search);
  }

  // The cut: two shutters and a line, built once.
  const fx = document.createElement('div');
  fx.className = 'warp';
  fx.setAttribute('aria-hidden', 'true');
  fx.innerHTML = '<span class="warp__top"></span><span class="warp__bottom"></span><span class="warp__line"></span><span class="warp__label hud"></span>';
  document.body.append(fx);
  const [top, bottom, line, label] = [...fx.children] as HTMLElement[];
  let busy = false;

  function go(target: HTMLElement) {
    if (reduced) return land(target);
    if (busy) return;
    busy = true;
    sound.play('static');
    const text = labelFor(target);
    label.textContent = '';
    fx.classList.add('is-on');
    gsap
      .timeline({
        onComplete: () => {
          fx.classList.remove('is-on');
          busy = false;
        },
      })
      .set([top, bottom], { scaleY: 0 })
      .set(line, { scaleX: 0, opacity: 1 })
      .set(label, { opacity: 1 })
      // Collapse: the shutters close to a bright line.
      .to([top, bottom], { scaleY: 1, duration: 0.26, ease: 'power3.in' })
      .to(line, { scaleX: 1, duration: 0.22, ease: 'power2.out' }, '-=0.12')
      .add(() => void scrambleTo(label, text, { frames: 3 }), '<')
      .add(() => land(target), '+=0.18')
      // Open: the line flares and the picture opens out of it.
      .to(line, { scaleY: 3, opacity: 0, duration: 0.3, ease: 'power2.out' }, '+=0.1')
      .to(label, { opacity: 0, duration: 0.2 }, '<')
      .to([top, bottom], { scaleY: 0, duration: 0.42, ease: 'expo.out' }, '<0.04')
      .set(line, { scaleY: 1 });
  }

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname) return;
    // The mark (href "/") and RE-ENGAGE go to the top; anything else to its #id.
    const id = url.hash ? decodeURIComponent(url.hash.slice(1)) : 'top';
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    go(target);
  });
}
