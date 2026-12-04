// The shared WebGL stage (PRD §3): one canvas, one renderer, one GL context for
// every 3D set piece. A piece renders only while its region of the page is on
// screen; with none in view the loop stops and the canvas is hidden, so it costs
// nothing. Background tabs stop it too. Loaded lazily (get it from index.ts).
//
// The canvas goes where the piece on screen wants it: fixed over the whole view
// (the TV), or inside a host element (the Operations monitor), where it scrolls
// with the page on the compositor and never lags behind a touch scroll.
import { WebGLRenderer, SRGBColorSpace, ACESFilmicToneMapping, Timer } from 'three';
import { debug, tune } from './tune';

export interface Piece {
  /** The page region this piece belongs to; it renders while this is on screen. */
  el: HTMLElement;
  /** Advance and draw one frame. `dt` is in seconds. */
  frame(renderer: WebGLRenderer, dt: number, now: number): void;
  resize(width: number, height: number): void;
  /** True while there is nothing to draw (say, faded out); the loop skips it. */
  idle?: boolean;
  /** Where the canvas sits while this piece draws: fills this element. Unset = fixed over the view. */
  host?: HTMLElement;
  /** The canvas's opacity while this piece draws (default 1). */
  opacity?: number;
  /** Switch to the lite look (mid-range GPUs) or back to the full one. */
  tier?(lite: boolean): void;
}

const PHONE = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
// Phones cap at 1.5 (PRD §3); desktops at 2.
const FULL_RATIO = Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2);
// The lite tier renders at about one pixel per CSS pixel and lets the
// resolution float between these, to hold the frame rate (see govern()).
const LITE = { start: 1, min: 0.75, max: 1.25, step: 0.15 };

export class Stage {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: WebGLRenderer;
  readonly phone = PHONE;
  private pieces: Piece[] = [];
  private inView = new Set<Piece>();
  private raf = 0;
  private timer = new Timer();
  private lost = false;
  private lostFns = new Set<() => void>();
  private active: Piece | null = null;
  private sized = new WeakMap<Piece, string>();
  private shownOpacity = -1;
  width = 0;
  height = 0;
  /** The lighter look for mid-range GPUs: lower resolution, a cheaper lens, less dust. */
  lite = false;
  private ceiling = LITE.max;
  private gaps: number[] = [];
  private lastAt = 0;
  private windowAt = 0;
  /** When the lite resolution last changed (each change reallocates the buffers: a long frame). */
  ratioAt = 0;
  /** Called around each drawn frame; only the ?debug readout sets it. */
  watch: ((phase: 'start' | 'end') => void) | null = null;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.className = 'stage';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    this.canvas = canvas;

