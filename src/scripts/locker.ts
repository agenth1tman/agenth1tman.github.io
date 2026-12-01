// The Loadout's locker room (stage/lockers.ts), when the 3D stage runs: the
// doors open with scroll through the section; hovering names a locker or a
// tag in the HUD; a click pushes in on a locker (again to back out), and the
// padlocked one sends you to the next objective. In the lists below, hovering
// an item lights its tag, and clicking its name brings the room into view and
// pushes in on that tag. Without the stage the lists are the whole Loadout.
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap } from 'gsap';
import { reduced, finePointer } from './motion/env';
import { hudReadout } from './motion/hud';
import { lenis } from './motion/scroll';
import { sound } from './sound/engine';
import { stageVerdict, getStage } from './stage/index';
import type { LockerData, LockerTarget } from './stage/lockers';

export function initLocker() {
  const box = document.querySelector<HTMLElement>('[data-locker]');
  const host = box?.querySelector<HTMLElement>('[data-locker-host]');
  const label = box?.querySelector<HTMLElement>('[data-locker-label]');
  const section = document.getElementById('loadout');
  if (!box || !host || !section || reduced) return;
  const lockers: LockerData[] = JSON.parse(box.dataset.lockers ?? '[]');

  let top = 0;
  let span = 1;
  const measure = () => {
    const r = host.getBoundingClientRect();
    top = r.top + scrollY - innerHeight;
    span = Math.max(1, innerHeight + r.height);
  };
  ScrollTrigger.addEventListener('refresh', measure);
  addEventListener('resize', measure);

  const near = new Promise<void>((resolve) => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        resolve();
      },
      { rootMargin: '150% 0px' },
    );
    io.observe(section);
  });

  void Promise.all([stageVerdict, near]).then(async ([ok]) => {
    if (!ok) return;
    try {
      const [stage, { createLockers }] = await Promise.all([getStage(), import('./stage/lockers')]);
      if (!stage || stage.isLost) return;
      const room = await createLockers(stage, { host, lockers, onSound: (name) => sound.play(name) });
      // Showing the room moves the lists down: if the visitor is already past
      // it, keep what they are reading where it is; then re-measure.
      const past = box.getBoundingClientRect().top < 0;
      box.classList.add('is-3d');
      if (past) scrollBy(0, box.offsetHeight);
      await room.warm();
      if (stage.isLost) return box.classList.remove('is-3d');
      measure();
      ScrollTrigger.refresh();
      section.classList.add('has-lockers');
      wire(room);
      stage.onLost(() => {
        box.classList.remove('is-3d');
        section.classList.remove('has-lockers');
      });
    } catch (err) {
      console.warn('The locker room could not start; the lists stand on their own.', err);
    }
  });

  function wire(room: Awaited<ReturnType<typeof import('./stage/lockers').createLockers>>) {
    gsap.ticker.add(() => room.set((scrollY - top) / span));

    const name = (t: LockerTarget | null) => {
      if (!t) return '';
      if (t.kind === 'tag') return `Tag — ${t.item}`;
      const l = lockers[t.i];
      if (l.locked) return `${l.name} — ${l.items[0]} (locked)`;
      return `Locker ${String(t.i + 1).padStart(2, '0')} — ${l.name}, ${l.items.length} item${l.items.length === 1 ? '' : 's'}`;
    };
    let over = '';
    const say = (text: string) => {
      hudReadout(text || null);
      if (label) label.textContent = text || 'Locker room';
    };
    const at = (e: MouseEvent) => {
      const r = host.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)] as const;
    };
    const show = (t: LockerTarget | null) => {
      const text = name(t);
      if (text === over) return;
      over = text;
      room.hover(t);
      say(text);
      host.style.cursor = t ? 'pointer' : '';
      host.dataset.part = text;
      if (t && finePointer) sound.play('tick');
    };
    host.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const [x, y] = at(e);
      room.lean(x, y);
      show(room.pick(x, y));
    });
    host.addEventListener('pointerleave', () => {
      room.lean(0, 0);
      show(null);
    });
    host.addEventListener('click', (e) => {
      const [x, y] = at(e);
      const t = room.pick(x, y);
      if (!t) {
        if (room.focused >= 0) room.focus(-1);
        return;
      }
      const l = lockers[t.i];
      if (l.locked) {
        room.focus(t.i); // it rattles; then on to the next objective
        window.setTimeout(() => document.querySelector(l.href)?.scrollIntoView({ behavior: 'smooth' }), 450);
        return;
      }
      sound.play('tick');
      room.focus(t.i);
      if (!finePointer) say(name(t));
    });

    // The lists: hover lights an item's tag; clicking its name goes to it in the room.
    for (const item of section.querySelectorAll<HTMLElement>('[data-item]')) {
      const id = item.dataset.item ?? '';
      const on = () => room.highlight(id);
      const off = () => room.highlight(null);
      item.addEventListener('pointerenter', on);
      item.addEventListener('pointerleave', off);
      item.addEventListener('focusin', on);
      item.addEventListener('focusout', off);
      const title = item.querySelector<HTMLElement>('.primary__name, .item__name');
      title?.addEventListener('click', () => {
        sound.play('tick');
        const y = host.getBoundingClientRect().top + scrollY - (innerHeight - host.offsetHeight) / 2;
        if (lenis) lenis.scrollTo(y, { duration: 0.9 });
        else scrollTo({ top: y, behavior: 'smooth' });
        window.setTimeout(() => {
          if (room.show(id)) say(`Tag — ${id}`);
        }, 450);
      });
    }
  }
}
