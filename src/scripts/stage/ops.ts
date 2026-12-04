// Set piece #3 (PRD §5.4): the Operations monitor. An original field terminal
// on a steel desk, beside the case file and a cold mug, in the same concrete
// room and through the same lens as the TV. Its tube shows each operation's
// screenshots (screenMaterial in media mode). Each file opens on a wide shot
// and the camera pushes in to the screen as you read; between files it pulls
// back and swings round to the next file's angle. Changing file is a channel
// flick: static, the picture rolling into place, the readout typed over it.
// Built from geometry and the shared procedural textures: no model files.
import {
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  Shape,
  Path,
  ExtrudeGeometry,
  CylinderGeometry,
  PlaneGeometry,
  BoxGeometry,
  LatheGeometry,
  TorusGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  MeshStandardMaterial,
  MeshBasicMaterial,
  SpotLight,
  DirectionalLight,
  HemisphereLight,
  Color,
  Vector2,
  Vector3,
  Vector4,
  Fog,
  Texture,
  CanvasTexture,
  SRGBColorSpace,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Raycaster,
  type Object3D,
} from 'three';
import { gsap } from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Piece, Stage } from './stage';
import { screenMaterial } from './screen';
import { Post } from './post';
import { roomSurfaces, folderCard } from './surfaces';
import { tvPath, materials, type Mats } from './kit';

export interface OpsFrame {
  /** WebP URLs: small (first paint), medium (phones), large. */
  s: string;
  m: string;
  l: string;
  w: number;
  h: number;
  kind: 'screen' | 'figure' | 'map';
}
export interface OpsProject {
  code: string;
  title: string;
  slug: string;
  frames: OpsFrame[];
}

interface Options {
  /** The element the canvas fills while the monitor is on screen. */
  host: HTMLElement;
  projects: OpsProject[];
  /** Asks the site-wide flash limiter for a flash; false means wait (WCAG 2.3.1). */
  claimFlash: () => boolean;
  /** A flick started (the static sound). */
  onFlick?: () => void;
}

// Dimensions in metres. The monitor's screen centre is the scene's origin.
export const MON = { w: 0.66, h: 0.56, d: 0.5 };
export const SCR = { x: 0, y: 0.035, w: 0.48, h: 0.36, r: 0.03, bow: 0.006 };
export const GLASS_MARGIN = 0.01;
const DESK_Y = -MON.h / 2 - 0.012;
const SCREEN_ASPECT = SCR.w / SCR.h;

const AMBER = new Color(0xd9a441);
const UP = new Vector3(0, 1, 0);
const PHOSPHOR = new Color(0xcfe1de);

/**
 * Each file's establishing shot: yaw round the set and pitch above it
 * (radians), and where the camera looks (x, y) before it pushes in.
 */
const SHOTS = [
  [-0.38, 0.17, 0.1, -0.07],
  [0.34, 0.1, -0.07, -0.05],
  [-0.2, 0.27, 0.05, -0.1],
  [0.4, 0.18, -0.09, -0.06],
  [-0.3, 0.07, 0.07, -0.03],
  [0.24, 0.22, -0.03, -0.08],
] as const;

/** The readout over the picture: file and channel above, frame and REC below. Transparent elsewhere. */
class Readout {
  readonly texture: CanvasTexture;
  private g: CanvasRenderingContext2D;
  private key = '';
  static W = 640;
  static H = 480;

  constructor() {
    const c = document.createElement('canvas');
    c.width = Readout.W;
    c.height = Readout.H;
    // In main memory: uploading a GPU-drawn canvas stalls many Android GPUs.
    this.g = c.getContext('2d', { willReadFrequently: true })!;
    this.texture = new CanvasTexture(c);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearFilter;
    this.texture.generateMipmaps = false;
  }

