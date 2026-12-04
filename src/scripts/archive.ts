// The archive (/ops/): a steel desk whose drawers hold every operation on
// file. The markup is the cabinet: each drawer a <details> (locked ones a
// button that only says so). This script slides drawers open over the cabinet,
// floats a label beside the drawer or file under the pointer (or focus), and
// plays the drawer sounds. On devices that pass the stage probe the 3D desk
// (stage/desk.ts) takes over the picture; the cabinet stays underneath as the
// keyboard and screen-reader path, and the desk follows what it does.
import { gsap } from 'gsap';
import { prefetch } from 'astro:prefetch';
import { reduced, finePointer } from './motion/env';
import { scrambleTo } from './motion/decrypt';
import { hudReadout } from './motion/hud';
import { goTo, holdCut } from './motion/cut';
import { sound } from './sound/engine';
import { chooseMode, presetTier, probeStage, reportProbe, rememberPass } from './dive';
import { getStage, dropStage } from './stage/index';
import type { DeskDrawer, DeskPart, DeskTarget } from './stage/desk';

type Desk = Awaited<ReturnType<typeof import('./stage/desk').createDesk>>;
type Place = { x: number; y: number; side: 'left' | 'right' | 'up' };

const plural = (n: number, word: string) => `${String(n).padStart(2, '0')} ${word}${n === 1 ? '' : 's'}`;

