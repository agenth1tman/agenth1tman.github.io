// The ?debug readout: what the 3D stage is doing on this device, for measuring
// on real phones. Loaded only when the address has ?debug (see dive.ts and
// stage/index.ts); nobody else downloads it. Tap the panel to copy a report.
import type { Stage } from './stage/stage';
import { tune } from './stage/tune';

const WINDOW_MS = 2000;

let panel: HTMLElement | null = null;
let body: HTMLElement | null = null;
let stage: Stage | null = null;
let gpu = { renderer: '', vendor: '', version: '', maxSamples: 0, maxTexture: 0, floatTarget: false, halfTarget: false, highp: false, timer: false };
let lost: string | null = null;
const errors: string[] = [];
let errorCount = 0;

// Page frames (every frame the browser shows, 3D or not).
const intervals: { at: number; ms: number }[] = [];
// The stage's own frames: JS time to build and submit one, GPU time where the browser reports it.
let cpuMs: number[] = [];
let gpuMs: number[] = [];
let last = { calls: 0, triangles: 0, points: 0 };
const history: string[] = [];

// Texture uploads (time spent in the call: a stalling readback shows up here).
const uploads: { at: number; ms: number }[] = [];

// Texture and renderbuffer bytes, tallied as the stage allocates them.
const texBytes = new Map<WebGLTexture, number>();
const rbBytes = new Map<WebGLRenderbuffer, number>();

/** Bytes per pixel for the internal formats three.js uses. */
function bpp(format: number) {
  switch (format) {
    case 0x881a: // RGBA16F
    case 0x881b: // RGB16F (padded)
    case 0x8cad: // DEPTH32F_STENCIL8
      return 8;
    case 0x8814: // RGBA32F
      return 16;
    case 0x8229: // R8
    case 0x1909: // LUMINANCE
    case 0x1906: // ALPHA
      return 1;
    case 0x822b: // RG8
    case 0x822d: // R16F
    case 0x81a5: // DEPTH_COMPONENT16
    case 0x190a: // LUMINANCE_ALPHA
      return 2;
    default:
      return 4;
  }
}

const sum = (m: Map<unknown, number>) => [...m.values()].reduce((a, b) => a + b, 0);
const mb = (bytes: number) => `${(bytes / 1048576).toFixed(1)}MB`;