  /**
   * `typed` 0..1 types the top line in. `intel` is the picture's place on the
   * tube (fractions of its width and height) when it is a figure or a map: it
   * gets the classified-intel grid and corner marks. Redraws only on change.
   */
  draw(p: OpsProject | null, channel: number, frame: number, typed: number, rec: boolean, intel: { w: number; h: number } | null) {
    const top = p ? `${p.code} // ${p.title.toUpperCase()}` : 'NO SIGNAL';
    const shown = top.slice(0, Math.ceil(top.length * typed));
    const frames = p?.frames.length ?? 0;
    const key = `${shown}|${channel}|${frame}|${frames}|${rec}|${intel?.w}|${intel?.h}`;
    if (key === this.key) return;
    this.key = key;

    const g = this.g;
    const { W, H } = Readout;
    const left = 40;
    g.clearRect(0, 0, W, H);
    if (intel) this.grid(intel.w * W, intel.h * H);
    g.textBaseline = 'middle';
    g.font = '19px "Departure Mono", monospace';
    // A dark backing under each run of text, so it reads over a bright picture.
    const label = (text: string, x: number, y: number, color: string, align: 'left' | 'right' = 'left') => {
      if (!text) return;
      const w = g.measureText(text).width;
      const x0 = align === 'left' ? x : x - w;
      g.fillStyle = 'rgba(0,0,0,0.72)';
      g.fillRect(x0 - 6, y - 13, w + 12, 26);
      g.fillStyle = color;
      g.fillText(text, x0, y + 1);
    };
    let room = W - left * 2 - 90;
    let t = shown;
    while (g.measureText(t).width > room && t.length > 4) t = t.slice(0, -2) + '…';
    label(t, left, 30, '#e8e6df');
    label(`CH ${String(channel + 1).padStart(2, '0')}`, W - left, 30, '#d9a441', 'right');
    if (frames) label(`FRAME ${String(frame + 1).padStart(2, '0')}/${String(frames).padStart(2, '0')}`, left, H - 30, '#d9a441');
    if (rec) {
      label('REC', W - left, H - 30, '#e8e6df', 'right');
      const w = g.measureText('REC').width;
      g.fillStyle = '#ff3b2f';
      g.beginPath();
      g.arc(W - left - w - 14, H - 29, 6, 0, Math.PI * 2);
      g.fill();
    }
    this.texture.needsUpdate = true;
  }

  /** A faint amber survey grid over a figure, and marks at its corners. */
  private grid(w: number, h: number) {
    const g = this.g;
    const x0 = (Readout.W - w) / 2;
    const y0 = (Readout.H - h) / 2;
    const step = w / 16;
    g.strokeStyle = 'rgba(217,164,65,0.2)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = x0 + step; x < x0 + w - 1; x += step) g.moveTo(Math.round(x) + 0.5, y0), g.lineTo(Math.round(x) + 0.5, y0 + h);
    for (let y = y0 + step; y < y0 + h - 1; y += step) g.moveTo(x0, Math.round(y) + 0.5), g.lineTo(x0 + w, Math.round(y) + 0.5);
    g.stroke();
    g.strokeStyle = 'rgba(217,164,65,0.9)';
    g.lineWidth = 2;
    const l = 16;
    g.beginPath();
    for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x0 + w, y0, -1, 1], [x0, y0 + h, 1, -1], [x0 + w, y0 + h, -1, -1]]) {
      g.moveTo(x + dx * l, y), g.lineTo(x, y), g.lineTo(x, y + dy * l);
    }
    g.stroke();
  }
}

