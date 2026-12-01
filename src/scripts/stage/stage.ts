// The shared WebGL stage (PRD §3): one fixed canvas, one renderer, one GL
// context for every 3D set piece. A piece renders only while its region of the
// page is on screen; with none in view the loop stops and the canvas is hidden,
// so it costs nothing. Background tabs stop it too. Loaded lazily, after the gate.
import { WebGLRenderer, SRGBColorSpace, ACESFilmicToneMapping, Timer } from 'three';

export interface Piece {
  /** The page region this piece belongs to; it renders while this is on screen. */
  el: HTMLElement;
  /** Advance and draw one frame. `dt` is in seconds. */
  frame(renderer: WebGLRenderer, dt: number, now: number): void;
  resize(width: number, height: number): void;
  /** True while there is nothing to draw (say, faded out); the loop skips it. */
  idle?: boolean;
}

const PHONE = matchMedia('(max-width: 760px), (pointer: coarse)').matches;

export class Stage {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: WebGLRenderer;
  readonly phone = PHONE;
  private pieces: Piece[] = [];
  private inView = new Set<Piece>();
  private raf = 0;
  private timer = new Timer();
  private lost = false;
  private onLost: (() => void) | null = null;
  width = 0;
  height = 0;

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
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.setClearColor(0x0a0b0a, 1);
    // Phones cap at 1.5 (PRD §3); desktops at 2.
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2));

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.stop();
      this.onLost?.();
    });

    this.resize();
    // The canvas is sized to the large viewport (CSS 100lvh), so phone toolbars
    // sliding in and out do not reallocate the drawing buffer while scrolling.
    new ResizeObserver(() => this.resize()).observe(canvas);
    document.addEventListener('visibilitychange', () => this.wake());
  }

  /** Called once if the GL context is lost; the page falls back to the poster. */
  set contextLost(fn: () => void) {
    this.onLost = fn;
  }

  get isLost() {
    return this.lost;
  }

  add(piece: Piece) {
    this.pieces.push(piece);
    piece.resize(this.width, this.height);
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) this.inView.add(piece);
      else this.inView.delete(piece);
      this.wake();
    }).observe(piece.el);
  }

  private resize() {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    for (const p of this.pieces) p.resize(w, h);
  }

  /** Start or stop the loop to match what is on screen. */
  wake() {
    const run = !this.lost && !document.hidden && [...this.inView].some((p) => !p.idle);
    this.canvas.classList.toggle('is-live', run);
    if (run && !this.raf) {
      this.timer.reset();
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
    this.onLost = null;
    this.lost = true;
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
    for (const p of this.inView) if (!p.idle) p.frame(this.renderer, dt, now / 1000);
  };
}