export function initArchive() {
  const root = document.querySelector<HTMLElement>('[data-archive]');
  if (!root) return;
  const host = root.querySelector<HTMLElement>('[data-desk-host]')!;
  const cab = root.querySelector<HTMLElement>('[data-cab]')!;
  const drawers = [...root.querySelectorAll<HTMLElement>('[data-drawer]')];
  const data: DeskDrawer[] = JSON.parse(root.dataset.desk ?? '[]');
  const closeBtn = root.querySelector<HTMLButtonElement>('[data-close]')!;
  const hint = root.querySelector<HTMLElement>('[data-hint]');
  const tag = root.querySelector<HTMLElement>('[data-tag]')!;
  const tagBox = tag.querySelector<HTMLElement>('[data-tag-box]')!;
  const tagWire = tag.querySelector<HTMLElement>('[data-tag-wire]')!;
  const tagKicker = tag.querySelector<HTMLElement>('[data-tag-kicker]')!;
  const tagName = tag.querySelector<HTMLElement>('[data-tag-name]')!;
  const tagAbout = tag.querySelector<HTMLElement>('[data-tag-about]')!;
  const tagAct = tag.querySelector<HTMLElement>('[data-tag-act]')!;

  const face = (i: number) => drawers[i].querySelector<HTMLElement>('.drawer__face')!;
  const box = (i: number) => drawers[i].querySelector<HTMLDetailsElement>('details');
  const tray = (i: number) => drawers[i].querySelector<HTMLElement>('.drawer__tray');
  const locked = (i: number) => !data[i]?.files.length;
  // Spares (no name) are blank: no label floats over them.
  const blank = (t: DeskTarget | null) => !!t && t.j === undefined && !data[t.i]?.name;
  const touchHint = !finePointer;
  if (hint && touchHint) hint.textContent = 'Tap a drawer to open it';
  const deskHint = touchHint ? 'Tap a drawer · drag to look round' : 'Point at a drawer · click to open · drag to look round';

  let desk: Desk | null = null;
  let open = -1;
  // How the visitor last reached something: the label's last line says what to do next.
  let byKey = false;
  addEventListener('keydown', () => void (byKey = true), true);
  addEventListener('pointerdown', () => void (byKey = false), true);
  addEventListener('pointermove', (e) => void (e.pointerType === 'mouse' && (byKey = false)), true);

  // ---- The floating label.
  let tagFor = '';
  let shown: DeskTarget | null = null;
  function fillTag(t: DeskTarget) {
    const d = data[t.i];
    const key = `${t.i}:${t.j ?? ''}:${byKey}`;
    if (key === tagFor) return;
    tagFor = key;
    const file = t.j !== undefined ? d.files[t.j] : null;
    tag.classList.toggle('is-locked', !file && locked(t.i));
    if (file) {
      tagKicker.textContent = `${file.code} · ${file.date}`;
      tagName.textContent = file.title;
      tagAbout.textContent = file.line;
      tagAct.textContent = byKey ? 'Press Enter to open the file' : touchHint ? 'Tap again to open the file' : 'Click to open the file';
    } else {
      const n = d.files.length;
      tagKicker.textContent = `Drawer ${d.no} · ${n ? plural(n, 'file') : 'Locked'}`;
      tagName.textContent = d.name;
      tagAbout.textContent = d.about;
      tagAct.textContent = n && open !== t.i ? (byKey ? 'Press Enter to open' : touchHint ? '' : 'Click to open') : '';
    }
    if (!reduced) scrambleTo(tagName, tagName.textContent ?? '', { frames: 3, fps: 40 });
  }

  /** Put the label beside `at` (stage pixels), on the side with room, or above it. */
  function placeTag(at: Place) {
    const W = host.clientWidth;
    // Narrow stages: the label docks across the top instead of floating beside.
    const docked = W < 600;
    tag.classList.toggle('is-docked', docked);
    if (docked) {
      tagBox.style.width = `${W - 24}px`;
      tagBox.style.transform = 'translate(12px, 12px)';
      return;
    }
    tagBox.style.width = '';
    const bw = tagBox.offsetWidth;
    const bh = tagBox.offsetHeight;
    const gap = 44;
    let side = at.side;
    if (side === 'left' && at.x - gap - bw < 8) side = at.x + gap + bw < W - 8 ? 'right' : 'up';
    if (side === 'right' && at.x + gap + bw > W - 8) side = at.x - gap - bw > 8 ? 'left' : 'up';
    let bx: number, by: number;
    if (side === 'up') {
      bx = Math.min(Math.max(at.x - bw / 2, 8), W - bw - 8);
      by = at.y - 22 - bh;
      tagWire.style.transform = `translate(${at.x}px, ${at.y}px) rotate(-90deg) scaleX(${22 / 40})`;
    } else {
      bx = side === 'left' ? at.x - gap - bw : at.x + gap;
      by = Math.min(Math.max(at.y - bh / 2, 8), host.clientHeight - bh - 8);
      tagWire.style.transform = `translate(${at.x}px, ${at.y}px) rotate(${side === 'left' ? 180 : 0}deg) scaleX(${gap / 40})`;
    }
    tagBox.style.transform = `translate(${Math.round(bx)}px, ${Math.round(by)}px)`;
  }

  /** Where the label points at a drawer of the cabinet: the middle of its face's top edge. */
  function cabAnchor(i: number): Place {
    const h = host.getBoundingClientRect();
    const r = face(i).getBoundingClientRect();
    return { x: r.left + r.width / 2 - h.left, y: r.top - h.top + 4, side: 'up' };
  }

  function showTag(t: DeskTarget | null) {
    // No label over a spare, and on the 3D desk none over the open drawer itself (its files have theirs).
    if (blank(t) || t?.part || (desk && t && open >= 0 && t.j === undefined)) t = null;
    shown = t;
    if (!t) {
      tag.classList.remove('is-on');
      hudReadout(null);
      return;
    }
    fillTag(t);
    const d = data[t.i];
    const file = t.j !== undefined ? d.files[t.j] : null;
    hudReadout(file ? `${file.code} — ${file.title}` : `Drawer ${d.no} — ${d.name}`);
    const at = desk ? desk.anchor(t) : cabAnchor(t.i);
    if (at) placeTag(at);
    tag.classList.add('is-on');
  }
  // On the 3D desk the label rides with the camera.
  gsap.ticker.add(() => {
    if (!desk || !shown || !tag.classList.contains('is-on')) return;
    const at = desk.anchor(shown);
    if (at) placeTag(at);
  });

  // ---- Hover: the drawer (or file) the pointer or focus is on.
  let hovered: DeskTarget | null = null;
  const same = (a: DeskTarget | null, b: DeskTarget | null) => a?.i === b?.i && a?.j === b?.j && a?.part === b?.part;
  const partLabels: Record<DeskPart, () => string> = {
    lamp: () => (desk?.lampOn ? 'Desk lamp — switch it off' : 'Desk lamp — switch it on'),
    terminal: () => 'Terminal — change channel',
    mug: () => 'Mug — cold coffee',
    stack: () => 'Case files — FILE 0001',
  };
  function setHover(t: DeskTarget | null) {
    // The inside of the open drawer is nothing to point at.
    if (t?.block) t = null;
    if (same(t, hovered)) return;
    hovered = t;
    drawers.forEach((el, k) => el.classList.toggle('is-hover', !!t && t.j === undefined && t.i === k));
    desk?.hover(t);
    if (t?.part) {
      showTag(null);
      hudReadout(partLabels[t.part]());
      if (finePointer) sound.play('tick');
      return;
    }
    if (t && !(desk && open >= 0 && t.j === undefined)) sound.play(t.j !== undefined ? 'paper' : 'tick');
    // In the cabinet an open drawer shows its own files; the label is for the closed ones.
    if (!desk && t && t.i === open) return showTag(null);
    showTag(t);
  }

  // ---- Opening and closing.
  function placeTray(i: number) {
    const t = tray(i);
    if (!t || desk) return;
    const f = face(i).getBoundingClientRect();
    const h = host.getBoundingClientRect();
    const c = cab.getBoundingClientRect();
    // Phones: as wide as the cabinet. Wider screens: at least 360px, centred on the drawer.
    const narrow = innerWidth < 760;
    const w = narrow ? c.width : Math.min(Math.max(f.width, 360), h.width - 32);
    let x = narrow ? c.left - f.left : (f.width - w) / 2;
    if (!narrow) {
      x = Math.max(x, h.left + 16 - f.left);
      x = Math.min(x, h.right - 16 - f.left - w);
    }
    t.style.setProperty('--tray-w', `${w}px`);
    t.style.setProperty('--tray-x', `${x}px`);
    // Up if it would run out of the view below and there is room above (phones scroll instead).
    const below = Math.min(root.getBoundingClientRect().bottom, innerHeight) - f.bottom;
    drawers[i].classList.toggle('is-up', !narrow && t.offsetHeight + 24 > below && f.top - h.top - 60 > t.offsetHeight);
  }

  function openTray(i: number) {
    const d = box(i);
    const t = tray(i);
    if (!d || !t) return;
    d.open = true;
    drawers[i].classList.add('is-open');
    if (desk) return;
    placeTray(i);
    gsap.killTweensOf(t);
    const folders = t.querySelectorAll('.folder');
    if (reduced) {
      gsap.fromTo(t, { opacity: 0 }, { opacity: 1, duration: 0.15 });
      return;
    }
    const up = drawers[i].classList.contains('is-up');
    gsap.fromTo(
      t,
      { opacity: 0, rotationX: up ? 60 : -60, scaleY: 0.5, transformPerspective: 700 },
      { opacity: 1, rotationX: 0, scaleY: 1, duration: 0.42, ease: 'power3.out', clearProps: 'transform' },
    );
    gsap.fromTo(folders, { y: up ? -10 : 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.32, ease: 'power2.out', stagger: 0.05, delay: 0.1, clearProps: 'transform,opacity' });
  }

  function closeTray(i: number) {
    const d = box(i);
    const t = tray(i);
    drawers[i].classList.remove('is-open');
    if (!d || !t) return;
    gsap.killTweensOf(t);
    if (desk || reduced) {
      d.open = false;
      return;
    }
    const up = drawers[i].classList.contains('is-up');
    gsap.to(t, {
      opacity: 0,
      rotationX: up ? 40 : -40,
      scaleY: 0.7,
      transformPerspective: 700,
      duration: 0.2,
      ease: 'power2.in',
      onComplete: () => {
        if (open !== i) d.open = false;
        gsap.set(t, { clearProps: 'all' });
      },
    });
  }

  function setOpen(i: number, quiet = false) {
    if (i === open) return;
    const was = open;
    open = i;
    if (was >= 0) closeTray(was);
    if (i >= 0) openTray(i);
    // Fetch the open drawer's case studies now, so opening one is a cut, not a wait.
    if (i >= 0) for (const f of data[i].files) prefetch(`/ops/${f.slug}/`);
    cab.classList.toggle('has-open', i >= 0);
    root.classList.toggle('has-open', i >= 0);
    closeBtn.hidden = i < 0;
    desk?.open(i);
    if (!quiet) sound.play(i >= 0 ? 'drawer' : 'shut');
    tagFor = '';
    if (hovered && hovered.j === undefined) showTag(desk || hovered.i !== open ? hovered : null);
  }

  function rattle(i: number) {
    sound.play('rattle');
    desk?.rattle(i);
    const el = drawers[i];
    el.classList.remove('is-rattle');
    void el.offsetWidth;
    el.classList.add('is-rattle');
    window.setTimeout(() => el.classList.remove('is-rattle'), 400);
    // Touch has no hover: show the label for a moment so the tap says why.
    if (touchHint || !hovered) {
      showTag({ i });
      window.setTimeout(() => {
        if (!hovered || hovered.i !== i) showTag(hovered);
      }, 1800);
    }
  }

  // ---- The cabinet's controls (also the keyboard path for the 3D desk).
  drawers.forEach((el, i) => {
    const f = face(i);
    f.addEventListener('click', (e) => {
      e.preventDefault();
      if (locked(i)) return rattle(i);
      setOpen(open === i ? -1 : i);
    });
    if (finePointer) {
      f.addEventListener('pointerenter', () => setHover({ i }));
      f.addEventListener('pointerleave', () => hovered?.i === i && hovered.j === undefined && setHover(null));
    }
    f.addEventListener('focus', () => setHover({ i }));
    f.addEventListener('blur', () => hovered?.i === i && setHover(null));
    // The files inside: the 3D desk lifts the one that has focus.
    el.querySelectorAll<HTMLAnchorElement>('.folder__link').forEach((a, j) => {
      a.addEventListener('focus', () => desk && setHover({ i, j }));
      a.addEventListener('blur', () => desk && same(hovered, { i, j }) && setHover(null));
      if (finePointer) a.addEventListener('pointerenter', () => !desk && sound.play('paper'));
    });
  });
  // Without JS the <details> open by themselves; with it, only setOpen does.
  for (const d of root.querySelectorAll('details')) d.addEventListener('toggle', () => {
    const i = drawers.findIndex((el) => el.contains(d));
    if (d.open && open !== i) setOpen(i, true);
  });

  closeBtn.addEventListener('click', () => {
    const i = open;
    setOpen(-1);
    if (i >= 0) face(i).focus({ preventScroll: true });
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || open < 0) return;
    const i = open;
    const inside = drawers[i].contains(document.activeElement);
    setOpen(-1);
    if (inside) face(i).focus({ preventScroll: true });
  });
  // A click on the floor or wall closes the open drawer.
  host.addEventListener('click', (e) => {
    if (desk || open < 0) return;
    const t = e.target as Element;
    if (!t.closest('.drawer, .archive__close')) setOpen(-1);
  });
  addEventListener('resize', () => {
    if (open >= 0) placeTray(open);
    if (shown) showTag(shown);
  });

  // ---- Arriving from a case study (/ops/#file-<slug>): open its drawer and lift the file.
  const fromHash = location.hash.startsWith('#file-') ? decodeURIComponent(location.hash.slice(6)) : '';
  let arrival: DeskTarget | null = null;
  if (fromHash) {
    const i = data.findIndex((d) => d.files.some((f) => f.slug === fromHash));
    if (i >= 0) {
      const j = data[i].files.findIndex((f) => f.slug === fromHash);
      arrival = { i, j };
      history.replaceState(null, '', location.pathname + location.search);
      requestAnimationFrame(() => {
        scrollTo(0, 0);
        setOpen(i, true);
        drawers[i].querySelector<HTMLElement>(`[data-file="${fromHash}"]`)?.classList.add('is-picked');
      });
    }
  }

  // ---- The 3D desk, for devices that run the stage. Where it is expected,
  // the head script on this page (html.desk-wait) hides the cabinet behind a
  // short loader from the first paint, so the visitor never sees the cabinet
  // swapped for the desk: the desk fades in as soon as it is built, and the
  // frame-rate probe runs while it is already on screen. If the desk cannot
  // run, the cabinet fades in instead.
  const html = document.documentElement;
  // An arriving cut waits for the desk (or the cabinet) to be up.
  let ready!: () => void;
  holdCut(new Promise<void>((r) => (ready = r)));
  const settle = () => {
    html.classList.remove('desk-wait');
    ready();
  };
  // No throwaway WebGL test here: making the stage itself fails just as safely.
  const mode = chooseMode({ testGl: false });
  if (mode === 'poster') settle();
  else
    void (async () => {
      try {
        const [stage, { createDesk }] = await Promise.all([getStage(), import('./stage/desk')]);
        if (!stage || stage.isLost) return settle();
        presetTier(stage, mode);
        await document.fonts?.load('40px "Departure Mono"').catch(() => {});
        const made = await createDesk(stage, { host, drawers: data });
        await made.warm();
        if (stage.isLost) return settle();
        desk = made;
        if (import.meta.env.DEV) (window as unknown as { __desk: unknown }).__desk = { find: (i: number, j?: number, part?: DeskPart) => made.centre({ i, j, part }), lamp: () => made.lampOn, debug: made.debug }; // test hook, dev only
        stage.onLost(() => {
          desk = null;
          root.classList.remove('is-3d');
          showTag(null);
          settle();
        });
        // The desk takes over the picture, carrying the cabinet's state across.
        desk.open(open, true);
        if (arrival && open === arrival.i) setHover(arrival);
        desk.reveal();
        root.classList.add('is-3d');
        if (hint) hint.textContent = deskHint;
        settle();
        if (mode === 'probe') {
          const r = await probeStage(stage, () => !stage.isLost);
          reportProbe(r);
          if (r.weak) return dropStage();
          rememberPass(r.tier);
        }
      } catch (err) {
        console.warn('The archive desk could not start; showing the cabinet.', err);
        settle();
      }
    })();

  // ---- Pointer on the 3D desk: hover names a drawer, file or part; a click
  // opens a drawer, tugs a locked one, opens a file or works a part. With a
  // drawer open only that drawer can be reached: a click anywhere else shuts it.
  // A sideways drag looks round the desk and springs back.
  let picked: DeskTarget | null = null;
  let pointer: { x: number; y: number } | null = null;
  let press: { x: number; id: number } | null = null;
  let dragged = false;
  const at = (e: PointerEvent | MouseEvent) => {
    const r = host.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)] as const;
  };
  const hoverAt = (x: number, y: number) => {
    if (!desk) return;
    const t = desk.pick(x, y);
    setHover(t?.block ? null : t);
    host.style.cursor = t && !t.block ? 'pointer' : open < 0 ? 'grab' : '';
  };
  host.addEventListener('pointerdown', (e) => {
    if (!desk || !e.isPrimary || open >= 0) return;
    press = { x: e.clientX, id: e.pointerId };
    dragged = false;
  });
  host.addEventListener('pointermove', (e) => {
    if (!desk) return;
    const [x, y] = at(e);
    if (press && e.pointerId === press.id) {
      const dx = e.clientX - press.x;
      if (!dragged && Math.abs(dx) > 8) {
        dragged = true;
        host.setPointerCapture?.(e.pointerId);
        setHover(null);
        hudReadout('Looking round');
      }
      if (dragged) {
        desk.drag((-dx / host.clientWidth) * 1.6);
        host.style.cursor = 'grabbing';
        return;
      }
    }
    if (e.pointerType !== 'mouse') return;
    pointer = { x, y };
    desk.lean(x, y);
    hoverAt(x, y);
  });
  const release = () => {
    if (!press) return;
    press = null;
    if (dragged) {
      desk?.drag(null);
      hudReadout(null);
      // The click that ends a drag does nothing.
      window.setTimeout(() => (dragged = false), 0);
    }
  };
  host.addEventListener('pointerup', release);
  host.addEventListener('pointercancel', release);
  host.addEventListener('pointerleave', (e) => {
    if (!desk || e.pointerType !== 'mouse' || press) return;
    pointer = null;
    desk.lean(0, 0);
    setHover(null);
    host.style.cursor = '';
  });
  // The camera moves under a still pointer (a drawer opening, the lean): keep
  // what it points at current, a few times a second.
  let tick = 0;
  gsap.ticker.add(() => {
    if (!desk || !pointer || press || ++tick % 4) return;
    hoverAt(pointer.x, pointer.y);
  });

  host.addEventListener('click', (e) => {
    if (!desk || dragged) return;
    // The cabinet's own controls (keyboard clicks bubble up here with no pointer position).
    if ((e.target as Element).closest('.cab, .archive__close')) return;
    const [x, y] = at(e);
    const t = desk.pick(x, y);
    const touch = !finePointer || (e as PointerEvent).pointerType === 'touch';
    if (t?.block) return;
    if (!t) {
      picked = null;
      if (open >= 0) setOpen(-1);
      else setHover(null);
      return;
    }
    if (t.part) {
      const on = desk.press(t.part);
      if (t.part === 'lamp') sound.play(on ? 'lamp' : 'tick');
      else if (t.part === 'terminal') sound.play('static');
      else if (t.part === 'stack') sound.play('paper');
      else sound.play('tick');
      hudReadout(partLabels[t.part]());
      if (touch) window.setTimeout(() => hudReadout(null), 1400);
      return;
    }
    if (t.j !== undefined) {
      const file = data[t.i].files[t.j];
      // Touch: the first tap lifts the file and shows its label, the second opens it.
      if (touch && !same(picked, t)) {
        picked = t;
        setHover(t);
        return;
      }
      sound.play('tick');
      goTo(`/ops/${file.slug}/`);
      return;
    }
    picked = null;
    // The open drawer's own face shuts it.
    if (open >= 0) return setOpen(-1);
    if (locked(t.i)) {
      setHover(t);
      return rattle(t.i);
    }
    setOpen(t.i);
    if (touch) setHover(null);
  });
}