export function buildMonitor(m: Mats) {
  const mon = new Group();

  // Painted steel housing, like the cart's, with a deep tapered back.
  const housing = new Mesh(new RoundedBoxGeometry(MON.w, MON.h, MON.d, 4, 0.03), m.steel);
  housing.position.set(0, 0, -MON.d / 2);
  mon.add(housing);
  const back = new CylinderGeometry(0.62, 1, 1, 4, 1);
  back.rotateY(Math.PI / 4);
  back.rotateX(-Math.PI / 2);
  back.scale(0.52 / 1.414, 0.44 / 1.414, 0.26);
  back.translate(0, 0.02, -MON.d - 0.13);
  mon.add(new Mesh(back.toNonIndexed(), m.housing));
  back.dispose();

  // The front: a dark bezel with the screen opening and a rubber gasket round the glass.
  const front = tvPath(new Shape(), 0, 0, MON.w - 0.05, MON.h - 0.05, 0.022);
  front.holes.push(tvPath(new Path(), SCR.x, SCR.y, SCR.w, SCR.h, SCR.r, SCR.bow));
  const frontGeo = new ExtrudeGeometry(front, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 18 });
  mon.add(new Mesh(frontGeo, m.fascia));
  const FRONT = 0.018;
  const gasket = tvPath(new Shape(), SCR.x, SCR.y, SCR.w + 0.026, SCR.h + 0.026, SCR.r + 0.013, SCR.bow);
  gasket.holes.push(tvPath(new Path(), SCR.x, SCR.y, SCR.w - 0.004, SCR.h - 0.004, SCR.r - 0.002, SCR.bow));
  const gasketGeo = new ExtrudeGeometry(gasket, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 3, curveSegments: 20 });
  gasketGeo.translate(0, 0, FRONT - 0.003);
  mon.add(new Mesh(gasketGeo, m.rubber));

  // The control strip under the screen: a brushed plate, four push keys and the amber lamp.
  const stripY = SCR.y - SCR.h / 2 - 0.048;
  const plate = new Mesh(
    new ExtrudeGeometry(tvPath(new Shape(), 0, stripY, MON.w - 0.14, 0.05, 0.008), { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }),
    m.alu,
  );
  plate.position.z = FRONT;
  mon.add(plate);
  // The keys, left to right: previous frame, next frame, vertical hold, static.
  const keyGeo = new RoundedBoxGeometry(0.034, 0.024, 0.014, 2, 0.003);
  const keys = (['prev', 'next', 'hold', 'static'] as const).map((hit, i) => {
    const key = new Mesh(keyGeo, m.bakelite);
    key.position.set(-0.2 + i * 0.05, stripY, FRONT + 0.012);
    key.userData.hit = hit;
    mon.add(key);
    return key;
  });
  const lampMat = new MeshBasicMaterial({ color: AMBER.clone().multiplyScalar(1.6) });
  const lamp = new Mesh(new CylinderGeometry(0.008, 0.008, 0.006, 24), lampMat);
  lamp.rotation.x = Math.PI / 2;
  lamp.position.set(0.21, stripY, FRONT + 0.008);
  mon.add(lamp);
  const lampRing = new Mesh(new TorusGeometry(0.011, 0.0025, 8, 32), m.chrome);
  lampRing.position.set(0.21, stripY, FRONT + 0.007);
  mon.add(lampRing);

  // A chrome carry handle over the top, and vents behind it: a field terminal.
  const handle = new TubeGeometry(
    new CatmullRomCurve3([
      new Vector3(-0.2, MON.h / 2 - 0.005, -0.12),
      new Vector3(-0.17, MON.h / 2 + 0.05, -0.12),
      new Vector3(0, MON.h / 2 + 0.065, -0.12),
      new Vector3(0.17, MON.h / 2 + 0.05, -0.12),
      new Vector3(0.2, MON.h / 2 - 0.005, -0.12),
    ]),
    48,
    0.009,
    12,
  );
  mon.add(new Mesh(handle, m.chrome));
  const ventGeo = new BoxGeometry(0.4, 0.004, 0.012);
  for (let i = 0; i < 6; i++) {
    const vent = new Mesh(ventGeo, m.rubber);
    vent.position.set(0, MON.h / 2 + 0.001, -0.22 - i * 0.03);
    mon.add(vent);
  }

  const footGeo = new CylinderGeometry(0.018, 0.022, 0.012, 20);
  for (const x of [-0.26, 0.26])
    for (const z of [-0.05, -0.44]) {
      const foot = new Mesh(footGeo, m.rubber);
      foot.position.set(x, -MON.h / 2 - 0.006, z);
      mon.add(foot);
    }
  return { mon, lampMat, front: FRONT, keys };
}