/** Wrap the GL calls that allocate memory, so the readout can add them up. */
function tally(gl: WebGL2RenderingContext) {
  let unit = 0;
  const bound = new Map<string, WebGLTexture | null>();
  const faces = new Map<WebGLTexture, Map<number, number>>();
  let rb: WebGLRenderbuffer | null = null;
  const TEX_2D = gl.TEXTURE_2D;
  const CUBE = gl.TEXTURE_CUBE_MAP;
  const isFace = (t: number) => t >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && t <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z;
  const current = (target: number) => bound.get(`${unit}:${isFace(target) ? CUBE : target}`) ?? null;
  const store = (tex: WebGLTexture | null, face: number, bytes: number) => {
    if (!tex) return;
    const f = faces.get(tex) ?? new Map<number, number>();
    f.set(face, bytes);
    faces.set(tex, f);
    texBytes.set(tex, sum(f));
  };
  const g = gl as unknown as Record<string, (...a: unknown[]) => unknown>;
  const wrap = (name: string, fn: (...a: any[]) => void) => {
    const orig = g[name].bind(gl);
    g[name] = (...a: unknown[]) => {
      fn(...a);
      return orig(...a);
    };
  };
  wrap('activeTexture', (u: number) => (unit = u - gl.TEXTURE0));
  wrap('bindTexture', (t: number, tex: WebGLTexture | null) => bound.set(`${unit}:${t}`, tex));
  wrap('deleteTexture', (tex: WebGLTexture) => {
    faces.delete(tex);
    texBytes.delete(tex);
  });
  wrap('texStorage2D', (t: number, levels: number, fmt: number, w: number, h: number) => {
    let bytes = 0;
    for (let l = 0; l < levels; l++) bytes += Math.max(1, w >> l) * Math.max(1, h >> l) * bpp(fmt);
    store(current(t), 0, bytes * (t === CUBE ? 6 : 1));
  });
  wrap('texStorage3D', (t: number, levels: number, fmt: number, w: number, h: number, d: number) => {
    let bytes = 0;
    for (let l = 0; l < levels; l++) bytes += Math.max(1, w >> l) * Math.max(1, h >> l) * d * bpp(fmt);
    store(current(t), 0, bytes);
  });
  wrap('texImage2D', (...a: any[]) => {
    const [t, level, fmt] = a as number[];
    if (level !== 0 || (t !== TEX_2D && !isFace(t))) return;
    let w: number;
    let h: number;
    if (a.length >= 8) [w, h] = [a[3], a[4]];
    else {
      const src = a[5] as { width?: number; height?: number; videoWidth?: number; videoHeight?: number };
      w = src?.videoWidth || src?.width || 0;
      h = src?.videoHeight || src?.height || 0;
    }
    store(current(t), t, w * h * bpp(fmt));
  });
  for (const name of ['texImage2D', 'texSubImage2D']) {
    const inner = g[name].bind(gl);
    g[name] = (...a: unknown[]) => {
      const t0 = performance.now();
      const out = inner(...a);
      uploads.push({ at: t0, ms: performance.now() - t0 });
      if (uploads.length > 400) uploads.shift();
      return out;
    };
  }
  wrap('generateMipmap', (t: number) => {
    const tex = current(t);
    if (tex && texBytes.has(tex)) texBytes.set(tex, Math.round(texBytes.get(tex)! * 4 / 3));
  });
  wrap('bindRenderbuffer', (_t: number, r: WebGLRenderbuffer | null) => (rb = r));
  wrap('deleteRenderbuffer', (r: WebGLRenderbuffer) => rbBytes.delete(r));
  wrap('renderbufferStorage', (_t: number, fmt: number, w: number, h: number) => rb && rbBytes.set(rb, w * h * bpp(fmt)));
  wrap('renderbufferStorageMultisample', (_t: number, s: number, fmt: number, w: number, h: number) => rb && rbBytes.set(rb, Math.max(1, s) * w * h * bpp(fmt)));
}

function readGpu(gl: WebGL2RenderingContext) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const hi = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
  gpu = {
    renderer: String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
    vendor: String(gl.getParameter(info ? info.UNMASKED_VENDOR_WEBGL : gl.VENDOR)),
    version: String(gl.getParameter(gl.VERSION)),
    maxSamples: gl.getParameter(gl.MAX_SAMPLES) as number,
    maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    floatTarget: !!gl.getExtension('EXT_color_buffer_float'),
    halfTarget: !!gl.getExtension('EXT_color_buffer_half_float') || !!gl.getExtension('EXT_color_buffer_float'),
    highp: !!hi && hi.precision > 0,
    timer: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
  };
}

/** When the page never makes a stage (the poster), read the GPU from a throwaway context. */
function readGpuAlone() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return void (gpu.renderer = 'no WebGL2');
    readGpu(gl);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    gpu.renderer = 'no WebGL2';
  }
}

/** Hook into the stage as soon as it exists, before the set allocates anything. */
export function watchStage(s: Stage) {
  stage = s;
  const r = s.renderer;
  const gl = r.getContext() as WebGL2RenderingContext;
  readGpu(gl);
  tally(gl);
  r.info.autoReset = false;
  s.canvas.addEventListener('webglcontextlost', () => {
    const at = `${(performance.now() / 1000).toFixed(1)}s`;
    // The probe choosing the poster releases the context on purpose.
    lost = /^poster/.test(document.documentElement.dataset.stage ?? '') ? `released for the poster at ${at}` : `LOST at ${at}`;
  });
  s.canvas.addEventListener('webglcontextrestored', () => (lost += ', restored'));

  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  const pending: WebGLQuery[] = [];
  let t0 = 0;
  let open: WebGLQuery | null = null;
  s.watch = (phase) => {
    if (phase === 'start') {
      r.info.reset();
      t0 = performance.now();
      // Read back finished GPU timings from earlier frames.
      while (timer && pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = pending.shift()!;
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) push(gpuMs, (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6);
        gl.deleteQuery(q);
      }
      if (timer && pending.length < 4) {
        open = gl.createQuery();
        if (open) gl.beginQuery(timer.TIME_ELAPSED_EXT, open);
      }
    } else {
      if (timer && open) {
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        pending.push(open);
        open = null;
      }
      push(cpuMs, performance.now() - t0);
      last = { calls: r.info.render.calls, triangles: r.info.render.triangles, points: r.info.render.points };
    }
  };
  showDebug();
}

