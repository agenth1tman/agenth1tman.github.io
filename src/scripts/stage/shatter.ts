// Set piece #2 (PRD §5.3): BUILT TO BE USED. printed on a sheet of glass that
// has broken into a few hundred shards. They hang scattered in the white,
// turning slowly; scrolling pulls them into place (each one ticks as it locks),
// and at the end the phrase blows out towards you. One mesh, one draw call:
// every shard's scatter and spin is worked out in the vertex shader from
// `uT` (assembly, 0..1) and `uS` (the blow-out, 0..1). The phrase is drawn
// from the page's own still frame, so the two line up exactly.
import {
  Scene,
  PerspectiveCamera,
  Mesh,
  BufferGeometry,
  Float32BufferAttribute,
  ShaderMaterial,
  CanvasTexture,
  Color,
  LinearFilter,
  DoubleSide,
  MathUtils,
  SRGBColorSpace,
} from 'three';
import type { Piece, Stage } from './stage';
import { rng } from './textures';

interface Options {
  /** The sticky frame the canvas fills. */
  host: HTMLElement;
  /** The still phrase (its spans and the red em) to print on the glass. */
  phrase: HTMLElement;
  /** A shard locked into place (the glassy tick). */
  onLock?: () => void;
}

// In display values: the cut to dark is blended as the page blends it.
const FLASH = [244, 243, 239];
const INK = [10, 11, 10];
const FOV = 30;

const VERT = /* glsl */ `
  attribute vec3 aCenter, aOffset, aAxis, aOut, aBary;
  attribute float aAngle, aDelay;
  uniform float uT, uS, uDrift;
  varying vec2 vUv;
  varying vec3 vBary;
  varying float vLoose, vShade;

  mat3 rot(vec3 a, float t) {
    float s = sin(t), c = cos(t), o = 1.0 - c;
    return mat3(
      o * a.x * a.x + c,       o * a.x * a.y + a.z * s, o * a.z * a.x - a.y * s,
      o * a.x * a.y - a.z * s, o * a.y * a.y + c,       o * a.y * a.z + a.x * s,
      o * a.z * a.x + a.y * s, o * a.y * a.z - a.x * s, o * a.z * a.z + c
    );
  }

  void main() {
    // Each shard has its own moment: in over 0.4 of the assembly, eased out.
    float p = clamp((uT - aDelay) / 0.4, 0.0, 1.0);
    p = 1.0 - pow(1.0 - p, 3.0);
    float loose = 1.0 - p;
    float s = uS * uS;
    // Loose shards turn and bob slowly (by scroll time, so they hold when you stop).
    float ang = aAngle * loose + loose * sin(uDrift * 0.6 + aDelay * 20.0) * 0.35 + aAngle * 0.7 * s;
    mat3 R = rot(aAxis, ang);
    vec3 local = position - aCenter;
    vec3 bob = vec3(sin(uDrift * 0.5 + aDelay * 13.0), cos(uDrift * 0.4 + aDelay * 7.0), 0.0) * 10.0 * loose;
    vec3 world = R * local + aCenter + aOffset * loose + bob + aOut * s;
    vShade = abs((R * vec3(0.0, 0.0, 1.0)).z);
    vLoose = max(loose, uS);
    vUv = uv;
    vBary = aBary;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying vec3 vBary;
  varying float vLoose, vShade;
  void main() {
    vec4 ink = texture2D(uMap, vUv);
    // Glass: barely there inside, a fine bright-dark edge, only while loose.
    float e = min(min(vBary.x, vBary.y), vBary.z);
    float edge = 1.0 - smoothstep(0.0, 0.035, e);
    float glass = (0.05 + edge * 0.45) * vLoose;
    vec3 col = mix(vec3(0.52, 0.55, 0.57), ink.rgb, ink.a);
    float a = max(ink.a, glass);
    if (a < 0.01) discard;
    // Tilted shards catch less of the light.
    col *= mix(0.7, 1.0, vShade);
    gl_FragColor = vec4(col, a);
  }
`;