/** The desk, the case file on it and a mug. */
function buildDesk(m: Mats) {
  const desk = new Group();
  const top = new Mesh(new BoxGeometry(2.6, 0.05, 1.3), m.steel);
  top.position.set(0, DESK_Y - 0.025, -0.15);
  desk.add(top);

  // Two folders: the case file on top (its tab relabelled per operation).
  const folderMat = new MeshStandardMaterial({ roughness: 0.92 });
  const plain = new MeshStandardMaterial({ map: folderCard('', false), roughness: 0.92 });
  const edge = new MeshStandardMaterial({ color: 0x9c8457, roughness: 0.95 });
  const folderGeo = new BoxGeometry(0.31, 0.006, 0.235);
  const under = new Mesh(folderGeo, [edge, edge, plain, edge, edge, edge]);
  under.position.set(0.56, DESK_Y + 0.003, 0.2);
  under.rotation.y = -0.22;
  desk.add(under);
  const file = new Mesh(folderGeo, [edge, edge, folderMat, edge, edge, edge]);
  file.position.set(0.53, DESK_Y + 0.009, 0.22);
  file.rotation.y = -0.36;
  file.userData.hit = 'file';
  desk.add(file);

  // An enamel mug, gone cold.
  const mug = new Group();
  const profile = [
    new Vector2(0, 0),
    new Vector2(0.036, 0),
    new Vector2(0.039, 0.004),
    new Vector2(0.04, 0.09),
    new Vector2(0.036, 0.09),
    new Vector2(0.035, 0.012),
    new Vector2(0, 0.012),
  ];
  const enamel = new MeshStandardMaterial({ color: 0x24282a, roughness: 0.28 });
  mug.add(new Mesh(new LatheGeometry(profile, 40), enamel));
  const ear = new Mesh(new TorusGeometry(0.024, 0.006, 10, 24, Math.PI), enamel);
  ear.rotation.z = -Math.PI / 2;
  ear.position.set(0.04, 0.046, 0);
  mug.add(ear);
  const coffee = new Mesh(new CylinderGeometry(0.035, 0.035, 0.002, 32), new MeshStandardMaterial({ color: 0x120a05, roughness: 0.15 }));
  coffee.position.y = 0.07;
  mug.add(coffee);
  mug.position.set(-0.5, DESK_Y, 0.16);
  mug.rotation.y = 2.4;
  mug.userData.hit = 'mug';
  desk.add(mug);

  return { desk, folderMat, mug };
}

