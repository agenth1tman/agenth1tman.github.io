// Redaction wipe: black bars sit over each line of a paragraph and wipe away,
// line by line, as it scrolls through the view. The text itself is never
// touched; the bars are an aria-hidden layer measured from the line boxes.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

function lineBoxes(p: HTMLElement, layer: HTMLElement) {
  const range = document.createRange();
  range.setStart(p, 0);
  range.setEndBefore(layer);
  const origin = p.getBoundingClientRect();
  const lines = new Map<number, { left: number; right: number; top: number; bottom: number }>();
  for (const r of range.getClientRects()) {
    if (r.width < 2) continue;
    const key = Math.round(r.top + r.height / 2);
    const found = [...lines.entries()].find(([k]) => Math.abs(k - key) < r.height / 2);
    const line = found?.[1];
    if (line) {
      line.left = Math.min(line.left, r.left);
      line.right = Math.max(line.right, r.right);
      line.top = Math.min(line.top, r.top);
      line.bottom = Math.max(line.bottom, r.bottom);
    } else {
      lines.set(key, { left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    }
  }
  return [...lines.values()]
    .sort((a, b) => a.top - b.top)
    .map((l) => ({
      left: l.left - origin.left,
      top: l.top - origin.top,
      width: l.right - l.left,
      height: l.bottom - l.top,
    }));
}

export function redact(p: HTMLElement, { onLine }: { onLine?: () => void } = {}) {
  p.classList.add('redactable');
  const layer = document.createElement('span');
  layer.className = 'redact';
  layer.setAttribute('aria-hidden', 'true');
  p.append(layer);

  let tl: gsap.core.Timeline | null = null;
  let width = 0;

  const build = () => {
    const progress = tl?.scrollTrigger?.progress;
    tl?.scrollTrigger?.kill();
    tl?.kill();
    const bars = lineBoxes(p, layer).map((box) => {
      const bar = document.createElement('i');
      bar.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`;
      return bar;
    });
    layer.replaceChildren(...bars);

    let revealed = 0;
    tl = gsap.timeline({
      scrollTrigger: {
        trigger: p,
        start: 'top 82%',
        end: 'bottom 58%',
        scrub: 0.4,
        onUpdate(self) {
          // One tick per line as it clears, only while scrolling forward.
          const now = Math.floor(self.progress * bars.length + 0.15);
          if (now > revealed && self.direction > 0) onLine?.();
          revealed = now;
        },
      },
    });
    bars.forEach((bar, i) => tl!.to(bar, { scaleX: 0, duration: 1, ease: 'power1.inOut' }, i * 0.75));
    if (progress !== undefined) tl.scrollTrigger?.update();
  };

  build();
  new ResizeObserver(([entry]) => {
    const w = Math.round(entry.contentRect.width);
    if (w === width) return;
    width = w;
    build();
  }).observe(p);
  document.fonts?.ready.then(build);
}