    this.renderer = new WebGLRenderer({
      canvas,
      // Pieces render through their own multisampled target (post.ts), so the
      // canvas itself needs no antialiasing.
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: true,
    });
    // Error checks make the browser wait on every shader compile; the shaders
    // are ours and tested, so they run in development only.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV || debug;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.setClearColor(0x0a0b0a, 1);
    this.renderer.setPixelRatio(tune.dpr ?? FULL_RATIO);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.stop();
      this.gone();
    });

    this.resize();
    // Over the view, the canvas is sized to the large viewport (CSS 100lvh), so
    // phone toolbars sliding in and out do not reallocate the drawing buffer.
    new ResizeObserver(() => this.resize()).observe(canvas);
    document.addEventListener('visibilitychange', () => this.wake());
  }

  /**
   * Called once if the GL context is lost or the stage is destroyed: every
   * piece falls back to its poster.
   */
  onLost(fn: () => void) {
    this.lostFns.add(fn);
  }

  private gone() {
    const fns = [...this.lostFns];
    this.lostFns.clear();
    for (const fn of fns) fn();
  }

  get isLost() {
    return this.lost;
  }

  add(piece: Piece) {
    this.pieces.push(piece);
    if (this.lite) piece.tier?.(true);
    if (!piece.host) this.fit(piece);
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) this.inView.add(piece);
      else this.inView.delete(piece);
      this.wake();
    }).observe(piece.el);
  }

  /** Move the canvas to where `piece` draws, and size both to it. */
  private mount(piece: Piece) {
    this.active = piece;
    const parent = piece.host ?? document.body;
    if (this.canvas.parentElement !== parent) {
      // Hosted, it goes first, so the host's own overlays sit above it.
      if (piece.host) parent.prepend(this.canvas);
      else parent.append(this.canvas);
      this.canvas.classList.toggle('stage--hosted', !!piece.host);
    }
    this.shownOpacity = piece.opacity ?? 1;
    this.canvas.style.opacity = String(this.shownOpacity);
    this.resize();
  }

  private resize() {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    if (w !== this.width || h !== this.height) {
      this.width = w;
      this.height = h;
      this.renderer.setSize(w, h, false);
    }
    // Only the piece on screen is resized; the others catch up when they return.
    if (this.active) this.fit(this.active);
  }

  private fit(piece: Piece) {
    const size = `${this.width}x${this.height}@${this.renderer.getPixelRatio()}`;
    if (this.sized.get(piece) === size) return;
    this.sized.set(piece, size);
    piece.resize(this.width, this.height);
  }

  /** Switch every piece to the lite tier (or back to full). */
  setLite(on: boolean) {
    if (this.lite === on) return;
    this.lite = on;
    this.ceiling = LITE.max;
    this.gaps = [];
    this.ratio(tune.dpr ?? (on ? Math.min(devicePixelRatio || 1, LITE.start) : FULL_RATIO));
    for (const p of this.pieces) p.tier?.(on);
  }

  private ratio(r: number) {
    if (Math.abs(r - this.renderer.getPixelRatio()) < 0.001) return;
    this.renderer.setPixelRatio(r);
    this.ratioAt = performance.now();
    this.width = 0; // forces the buffer and the active piece to resize
    this.resize();
  }

  /**
   * Lite tier only: every 40 frames (or 0.7s, if frames are slow), drop the
   * resolution a step if they ran slow (median over 21ms), or raise it a step
   * if they all came on time. A level that ran slow is never tried again on
   * this visit, so it settles instead of see-sawing.
   */
  private govern(now: number) {
    const gap = now - this.lastAt;
    this.lastAt = now;
    // A stall or a loop that just restarted says nothing about the GPU's pace.
    if (gap <= 0 || gap > 250) return;
    if (!this.gaps.length) this.windowAt = now;
    this.gaps.push(gap);
    const n = this.gaps.length;
    if (n < 40 && (n < 8 || now - this.windowAt < 700)) return;
    const s = this.gaps.sort((a, b) => a - b);
    this.gaps = [];
    const r = this.renderer.getPixelRatio();
    const cap = Math.min(this.ceiling, devicePixelRatio || 1);
    if (s[n >> 1] > 21 && r > LITE.min + 0.001) {
      this.ceiling = r - LITE.step / 2;
      this.ratio(Math.max(LITE.min, r - LITE.step));
    } else if (s[Math.floor(n * 0.9)] < 18 && r + LITE.step <= cap + 0.001) this.ratio(r + LITE.step);
  }

  private held = false;

  /** Stop drawing for now (the page is leaving behind the cut), or carry on. */
  hold(on: boolean) {
    this.held = on;
    this.wake();
  }

  /** Start or stop the loop to match what is on screen. */
  wake() {
    const next = [...this.inView].find((p) => !p.idle);
    const run = !this.lost && !this.held && !document.hidden && !!next;
    if (run && next !== this.active) this.mount(next!);
    // Held (the page is leaving behind the cut): the last frame stays up. Hiding
    // the canvas there made the browser repaint the whole page under it in the
    // middle of the cut, which stalled the shutters for ~200ms.
    if (!this.held) this.canvas.classList.toggle('is-live', run);
    if (run && !this.raf) {
      this.timer.reset();
      this.lastAt = 0;
      this.raf = requestAnimationFrame(this.tick);
    } else if (!run) this.stop();
  }

  /** Resolves once the GPU has worked through everything sent so far (a fence). */
  settled(): Promise<void> {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return new Promise((resolve) => {
      const check = () => {
        if (!sync || this.lost || gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED) {
          if (sync && !this.lost) gl.deleteSync(sync);
          resolve();
        } else setTimeout(check, 30);
      };
      setTimeout(check, 30);
    });
  }

  /** Free the GPU and remove the canvas (the probe chose the poster). */
  destroy() {
    const lost = this.lost;
    this.lost = true;
    this.gone();
    this.stop();
    this.renderer.dispose();
    if (!lost) this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  private stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    this.timer.update(now);
    // Clamp: a long stall (tab switch, GC) should not jump the animation.
    const dt = Math.min(this.timer.getDelta(), 1 / 20);
    // One piece draws at a time: the canvas is where it is.
    const p = this.active;
    if (!p || p.idle || !this.inView.has(p)) return void this.wake();
    const opacity = p.opacity ?? 1;
    if (opacity !== this.shownOpacity) this.canvas.style.opacity = String((this.shownOpacity = opacity));
    if (this.lite && tune.dpr === undefined) this.govern(now);
    this.watch?.('start');
    p.frame(this.renderer, dt, now / 1000);
    this.watch?.('end');
  };
}