export function createShatter(stage: Stage, { host, phrase, onLock }: Options) {
  const { renderer, phone } = stage;
  const scene = new Scene();
  const bg = new Color();
  scene.background = bg;
  const camera = new PerspectiveCamera(FOV, 1, 1, 6000);

  const canvas = document.createElement('canvas');
  const map = new CanvasTexture(canvas);
  map.minFilter = LinearFilter;
  map.generateMipmaps = false;
  const mat = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { uMap: { value: map }, uT: { value: 0 }, uS: { value: 0 }, uDrift: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const mesh = new Mesh(new BufferGeometry(), mat);
  mesh.frustumCulled = false;
  scene.add(mesh);

  let shards: { delay: number; locked: boolean }[] = [];
  let W = 1;
  let H = 1;

  /** Print the phrase where the page sets it, and break the glass round it. */
  function build(w: number, h: number) {
    W = w;
    H = h;
    const box = host.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const g = canvas.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const cs = getComputedStyle(phrase);
    const fs = parseFloat(cs.fontSize);
    g.font = `800 extra-condensed ${fs}px "Archivo Variable", "Arial Narrow", sans-serif`;
    const ls = parseFloat(cs.letterSpacing) || 0;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ls}px`;
    g.textBaseline = 'alphabetic';
    const m = g.measureText('BUILT');
    const lift = (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;

    // Each text run where the page has it: the line's middle plus half the
    // ascent minus descent gives the baseline (CSS's half-leading).
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const runs: { text: string; x: number; y: number; red: boolean }[] = [];
    const walker = document.createTreeWalker(phrase, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      const text = node.data.trim();
      if (!text) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      const red = !!node.parentElement?.closest('em');
      runs.push({ text: text.toUpperCase(), x: r.left - box.left, y: r.top - box.top + r.height / 2 + lift, red });
      minX = Math.min(minX, r.left - box.left);
      maxX = Math.max(maxX, r.right - box.left);
      minY = Math.min(minY, r.top - box.top);
      maxY = Math.max(maxY, r.bottom - box.top);
    }
    for (const run of runs) {
      g.fillStyle = run.red ? '#e1251b' : '#0a0b0a';
      g.fillText(run.text, run.x, run.y);
    }
    map.needsUpdate = true;
    const ink = g.getImageData(0, 0, canvas.width, canvas.height).data;
    const inked = (x: number, y: number) => {
      const px = Math.round(x * dpr);
      const py = Math.round(y * dpr);
      if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return false;
      return ink[(py * canvas.width + px) * 4 + 3] > 40;
    };

    // The break: a jittered grid over the phrase, two triangles a cell; keep
    // the ones that carry ink, plus some empty glass round them.
    const cell = Math.max(18, fs / (phone ? 3.6 : 4.4));
    const r = rng(1312);
    const cols = Math.ceil((maxX - minX) / cell) + 2;
    const rows = Math.ceil((maxY - minY) / cell) + 2;
    const x0 = minX - cell;
    const y0 = minY - cell;
    const pt: [number, number][] = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const edge = i === 0 || j === 0 || i === cols || j === rows;
        const jx = edge ? 0 : (r() - 0.5) * cell * 0.7;
        const jy = edge ? 0 : (r() - 0.5) * cell * 0.7;
        pt.push([x0 + i * cell + jx, y0 + j * cell + jy]);
      }
    const P = (i: number, j: number) => pt[j * (cols + 1) + i];

    const pos: number[] = [];
    const uv: number[] = [];
    const center: number[] = [];
    const offset: number[] = [];
    const axis: number[] = [];
    const out: number[] = [];
    const bary: number[] = [];
    const angle: number[] = [];
    const delay: number[] = [];
    shards = [];
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const tri = (a: [number, number], b: [number, number], c: [number, number]) => {
      const mx = (a[0] + b[0] + c[0]) / 3;
      const my = (a[1] + b[1] + c[1]) / 3;
      const samples: [number, number][] = [[mx, my], a, b, c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]];
      const carries = samples.some(([x, y]) => inked(x, y));
      if (!carries && r() > 0.22) return;
      // Scatter: across the frame and in depth; spin: a random axis, one to two turns.
      const ox = (r() - 0.5) * w * 0.95 + (mx - cx) * 0.4;
      const oy = (r() - 0.5) * h * 0.7;
      const oz = -500 + r() * 800;
      let ax = r() - 0.5;
      let ay = r() - 0.5;
      let az = r() - 0.5;
      const al = Math.hypot(ax, ay, az) || 1;
      ax /= al;
      ay /= al;
      az /= al;
      const turn = (2 + r() * 4) * (r() > 0.5 ? 1 : -1);
      const d = r() * 0.6;
      // The blow-out: away from the middle and towards the camera.
      const dx = mx - cx;
      const dy = cy - my;
      const dl = Math.hypot(dx, dy) || 1;
      const force = 500 + r() * 900;
      shards.push({ delay: d, locked: false });
      for (const [k, v] of [a, b, c].entries()) {
        // World space: x right, y up, the frame's centre at the origin.
        pos.push(v[0] - w / 2, h / 2 - v[1], 0);
        uv.push(v[0] / w, 1 - v[1] / h);
        center.push(mx - w / 2, h / 2 - my, 0);
        offset.push(ox, oy, oz);
        axis.push(ax, ay, az);
        out.push((dx / dl) * force, (dy / dl) * force, 700 + r() * 900);
        bary.push(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0);
        angle.push(turn);
        delay.push(d);
      }
    };
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = P(i, j);
        const b = P(i + 1, j);
        const c = P(i, j + 1);
        const d = P(i + 1, j + 1);
        if ((i + j) % 2) {
          tri(a, b, d);
          tri(a, d, c);
        } else {
          tri(a, b, c);
          tri(b, d, c);
        }
      }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geo.setAttribute('aCenter', new Float32BufferAttribute(center, 3));
    geo.setAttribute('aOffset', new Float32BufferAttribute(offset, 3));
    geo.setAttribute('aAxis', new Float32BufferAttribute(axis, 3));
    geo.setAttribute('aOut', new Float32BufferAttribute(out, 3));
    geo.setAttribute('aBary', new Float32BufferAttribute(bary, 3));
    geo.setAttribute('aAngle', new Float32BufferAttribute(angle, 1));
    geo.setAttribute('aDelay', new Float32BufferAttribute(delay, 1));
    mesh.geometry.dispose();
    mesh.geometry = geo;
  }

  const state = { t: 0, s: 0, drift: 0, dark: 0 };
  let lastT = 0;

  const piece: Piece = {
    el: host,
    host,
    idle: false,
    opacity: 1,
    resize(w, h) {
      // One world unit is one CSS pixel at the glass.
      camera.aspect = w / h;
      camera.fov = FOV;
      camera.position.set(0, 0, h / 2 / Math.tan(MathUtils.degToRad(FOV / 2)));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      build(w, h);
    },
    frame(r) {
      mat.uniforms.uT.value = state.t;
      mat.uniforms.uS.value = state.s;
      mat.uniforms.uDrift.value = state.drift;
      const [cr, cg, cb] = FLASH.map((v, i) => (v + (INK[i] - v) * state.dark) / 255);
      bg.setRGB(cr, cg, cb, SRGBColorSpace);
      // Ticks as shards lock in, assembling forwards only.
      if (state.t > lastT && onLock) {
        for (const sh of shards) {
          const done = state.t >= sh.delay + 0.4;
          if (done && !sh.locked) onLock();
          sh.locked = done;
        }
      } else for (const sh of shards) sh.locked = state.t >= sh.delay + 0.4;
      lastT = state.t;
      r.setRenderTarget(null);
      r.render(scene, camera);
    },
  };

  return {
    /** Assembly (0..1), the blow-out (0..1), scroll time for the drift, and the cut back to dark (0..1). */
    set(t: number, s: number, drift: number, dark: number) {
      Object.assign(state, { t, s, drift, dark });
    },
    async warm() {
      await renderer.compileAsync(scene, camera);
      stage.add(piece);
    },
    /** Re-print and re-break the glass (fonts or layout changed). */
    rebuild() {
      if (W > 1) build(W, H);
    },
  };
}
