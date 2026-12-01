// The site's own right-click menu, in place of the browser's: copy what is
// selected, open or copy a link, switch the sound, go back to the top. There
// is deliberately nothing for saving or downloading (no "save image", no
// "open image in new tab"); images also refuse to be dragged out, and iOS's
// long-press menu on them is off (global.css). Text fields keep the browser's
// own menu, for paste. Keyboard: the menu key or Shift+F10 opens it at the
// focused element; arrows move, Enter picks, Escape closes.
import { gsap } from 'gsap';
import { reduced } from './env';
import { sound } from '../sound/engine';

interface Item {
  label: string;
  hint?: string;
  run: () => void;
}

const copy = (text: string) => void navigator.clipboard?.writeText(text).catch(() => {});

export function initMenu() {
  const menu = document.createElement('div');
  menu.className = 'ctxmenu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'Page menu');
  menu.hidden = true;
  document.body.append(menu);
  let back: HTMLElement | null = null;

  const close = () => {
    if (menu.hidden) return;
    menu.hidden = true;
    menu.replaceChildren();
    back?.focus?.({ preventScroll: true });
    back = null;
  };

  const items = (target: Element | null): (Item | null)[] => {
    const list: (Item | null)[] = [];
    const picked = getSelection()?.toString().trim() ?? '';
    if (picked) list.push({ label: 'Copy', hint: picked.length > 24 ? `${picked.slice(0, 22)}…` : picked, run: () => copy(picked) });
    const a = target?.closest<HTMLAnchorElement>('a[href]');
    if (a && !a.hasAttribute('download')) {
      const url = new URL(a.href, location.href);
      if (url.protocol === 'mailto:') list.push({ label: 'Copy email address', hint: url.pathname, run: () => copy(url.pathname) });
      else {
        list.push({ label: 'Open in new tab', run: () => void window.open(url.href, '_blank', 'noopener') });
        list.push({ label: 'Copy link', run: () => copy(url.href) });
      }
    }
    if (list.length) list.push(null);
    list.push({ label: 'Copy link to this page', run: () => copy(location.origin + location.pathname) });
    list.push({
      label: sound.on ? 'Sound off' : 'Sound on',
      run: () => document.querySelector<HTMLButtonElement>('[data-sound-toggle]')?.click() ?? sound.set(!sound.on),
    });
    list.push({
      label: 'Back to the top',
      run: () => {
        const mark = document.querySelector<HTMLAnchorElement>('.site-header a[href="/"]');
        if (mark && location.pathname === '/') mark.click();
        else scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      },
    });
    return list;
  };

  const open = (x: number, y: number, target: Element | null) => {
    back = document.activeElement as HTMLElement | null;
    menu.replaceChildren();
    for (const item of items(target)) {
      if (!item) {
        const hr = document.createElement('span');
        hr.className = 'ctxmenu__rule';
        hr.setAttribute('role', 'separator');
        menu.append(hr);
        continue;
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ctxmenu__item';
      b.setAttribute('role', 'menuitem');
      b.tabIndex = -1;
      const label = document.createElement('span');
      label.textContent = item.label;
      b.append(label);
      if (item.hint) {
        const hint = document.createElement('span');
        hint.className = 'ctxmenu__hint';
        hint.textContent = item.hint;
        b.append(hint);
      }
      b.addEventListener('click', () => {
        sound.play('blip');
        close();
        item.run();
      });
      b.addEventListener('pointerenter', () => {
        b.focus({ preventScroll: true });
        sound.play('tick');
      });
      menu.append(b);
    }
    menu.hidden = false;
    // Keep it on screen.
    const w = menu.offsetWidth;
    const h = menu.offsetHeight;
    const left = Math.min(x, innerWidth - w - 8);
    const top = y + h > innerHeight - 8 ? Math.max(8, y - h) : y;
    menu.style.left = `${Math.max(8, left)}px`;
    menu.style.top = `${top}px`;
    if (!reduced) gsap.fromTo(menu, { opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.14, ease: 'power2.out', transformOrigin: `${x - left}px ${y - top}px` });
    menu.querySelector<HTMLElement>('.ctxmenu__item')?.focus({ preventScroll: true });
  };

  document.addEventListener('contextmenu', (e) => {
    const t = e.target as Element;
    if (t.closest('input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
    if (menu.contains(t)) return;
    // From the keyboard there is no pointer: open at the focused element.
    if (e.button !== 2 && e.clientX === 0 && e.clientY === 0) {
      const r = (document.activeElement ?? document.body).getBoundingClientRect();
      open(r.left + 8, r.bottom + 4, document.activeElement);
    } else open(e.clientX, e.clientY, t);
  });
  document.addEventListener('pointerdown', (e) => !menu.contains(e.target as Node) && close(), true);
  addEventListener('scroll', close, { passive: true });
  addEventListener('resize', close);
  addEventListener('blur', close);
  menu.addEventListener('keydown', (e) => {
    const all = [...menu.querySelectorAll<HTMLElement>('.ctxmenu__item')];
    const i = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      all[e.key === 'Home' ? 0 : all.length - 1]?.focus();
    }
  });

  // Images can't be dragged out to save them.
  document.addEventListener('dragstart', (e) => {
    if ((e.target as Element).closest?.('img, picture, canvas, video')) e.preventDefault();
  });
}
