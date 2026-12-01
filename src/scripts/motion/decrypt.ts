// Text decrypt: each glyph scrambles for a few frames, then settles, left to
// right. While split, the glyph spans are aria-hidden and a plain copy of the
// final text is read instead (split letters would be read with gaps); the
// scramble glyphs are CSS generated content with empty alt text. The original
// markup is put back once the text settles.
import { gsap } from 'gsap';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&/<>*+=';
const randomGlyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

export interface Decrypt {
  /** Play the decrypt. Resolves when the text has settled. */
  play(): Promise<void>;
  /** Skip to the final text. */
  finish(): void;
}

interface Options {
  /** Scramble frames per glyph. */
  frames?: number;
  /** Frame rate of the scramble. */
  fps?: number;
  /** Longest the whole decrypt may take, in frames (the stagger shrinks to fit). */
  maxFrames?: number;
  /** Called each time new glyphs start scrambling (the sound hook). */
  onGlyph?: () => void;
}

/** Split an element's text into glyph spans and hide them until `play()`. */
export function prepareDecrypt(el: HTMLElement, { frames = 6, fps = 30, maxFrames = 30, onGlyph }: Options = {}): Decrypt {
  const original = el.innerHTML;
  const spoken = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  const chars: HTMLElement[] = [];

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.parentElement?.closest('.visually-hidden') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);

  for (const node of nodes) {
    const frag = document.createDocumentFragment();
    for (const ch of node.data) {
      if (/\s/.test(ch)) {
        frag.append(ch);
        continue;
      }
      const span = document.createElement('span');
      span.className = 'dc is-pre';
      span.setAttribute('aria-hidden', 'true');
      span.textContent = ch;
      frag.append(span);
      chars.push(span);
    }
    node.replaceWith(frag);
  }
  const copy = document.createElement('span');
  copy.className = 'visually-hidden';
  copy.textContent = spoken;
  el.prepend(copy);

  const n = chars.length;
  const stagger = Math.min(1, Math.max(0, maxFrames - frames) / Math.max(n - 1, 1));
  const total = (n - 1) * stagger + frames;
  let done = false;
  let tween: gsap.core.Tween | null = null;

  const restore = () => {
    if (done) return;
    done = true;
    tween?.kill();
    el.innerHTML = original;
  };

  return {
    finish: restore,
    play() {
      if (done || n === 0) {
        restore();
        return Promise.resolve();
      }
      return new Promise((resolve) => {
        const state = { f: 0 };
        let lastFrame = -1;
        let lastStarted = -1;
        tween = gsap.to(state, {
          f: total,
          duration: total / fps,
          ease: 'none',
          onUpdate() {
            const frame = Math.floor(state.f);
            if (frame === lastFrame) return;
            lastFrame = frame;
            let started = -1;
            for (let i = 0; i < n; i++) {
              const start = i * stagger;
              const c = chars[i];
              if (frame < start) continue;
              started = i;
              if (frame >= start + frames) {
                c.className = 'dc';
              } else {
                c.className = 'dc is-scr';
                c.dataset.g = randomGlyph();
              }
            }
            if (started > lastStarted) {
              lastStarted = started;
              onGlyph?.();
            }
          },
          onComplete() {
            restore();
            resolve();
          },
        });
      });
    },
  };
}

/**
 * Scramble an aria-hidden readout (HUD labels, boot lines) to new text by
 * writing glyphs straight into it. Only for text that screen readers never see.
 */
const running = new WeakMap<HTMLElement, gsap.core.Tween>();

export function scrambleTo(el: HTMLElement, text: string, { frames = 4, fps = 30 } = {}) {
  running.get(el)?.kill();
  const n = text.length;
  const state = { f: 0 };
  const tween = gsap.to(state, {
    f: n + frames,
    duration: (n + frames) / fps,
    ease: 'none',
    onUpdate() {
      const frame = Math.floor(state.f);
      let out = '';
      for (let i = 0; i < n; i++) {
        if (text[i] === ' ' || frame >= i + frames) out += text[i];
        else if (frame >= i) out += randomGlyph();
        else break;
      }
      el.textContent = out;
    },
    onComplete() {
      el.textContent = text;
    },
  });
  running.set(el, tween);
  return tween;
}