export async function createOps(stage: Stage, { host, projects, claimFlash, onFlick }: Options) {
  const { renderer, phone } = stage;
  const scene = new Scene();
  scene.background = new Color(0x0a0b0a);
  scene.fog = new Fog(0x050605, 2.2, 6);

  const m = materials(await roomSurfaces(phone));
  const { mon, lampMat, front, keys } = buildMonitor(m);
  scene.add(mon);
  const { desk, folderMat, mug } = buildDesk(m);
  scene.add(desk);

  // The same concrete wall as the TV room, moonlight through the blind and all.
  const wall = new Mesh(new PlaneGeometry(8, 4.5), m.wall);
  wall.position.set(0.6, DESK_Y + 1.2, -1.7);
  wall.rotation.y = -0.18;
  scene.add(wall);

  // The glass: a bulged plane set into the opening, edges under the gasket.
  const gw = SCR.w + GLASS_MARGIN * 2;
  const gh = SCR.h + GLASS_MARGIN * 2;
  const glassGeo = new PlaneGeometry(gw, gh, 40, 30);
  const gp = glassGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const u = (gp.getX(i) / gw) * 2;
    const v = (gp.getY(i) / gh) * 2;
    gp.setZ(i, 0.03 * (1 - u * u) * (1 - v * v));
  }
  glassGeo.computeVertexNormals();
  const readout = new Readout();
  const glassMat = screenMaterial(readout.texture, { w: gw, h: gh, r: SCR.r, bow: SCR.bow }, { media: true });
  const u = glassMat.uniforms;
  u.uLamp.value = 0.35;
  const glass = new Mesh(glassGeo, glassMat);
  glass.userData.hit = 'screen';
  glass.position.set(SCR.x, SCR.y, front - 0.01);
  scene.add(glass);

  // Light: a desk lamp out of frame to the left, the screen's own cold spill on
  // the desk (tinted by the picture), a cold rim from behind, and a little fill.
  const key = new SpotLight(0xffd2a0, 7, 6, 0.55, 0.85, 1.6);
  key.position.set(-1.3, 1.25, 0.9);
  key.target.position.set(0.15, DESK_Y, 0);
  scene.add(key, key.target);
  const spill = new SpotLight(PHOSPHOR, 0, 4, 1.1, 1, 1.4);
  spill.position.set(SCR.x, SCR.y, front + 0.06);
  spill.target.position.set(0, DESK_Y, 1.2);
  scene.add(spill, spill.target);
  const rim = new DirectionalLight(0x9fb4c0, 0.5);
  rim.position.set(1.6, 1.4, -1.8);
  scene.add(rim);
  const moon = new DirectionalLight(0x9fb2c4, 0.22);
  moon.position.set(2.2, 1.2, 2.4);
  scene.add(moon);
  scene.add(new HemisphereLight(0x6f7c7c, 0x050505, 0.1));

  const camera = new PerspectiveCamera(28, 1, 0.01, 20);
  const post = new Post(renderer, { samples: phone ? 2 : 4 });
  post.composite.uniforms.uExposure.value = 1.05;

  // ---- Media: each frame's texture, small first, then the size this screen needs.
  const want = phone ? 'm' : 'l';
  type Slot = { tex: Texture | null; size: '' | 's' | 'm' | 'l'; tint: Color; gain: number; loading?: Promise<void> };
  const slots = new Map<string, Slot>();
  const keyOf = (i: number, f: number) => `${i}:${f}`;

  function load(url: string) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    return img.decode().then(() => img);
  }
  function toTexture(img: HTMLImageElement) {
    const t = new Texture(img);
    t.colorSpace = SRGBColorSpace;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    // Upload now, while nothing is waiting on it, not on the frame it first shows.
    renderer.initTexture(t);
    return t;
  }
  /** The picture's average colour, for the light it throws on the desk. */
  function averageOf(img: HTMLImageElement) {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, 1, 1);
    const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
    return new Color().setRGB(r / 255, gg / 255, b / 255, SRGBColorSpace);
  }
  /**
   * The operator's brightness knob: dark UIs are turned up so they read,
   * white pages and charts down so they do not glare.
   */
  function exposure(avg: Color) {
    const lum = 0.2126 * avg.r + 0.7152 * avg.g + 0.0722 * avg.b;
    return 0.78 * MathUtils.clamp(Math.pow(0.25 / Math.max(lum, 0.01), 0.35), 0.7, 1.35);
  }
  function slot(i: number, f: number) {
    const k = keyOf(i, f);
    let s = slots.get(k);
    if (!s) slots.set(k, (s = { tex: null, size: '', tint: PHOSPHOR.clone(), gain: 0.78 }));
    return s;
  }
  // Decoded pictures wait here and go to the GPU one per frame: several
  // arriving together on a file change would otherwise cost frames mid-scroll.
  const uploads: (() => void)[] = [];

  /** Load a frame: the small one if nothing is there yet, then (if `full`) the screen's size. */
  function ensure(i: number, f: number, full: boolean) {
    const frame = projects[i]?.frames[f];
    if (!frame) return;
    const s = slot(i, f);
    if (s.loading || s.size === want || (!full && s.size)) return;
    const size = s.size ? want : 's';
    s.loading = load(frame[size])
      .then(
        (img) =>
          new Promise<void>((done) =>
            uploads.push(() => {
              done();
              if (slots.get(keyOf(i, f)) !== s) return;
              if (!s.size) {
                s.tint = averageOf(img);
                s.gain = exposure(s.tint);
              }
              const was = s.tex;
              s.tex = toTexture(img);
              s.size = size;
              // Sharpen the picture on the tube if this frame is up.
              if (u.uMedia.value === was) u.uMedia.value = s.tex;
              was?.dispose();
            }),
          ),
      )
      .catch(() => {})
      .finally(() => {
        s.loading = undefined;
        if (full && s.size === 's') ensure(i, f, true);
      });
  }
  /** Keep the files either side of this one; free the rest (each texture is megabytes of GPU memory). */
  function prefetch(i: number, f: number) {
    ensure(i, f, true);
    const frames = projects[i]?.frames.length ?? 0;
    for (let k = 0; k < frames; k++) ensure(i, k, false);
    if (f + 1 < frames) ensure(i, f + 1, true);
    ensure(i + 1, 0, true);
    ensure(i - 1, 0, false);
    for (const [k, s] of slots) {
      const pi = Number(k.split(':')[0]);
      if (Math.abs(pi - i) > 1) {
        s.tex?.dispose();
        slots.delete(k);
      }
    }
  }

  // The case file's tab, relabelled per operation.
  const cards = new Map<number, CanvasTexture>();
  function card(i: number) {
    let t = cards.get(i);
    if (!t) cards.set(i, (t = folderCard(projects[i]?.code ?? '', true)));
    return t;
  }

  /** Place a frame on the tube: fitted inside the bands the readout uses. */
  const fit = u.uFit.value as Vector4;
  let intel: { w: number; h: number } | null = null;
  function place(frame: OpsFrame | undefined) {
    const aspect = frame ? frame.w / frame.h : SCREEN_ASPECT;
    let fw = 0.9;
    let fh = (fw * SCREEN_ASPECT) / aspect;
    if (fh > 0.8) {
      fh = 0.8;
      fw = (fh * aspect) / SCREEN_ASPECT;
    }
    fit.set(1 / fw, 1 / fh, 0, 0);
    intel = frame && frame.kind !== 'screen' ? { w: fw, h: fh } : null;
  }

  // ---- What is showing, and the flick between.
  const target = { i: 0, p: 0 };
  const shown = { i: -1, f: -1 };
  const fx = { static: 0.55, roll: 0, typed: 0 };
  let busy = false;
  let tint = PHOSPHOR.clone();
  const tintTo = PHOSPHOR.clone();

  function frameFor(i: number, p: number) {
    const n = projects[i]?.frames.length ?? 0;
    return n ? Math.min(n - 1, Math.floor(p * n)) : 0;
  }

  // ---- Play: the keys, the screen, the file and the mug, and a lean toward the pointer.
  // A key press picks a frame by hand; it holds until scrolling moves on to another frame.
  let manual: { i: number; f: number; base: number } | null = null;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const press = new Map<Object3D, number>();
  const keyZ = keys[0].position.z;
  let hovered: string | null = null;
  const mugSwing = { a: 0, v: 0 };
  const mugY = mug.rotation.y;
  const ray = new Raycaster();
  const ndc = new Vector2();
  const pickable: Object3D[] = [...keys, glass, mug, desk.children.find((c) => c.userData.hit === 'file')!];

  /** Change channel (a new file) or frame (same file) once the picture is ready. */
  function flickTo(i: number, f: number) {
    const s = slots.get(keyOf(i, f));
    if (!s?.tex) return;
    if (!claimFlash()) return;
    busy = true;
    const newFile = i !== shown.i;
    onFlick?.();
    const tl = gsap.timeline({ onComplete: () => void (busy = false) });
    tl.to(fx, { static: newFile ? 1 : 0.7, duration: 0.05, ease: 'none' });
    tl.add(() => {
      shown.i = i;
      shown.f = f;
      u.uMedia.value = s.tex;
      place(projects[i].frames[f]);
      tintTo.copy(s.tint);
      u.uGain.value = s.gain;
      if (newFile) {
        folderMat.map = card(i);
        fx.typed = 0;
      }
    });
    tl.to(fx, { static: 0, duration: newFile ? 0.32 : 0.18, ease: 'power2.out' });
    if (newFile) {
      // The vertical hold catches: the picture rolls up into place.
      tl.fromTo(fx, { roll: 0.3 }, { roll: 1, duration: 0.5, ease: 'power3.out', onComplete: () => void (fx.roll = 0) }, '<');
      tl.to(fx, { typed: 1, duration: 0.55, ease: 'none' }, '<0.15');
    }
  }

  // ---- The camera: the file's establishing shot, pushing in to the screen as you read.
  let aspect = 1;
  const pos = new Vector3();
  const aim = new Vector3();
  const goalPos = new Vector3();
  const goalAim = new Vector3();
  const tmpPos = new Vector3();
  const tmpAim = new Vector3();
  const screen = new Vector3(SCR.x, SCR.y, 0);
  let wideDist = 2;
  let closeDist = 1;
  let placed = false;

  function framing() {
    const t = Math.tan(MathUtils.degToRad(camera.fov / 2)) * 2;
    // Wide: the monitor with the desk round it. Close: the screen fills most of the frame.
    wideDist = Math.max((phone ? 0.78 : 0.95) / t, (phone ? 1.05 : 1.22) / (t * aspect));
    closeDist = Math.max((SCR.h * 1.2) / t, (SCR.w * 1.22) / (t * aspect));
  }

  function shot(i: number, push: number, outPos: Vector3, outAim: Vector3) {
    const [yaw0, pitch0, lx, ly] = SHOTS[((i % SHOTS.length) + SHOTS.length) % SHOTS.length];
    // Close shots come round square to the screen, so it reads.
    const yaw = yaw0 * (1 - 0.7 * push);
    const pitch = pitch0 * (1 - 0.6 * push);
    // Phones keep the wide shot (the bay is small, and the push read as the
    // page zooming): the camera still comes round square, but barely moves in.
    const dolly = phone ? push * 0.18 : push;
    const dist = MathUtils.lerp(wideDist, closeDist, dolly);
    outAim.set(MathUtils.lerp(lx, screen.x, dolly), MathUtils.lerp(ly, screen.y, dolly), 0);
    outPos.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(outAim);
  }

  function goal() {
    const { i, p } = target;
    // In through the file as you read it, out again as the next one arrives.
    const push = MathUtils.smoothstep(p, 0, 0.82) * 0.9 * (1 - MathUtils.smoothstep(p, 0.84, 1));
    shot(i, push, goalPos, goalAim);
    if (i + 1 < projects.length) {
      const b = MathUtils.smoothstep(p, 0.84, 1);
      if (b > 0) {
        shot(i + 1, 0, tmpPos, tmpAim);
        goalPos.lerp(tmpPos, b);
        goalAim.lerp(tmpAim, b);
      }
    }
  }

  const piece: Piece = {
    el: host,
    host,
    idle: false,
    opacity: 1,
    // The lite tier (mid-range GPUs): the stage lowers the resolution, the lens drops to 2× MSAA.
    tier: (on) => post.setLite(on),
    resize(w, h) {
      aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      post.setSize(w, h);
      framing();
      placed = false;
    },
    frame(_r, dt, now) {
      const { i, p } = target;
      const auto = frameFor(i, p);
      if (manual && (manual.i !== i || manual.base !== auto)) manual = null;
      const f = manual ? manual.f : auto;
      prefetch(i, f);
      uploads.shift()?.();
      if (!busy && (i !== shown.i || f !== shown.f)) flickTo(i, f);

      // The picture drifts in slowly while a frame is up (a camera operator
      // finding the detail), scrubbed by scroll like everything else here.
      const n = projects[i]?.frames.length ?? 1;
      const within = shown.i === i ? MathUtils.clamp(p * n - shown.f, 0, 1) : 0;
      (u.uCrop.value as Vector3).set(1 + 0.05 * within, 0.012 * within, -0.008 * within);

      u.uTime.value = now % 1000;
      // Until the first picture is in, the tube shows snow: tuning in.
      u.uStatic.value = shown.i < 0 ? 0.55 : fx.static;
      u.uRoll.value = fx.roll;
      // REC blinks once a second (well under the flash limit; it is tiny).
      const rec = Math.floor(now) % 2 === 0;
      // Typed in ten steps: each step re-uploads the readout, so not every frame.
      const typed = Math.floor(fx.typed * 10) / 10;
      readout.draw(shown.i < 0 ? null : projects[shown.i], Math.max(shown.i, 0), Math.max(shown.f, 0), typed, rec, intel);

      // The screen's light on the desk follows the picture: its colour, its brightness and the static.
      tint.lerp(tintTo, 1 - Math.exp(-dt * 4));
      spill.color.copy(tint).lerp(PHOSPHOR, 0.45);
      spill.intensity = (3.2 + fx.static * 1.5) * (0.97 + 0.03 * Math.sin(now * 59));
      lampMat.color.copy(AMBER).multiplyScalar(1.4 + 0.25 * Math.sin(now * 2.1));

      goal();
      // Lean toward the pointer: a little way round the set and up or down.
      lean.x += (lean.tx - lean.x) * (1 - Math.exp(-dt * 3));
      lean.y += (lean.ty - lean.y) * (1 - Math.exp(-dt * 3));
      goalPos.sub(goalAim).applyAxisAngle(UP, lean.x * 0.14);
      goalPos.y += lean.y * 0.05 * goalPos.length();
      goalPos.add(goalAim);

      // Keys go down when pressed and come back; the hovered one sits a touch proud.
      for (const key of keys) {
        const d = press.get(key) ?? 0;
        press.set(key, d * Math.exp(-dt * 9));
        key.position.z = keyZ - 0.006 * d + (hovered === key.userData.hit ? 0.002 : 0);
      }
      // The mug rocks on its base when knocked, and settles.
      mugSwing.v += (-60 * mugSwing.a - 4 * mugSwing.v) * dt;
      mugSwing.a += mugSwing.v * dt;
      mug.rotation.z = mugSwing.a;
      mug.rotation.y = mugY + mugSwing.a * 0.5;

      if (!placed) {
        pos.copy(goalPos);
        aim.copy(goalAim);
        placed = true;
      }
      // Ease toward the scroll target, so raw touch scrolling still glides.
      const k = 1 - Math.exp(-dt * 5);
      pos.lerp(goalPos, k);
      aim.lerp(goalAim, k);
      // A held camera: a few millimetres of drift.
      camera.position.set(pos.x + Math.sin(now * 0.37) * 0.006, pos.y + Math.sin(now * 0.51 + 1) * 0.004, pos.z);
      camera.lookAt(aim);
      post.render(scene, camera, now);
    },
  };

  ensure(0, 0, true);

  return {
    /** The file being read (`index`) and how far through it (0..1). */
    set(index: number, progress: number) {
      target.i = MathUtils.clamp(index, 0, projects.length - 1);
      target.p = MathUtils.clamp(progress, 0, 1);
    },
    /**
     * Compile the shaders, then put the monitor on the stage. The compile
     * runs in parallel where the browser can, so the page never holds still for it.
     */
    /** The frame on the tube now (a key press can change it without a scroll). */
    get frame() {
      return Math.max(0, shown.f);
    },
        /** What is under a point in the monitor's frame (-1..1 each way), if anything. */
    pick(x: number, y: number): string | null {
      ray.setFromCamera(ndc.set(x, y), camera);
      for (const hit of ray.intersectObjects(pickable, true)) {
        let o: Object3D | null = hit.object;
        while (o && !o.userData.hit) o = o.parent;
        if (o) return o.userData.hit as string;
      }
      return null;
    },
    hover(name: string | null) {
      hovered = name;
    },
    lean(x: number, y: number) {
      lean.tx = MathUtils.clamp(x, -1, 1);
      lean.ty = MathUtils.clamp(y, -1, 1);
    },
    /** Act on a part: the keys and the screen work the tube; the mug rocks. */
    press(name: string) {
      const key = keys.find((k) => k.userData.hit === name);
      if (key) press.set(key, 1);
      const i = target.i;
      const n = projects[i]?.frames.length ?? 0;
      if ((name === 'prev' || name === 'next' || name === 'screen') && n > 1) {
        const cur = shown.i === i ? shown.f : frameFor(i, target.p);
        manual = { i, f: (cur + (name === 'prev' ? -1 : 1) + n) % n, base: frameFor(i, target.p) };
      } else if (name === 'hold' && !busy && shown.i >= 0) {
        gsap.fromTo(fx, { roll: 0.0001 }, { roll: 1, duration: 0.9, ease: 'power2.inOut', onComplete: () => void (fx.roll = 0) });
      } else if (name === 'static' && !busy && claimFlash()) {
        onFlick?.();
        gsap.timeline().to(fx, { static: 0.8, duration: 0.05, ease: 'none' }).to(fx, { static: 0, duration: 0.3, ease: 'power2.out' });
      } else if (name === 'mug') mugSwing.v += 1.4;
    },
    async warm() {
      folderMat.map = card(0);
      post.compile();
      await post.compileScene(scene, camera);
      await stage.settled();
      // Only now does it join the stage: its first frame finds everything ready.
      stage.add(piece);
    },
  };
}
