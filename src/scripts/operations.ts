// Operations (PRD §5.4): one file at a time. The files scroll past beside a
// monitor that stays in view (on phones it rides at the top); the file being
// read lights up, the index marks it and fills as you read, and the monitor
// changes channel to it. The 3D monitor (stage/ops.ts) loads only if the TV's
// probe passed; otherwise, and for reduced motion, the monitor is a still of
// the file's cover that changes with a flick (or a fade).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reduced, finePointer } from './motion/env';
import { flick, claimFlash } from './motion/flick';
import { prepareDecrypt, scrambleTo } from './motion/decrypt';
import { hudReadout } from './motion/hud';
import { goTo } from './motion/cut';
import { sound } from './sound/engine';
import { stageVerdict, getStage } from './stage/index';
import type { OpsProject } from './stage/ops';

const pad = (n: number) => String(n).padStart(2, '0');
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function initOperations() {
  const deck = document.querySelector<HTMLElement>('[data-ops-deck]');
  if (!deck) return;
  const bay = deck.querySelector<HTMLElement>('[data-ops-bay]')!;
  const box = bay.querySelector<HTMLElement>('.bay')!;
  const host = deck.querySelector<HTMLElement>('[data-ops-host]')!;
  const files = [...deck.querySelectorAll<HTMLElement>('[data-op]')];
  const links = [...deck.querySelectorAll<HTMLAnchorElement>('[data-rail]')];
  const bars = links.map((l) => l.querySelector<HTMLElement>('.rail__bar i')!);
  const posters = [...deck.querySelectorAll<HTMLElement>('[data-poster]')];
  const name = deck.querySelector<HTMLElement>('[data-bay-name]');
  const frameLabel = deck.querySelector<HTMLElement>('[data-bay-frame]');
  const projects: OpsProject[] = JSON.parse(deck.dataset.opsFrames ?? '[]');
  const header = document.querySelector<HTMLElement>('.site-header');
  const narrow = matchMedia('(max-width: 899px)');
  if (!files.length) return;

  // ---- Geometry, measured on resize only: no layout reads while scrolling.
  let tops: number[] = [];
  let end = 0;
  let line = 0;
  function measure() {
    const y = scrollY;
    tops = files.map((f) => f.getBoundingClientRect().top + y);
    const last = files[files.length - 1].getBoundingClientRect();
    end = last.bottom + y;
    const headerH = header?.offsetHeight ?? 0;
    if (narrow.matches) {
      // Phones: the file counts as read once it passes a line a third of the
      // way down the space under the monitor.
      const bayH = bay.offsetHeight;
      deck.style.setProperty('--bay-h', `${bayH}px`);
      line = headerH + bayH + (innerHeight - headerH - bayH) * 0.33;
    } else {
      deck.style.removeProperty('--bay-h');
      line = innerHeight * 0.5;
    }
  }
  measure();
  addEventListener('resize', measure);
  document.fonts?.ready.then(measure);
  ScrollTrigger.addEventListener('refresh', measure);

  // ---- The 3D monitor, if this device runs the stage.
  let three: Awaited<ReturnType<typeof import('./stage/ops').createOps>> | null = null;
  const near = new Promise<void>((resolve) => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        resolve();
      },
      { rootMargin: '150% 0px' },
    );
    io.observe(deck);
  });
  // Build it early, in the first idle moment after the verdict (on a first
  // visit, while the title card is still up): compiling its shaders stalls the
  // GPU for a moment, and that should not land in the middle of a scroll.
  const early = stageVerdict.then(
    () =>
      new Promise<void>((resolve) => {
        const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
        if (ric) ric(() => resolve(), { timeout: 2500 });
        else window.setTimeout(resolve, 800);
      }),
  );
  void Promise.all([stageVerdict, Promise.race([near, early])]).then(async ([ok]) => {
    if (!ok) return;
    try {
      const [stage, { createOps }] = await Promise.all([getStage(), import('./stage/ops')]);
      if (!stage || stage.isLost) return;
      const ops = await createOps(stage, { host, projects, claimFlash, onFlick: () => sound.play('static') });
      await ops.warm();
      if (stage.isLost) return;
      three = ops;
      three.set(current, progress);
      frame = -1;
      box.classList.add('is-3d');
      stage.onLost(() => {
        three = null;
        box.classList.remove('is-3d');
      });
    } catch (err) {
      console.warn('The Operations monitor could not start; showing the stills.', err);
    }
  });

  // ---- The file being read.
  let current = -1;
  let progress = 0;
  let frame = -1;
  // Each op code decrypts as its file scrolls in.
  if (!reduced) {
    for (const code of deck.querySelectorAll<HTMLElement>('.op__code')) {
      const d = prepareDecrypt(code, { frames: 5, maxFrames: 18, onGlyph: () => sound.play('type') });
      ScrollTrigger.create({ trigger: code, start: 'top 92%', once: true, onEnter: () => void d.play() });
    }
  }

  function setCurrent(i: number) {
    const was = current;
    current = i;
    files.forEach((f, k) => f.classList.toggle('is-current', k === i));
    links.forEach((l, k) => {
      if (k === i) l.setAttribute('aria-current', 'true');
      else l.removeAttribute('aria-current');
      if (k !== i) bars[k].style.transform = `scaleX(${k < i ? 1 : 0})`;
    });
    const p = projects[i];
    if (name && p) {
      const text = `Exhibit ${pad(i + 1)} — ${p.title}`;
      if (reduced || was < 0) name.textContent = text;
      else scrambleTo(name, text);
    }
    // The still: this file's cover, the next one's loading behind it.
    posters.forEach((el) => {
      const k = Number(el.dataset.poster);
      el.classList.toggle('is-current', k === i);
      el.classList.toggle('is-next', k === i + 1);
    });
    if (!three && was >= 0) flick(host, { onFlick: () => sound.play('static') });
  }

  function setFrame(f: number) {
    frame = f;
    const p = projects[current];
    const n = p?.frames.length ?? 0;
    if (!frameLabel) return;
    if (three && n) frameLabel.textContent = `Frame ${pad(f + 1)} / ${pad(n)}`;
    else frameLabel.textContent = p?.frames[0]?.kind === 'screen' ? 'Capture' : p?.frames[0] ? 'Figure' : '';
  }

  let lastBar = -1;
  gsap.ticker.add(() => {
    const y = scrollY + line;
    let i = 0;
    while (i + 1 < tops.length && y >= tops[i + 1]) i++;
    const start = tops[i] ?? 0;
    const stop = i + 1 < tops.length ? tops[i + 1] : end;
    const p = clamp01((y - start) / Math.max(1, stop - start));
    if (i !== current) {
      setCurrent(i);
      lastBar = -1;
    }
    progress = p;
    // Frames follow the 3D monitor's own pacing; the stills show the cover only.
    const n = projects[i]?.frames.length ?? 0;
    const f = three && n ? three.frame : 0;
    if (f !== frame) setFrame(f);
    const bar = Math.round(p * 200) / 200;
    if (bar !== lastBar) {
      bars[i].style.transform = `scaleX(${bar})`;
      lastBar = bar;
    }
    three?.set(i, p);
  });

  // ---- Playing with the monitor: lean toward the pointer, hover names each
  // part in the HUD, a click works it (the keys and the screen change frames,
  // the case file opens the file's page). The index stays the keyboard path.
  const labels: Record<string, (i: number) => string> = {
    prev: () => 'Key — previous frame',
    next: () => 'Key — next frame',
    hold: () => 'Key — vertical hold',
    static: () => 'Key — static',
    screen: () => 'Screen — next frame',
    file: (i) => `Case file — open ${projects[i]?.code ?? ''}`,
    mug: () => 'Mug — cold coffee',
  };
  let over: string | null = null;
  const at = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)] as const;
  };
  const setOver = (name: string | null) => {
    if (name === over) return;
    over = name;
    three?.hover(name);
    hudReadout(name ? labels[name](current) : null);
    host.style.cursor = name ? 'pointer' : '';
    host.dataset.part = name ?? '';
    if (name && finePointer) sound.play('tick');
  };
  host.addEventListener('pointermove', (e) => {
    if (!three || e.pointerType !== 'mouse') return;
    const [x, y] = at(e);
    three.lean(x, y);
    setOver(three.pick(x, y));
  });
  host.addEventListener('pointerleave', () => {
    three?.lean(0, 0);
    setOver(null);
  });
  host.addEventListener('click', (e) => {
    if (!three) return;
    const [x, y] = at(e as PointerEvent);
    const name = three.pick(x, y);
    if (!name) return;
    sound.play('tick');
    if (name === 'file') {
      const slug = projects[current]?.slug;
      if (slug) goTo(`/ops/${slug}/`);
      return;
    }
    three.press(name);
    if (!finePointer) {
      hudReadout(labels[name](current));
      window.setTimeout(() => hudReadout(null), 1400);
    }
  });

  // Phones: the keys as buttons under the screen.
  for (const b of box.querySelectorAll<HTMLButtonElement>('[data-ops-act]')) {
    b.addEventListener('click', () => {
      if (!three) return;
      const name = b.dataset.opsAct ?? '';
      sound.play('tick');
      if (name === 'file') {
        const slug = projects[current]?.slug;
        if (slug) goTo(`/ops/${slug}/`);
        return;
      }
      three.press(name);
    });
  }

  // ---- The index: a HUD readout and a tick on hover, like the nav.
  for (const [k, l] of links.entries()) {
    const p = projects[k];
    if (!p) continue;
    const text = `${p.code} — ${p.title}`;
    l.addEventListener('pointerenter', () => hudReadout(text));
    l.addEventListener('pointerleave', () => hudReadout(null));
    l.addEventListener('focus', () => hudReadout(text));
    l.addEventListener('blur', () => hudReadout(null));
  }
}