function push(list: number[], v: number) {
  list.push(v);
  if (list.length > 120) list.shift();
}

function stats(values: number[]) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const at = (q: number) => s[Math.min(s.length - 1, Math.floor(s.length * q))];
  return { median: at(0.5), p90: at(0.9), max: s[s.length - 1] };
}

const f1 = (n: number) => n.toFixed(1);

function device() {
  const ua = navigator.userAgent;
  const os = ua.match(/Android [\d.]+|iPhone OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_]+/)?.[0]?.replace(/_/g, '.') ?? '?';
  const browser = ua.match(/(?:Chrome|CriOS|Firefox|FxiOS|Edg)\/\d+/)?.[0] ?? ua.match(/Version\/[\d.]+(?= .*Safari)/)?.[0] ?? '?';
  const model = ua.match(/Android [\d.]+; ([^;)]+)/)?.[1] ?? '';
  const nav = navigator as Navigator & { deviceMemory?: number };
  return `${os}${model ? ` ${model}` : ''} · ${browser} · ${nav.hardwareConcurrency ?? '?'} cores · ${nav.deviceMemory ?? '?'}GB`;
}

function lines() {
  const html = document.documentElement;
  const now = performance.now();
  while (intervals.length && intervals[0].at < now - WINDOW_MS) intervals.shift();
  const page = stats(intervals.map((i) => i.ms));
  const fps = (intervals.length * 1000) / WINDOW_MS;
  const long = intervals.filter((i) => i.ms > 34).length;
  const r = stage?.renderer;
  const live = !!stage && stage.canvas.classList.contains('is-live') && !stage.isLost;
  const cpu = stats(cpuMs);
  const recent = uploads.filter((x) => x.at > now - WINDOW_MS);
  const gpuT = stats(gpuMs);
  const set = Object.entries(tune).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${v}`);
  const out = [
    `STAGE  ${html.dataset.stage ?? 'deciding…'}`,
    `probe  ${html.dataset.stageProbe ?? 'not run'}`,
    `GPU    ${gpu.renderer}`,
    `       ${gpu.version} · msaa≤${gpu.maxSamples} · tex≤${gpu.maxTexture} · half-float target ${gpu.halfTarget ? 'yes' : 'NO'} · highp ${gpu.highp ? 'yes' : 'NO'}`,
    `device ${device()}`,
    `page   ${f1(fps)}fps · frame ${page ? `${f1(page.median)} / p90 ${f1(page.p90)} / max ${f1(page.max)}ms` : '–'} · ${long} over 34ms (last 2s)`,
  ];
  if (r) {
    const gl = r.getContext();
    const buf = { x: gl.drawingBufferWidth, y: gl.drawingBufferHeight };
    out.push(
      `3d     ${live ? 'drawing' : 'paused'} · js ${cpu ? `${f1(cpu.median)} / p90 ${f1(cpu.p90)} / max ${f1(cpu.max)}ms` : '–'} · gpu ${gpu.timer ? (gpuT ? `${f1(gpuT.median)} / p90 ${f1(gpuT.p90)}ms` : '…') : 'n/a'}`,
      `res    ${stage!.lite ? 'LITE' : 'full'} · dpr ${f1(devicePixelRatio)} → ${r.getPixelRatio().toFixed(2)} · ${buf.x}×${buf.y}px · shadows ${r.shadowMap.enabled ? (r.shadowMap.autoUpdate ? 'on' : 'on, redrawn only when the lamp moves') : 'off'}`,
      `upload ${recent.length} in 2s · slowest ${recent.length ? f1(Math.max(...recent.map((x) => x.ms))) : '–'}ms`,
      `draw   ${last.calls} calls · ${(last.triangles / 1000).toFixed(0)}k tris · ${last.points} points / frame`,
      `memory textures ${mb(sum(texBytes))} (${r.info.memory.textures}) · targets ${mb(sum(rbBytes))} · canvas ${mb(buf.x * buf.y * 4)} · ${r.info.memory.geometries} geometries · ${r.info.programs?.length ?? 0} shaders`,
    );
  }
  out.push(`context ${lost ?? (stage ? (stage.isLost ? 'released (poster)' : 'ok') : 'no stage')}${set.length ? ` · overrides ${set.join(' ')}` : ''}`);
  if (errorCount) out.push(`errors ${errorCount}: ${errors[errors.length - 1]}`);
  return out;
}

function report() {
  return [...lines(), '', 'history (2s windows: scrollY, fps, median/p90/max ms, 3d js/gpu ms, pixel ratio):', ...history].join('\n');
}

/** Show the panel (safe to call more than once). */
export function showDebug() {
  if (panel) return;
  if (!stage) readGpuAlone();
  panel = document.createElement('div');
  panel.setAttribute('aria-hidden', 'true');
  panel.style.cssText =
    'position:fixed;left:8px;top:64px;z-index:2147483000;max-width:calc(100vw - 16px);max-height:55vh;overflow:hidden;box-sizing:border-box;' +
    'padding:6px 8px;background:rgba(0,0,0,.82);color:#9fe8a0;font:10px/1.35 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;' +
    'border:1px solid rgba(159,232,160,.35);border-radius:4px;pointer-events:auto;cursor:copy;-webkit-user-select:none;user-select:none;';
  const title = document.createElement('div');
  title.style.cssText = 'color:#fff;margin-bottom:2px';
  title.textContent = 'debug · tap to copy · double-tap to fold';
  body = document.createElement('div');
  panel.append(title, body);
  document.body.append(panel);

  let folded = false;
  let lastTap = 0;
  panel.addEventListener('click', () => {
    const t = performance.now();
    if (t - lastTap < 300) {
      folded = !folded;
      body!.style.display = folded ? 'none' : '';
      lastTap = 0;
      return;
    }
    lastTap = t;
    const text = report();
    navigator.clipboard?.writeText(text).then(
      () => (title.textContent = 'copied · tap to copy · double-tap to fold'),
      () => (title.textContent = 'copy blocked: see console (chrome://inspect)'),
    );
    console.log(text);
  });

  const onError = (msg: unknown) => {
    errorCount++;
    errors.push(String(msg).slice(0, 160));
    if (errors.length > 5) errors.shift();
  };
  for (const level of ['error', 'warn'] as const) {
    const orig = console[level].bind(console);
    console[level] = (...a: unknown[]) => {
      onError(a.map((x) => (x instanceof Error ? x.message : String(x))).join(' '));
      orig(...a);
    };
  }
  addEventListener('error', (e) => onError(e.message));
  (window as unknown as { __stageDebug: () => string }).__stageDebug = report;

  let prev = 0;
  const tick = (now: number) => {
    if (prev && !document.hidden) intervals.push({ at: now, ms: now - prev });
    prev = document.hidden ? 0 : now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  setInterval(() => {
    if (body) body.textContent = lines().join('\n');
  }, 500);
  // A line of history every 2s, so a copied report covers the whole visit.
  setInterval(() => {
    if (document.hidden) return;
    const page = stats(intervals.map((i) => i.ms));
    const cpu = stats(cpuMs.slice(-60));
    const g = stats(gpuMs.slice(-60));
    const fps = (intervals.length * 1000) / WINDOW_MS;
    history.push(
      `${(performance.now() / 1000).toFixed(0)}s y${Math.round(scrollY)} ${f1(fps)}fps ${page ? `${f1(page.median)}/${f1(page.p90)}/${f1(page.max)}` : '–'}` +
        (stage && !stage.isLost ? ` 3d ${cpu ? f1(cpu.median) : '–'}/${g ? f1(g.median) : '–'} dpr ${stage.renderer.getPixelRatio().toFixed(2)}` : ''),
    );
    if (history.length > 60) history.shift();
  }, WINDOW_MS);
}
