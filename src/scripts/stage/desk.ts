// The archive desk (/ops/): a steel government desk in the same concrete room
// and through the same lens as the TV and the Operations monitor. Nine
// drawers (four in each pedestal, one over the knee hole) hold the operations
// as hanging files; the locked ones carry a lock cylinder and tug against it.
// The field terminal on the desk reads out what is under the pointer and
// shows a file's cover when you lift it. Opening a drawer slides it out on
// its runners while the camera comes round to look down into it.
// Built from geometry and the shared procedural textures: no model files.
import {
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  BoxGeometry,
  PlaneGeometry,
  CylinderGeometry,
  LatheGeometry,
  SphereGeometry,
  TorusGeometry,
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
  BackSide,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Piece, Stage } from './stage';
import { screenMaterial } from './screen';
import { Post } from './post';
import { roomSurfaces, folderCard } from './surfaces';
import { materials } from './kit';
import { buildMonitor, SCR, GLASS_MARGIN } from './ops';
import { claimFlash } from '../motion/flick';

export interface DeskFile {
  slug: string;
  code: string;
  title: string;
  date: string;
  line: string;
  /** A 720px WebP of the cover, or '' if the file has none. */
  cover: string;
  w: number;
  h: number;
}
export interface DeskDrawer {
  no: string;
  name: string;
  about: string;
  files: DeskFile[];
}
/** Things on the desk to play with. */
export type DeskPart = 'lamp' | 'terminal' | 'mug' | 'stack';
/**
 * A drawer (`i`), or a file in it (`j`); or a part of the desk (`part`, with
 * `i` = -1); `block` is the inside of the open drawer (it stops clicks
 * reaching the drawers behind it, and does nothing itself).
 */
export interface DeskTarget {
  i: number;
  j?: number;
  part?: DeskPart;
  block?: boolean;
}

interface Options {
  /** The element the canvas fills: the desk's stage. */
  host: HTMLElement;
  drawers: DeskDrawer[];
}

// Dimensions in metres; the floor is y = 0 and the desk is centred on x = 0.
const DESK = { w: 1.56, d: 0.78, h: 0.75, top: 0.032 };
const PED = { w: 0.42, x: 0.55, y0: 0.06, y1: DESK.h - DESK.top };
const RAIL = 0.012;
const ROW_H = (PED.y1 - PED.y0 - RAIL * 5) / 4;
const CENTRE = { w: 0.6, h: 0.07 };
const FRONT = DESK.d / 2 - 0.012;
const DEPTH = 0.62;
const OPEN = { ped: 0.5, centre: 0.36 };
// How far a file lifts when pointed at: enough to see, not so far it covers the file behind.
const LIFT = { ped: 0.04, centre: 0.02 };
const MON_SCALE = 0.7;

const PHOSPHOR = new Color(0xcfe1de);

/** Where drawer `i` sits (the same order as the cabinet on the page, lib/archive.ts). */
function slot(i: number) {
  if (i >= 8) return { x: 0, y: PED.y1 - RAIL - CENTRE.h / 2, w: CENTRE.w, h: CENTRE.h, side: 0 as const, centre: true };
  const side = i % 2 ? 1 : -1;
  const row = Math.floor(i / 2);
  const top = PED.y1 - RAIL - row * (ROW_H + RAIL);
  return { x: side * PED.x, y: top - ROW_H / 2, w: PED.w - 0.024, h: ROW_H - 0.006, side: side as -1 | 1, centre: false };
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}
function tex(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The card in a drawer's label holder: its number, and its name in typewriter capitals. */
function drawerCard(no: string, name: string, locked: boolean) {
  const { c, g } = canvas(320, 96);
  const grad = g.createLinearGradient(0, 0, 0, 96);
  grad.addColorStop(0, locked ? '#d6d0bf' : '#ece6d3');
  grad.addColorStop(1, locked ? '#bdb6a3' : '#d9d1b9');
  g.fillStyle = grad;
  g.fillRect(0, 0, 320, 96);
  // Spares carry a blank card.
  if (!name) return tex(c);
  g.textBaseline = 'middle';
  g.fillStyle = '#b51a12';
  g.font = '40px "Departure Mono", monospace';
  g.fillText(no, 18, 50);
  g.fillStyle = locked ? '#6d685c' : '#1b1a16';
  let size = 24;
  const label = name.toUpperCase();
  g.font = `${size}px "Departure Mono", monospace`;
  while (g.measureText(label).width > 210 && size > 14) g.font = `${--size}px "Departure Mono", monospace`;
  g.fillText(label, 92, 51);
  return tex(c);
}

/** A hanging file's tab, with its op code. */
function tabCard(code: string) {
  const { c, g } = canvas(160, 48);
  g.fillStyle = '#d4bb88';
  g.fillRect(0, 0, 160, 48);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(0, 0, 160, 3);
  g.fillStyle = '#2a241a';
  g.font = '28px "Departure Mono", monospace';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillText(code, 80, 26);
  return tex(c);
}

/** A soft dark pool, for contact shadows under things (no shadow maps needed). */
function pool() {
  const { c, g } = canvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.9)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.5)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

/** The terminal's readout: what is under the pointer, over the picture (transparent elsewhere). */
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

  /** `top` and `bottom` are the corner lines; `body` sits in the middle (none over a picture). */
  draw(top: string, right: string, body: string[], bottom: string, cursor: boolean) {
    const key = `${top}|${right}|${body.join('/')}|${bottom}|${cursor}`;
    if (key === this.key) return;
    this.key = key;
    const g = this.g;
    const { W, H } = Readout;
    const left = 40;
    g.clearRect(0, 0, W, H);
    g.textBaseline = 'middle';
    const label = (text: string, x: number, y: number, color: string, size = 19, align: 'left' | 'right' = 'left') => {
      if (!text) return;
      g.font = `${size}px "Departure Mono", monospace`;
      let t = text;
      while (g.measureText(t).width > W - left * 2 - 80 && t.length > 4) t = t.slice(0, -2) + '…';
      const w = g.measureText(t).width;
      const x0 = align === 'left' ? x : x - w;
      g.fillStyle = 'rgba(0,0,0,0.72)';
      g.fillRect(x0 - 6, y - size * 0.7, w + 12, size * 1.4);
      g.fillStyle = color;
      g.fillText(t, x0, y + 1);
      return x0 + w;
    };
    label(top, left, 30, '#e8e6df');
    label(right, W - left, 30, '#d9a441', 19, 'right');
    const y0 = H / 2 - ((body.length - 1) * 40) / 2;
    let end = 0;
    body.forEach((line, k) => {
      end = label(line, left + 24, y0 + k * 40, k === 0 ? '#e8e6df' : '#9e9b91', k === 0 ? 30 : 22) ?? 0;
    });
    if (cursor && body.length) {
      g.fillStyle = '#e8e6df';
      g.fillRect(end + 8, y0 + (body.length - 1) * 40 - 12, 14, 24);
    }
    label(bottom, left, H - 30, '#d9a441');
    this.texture.needsUpdate = true;
  }
}

/** A steel tanker desk: the top, two pedestals of drawers, the knee hole and its panel. */
function buildDesk(steel: Material, top: Material, cavity: Material, kick: Material) {
  const parts: BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = new BoxGeometry(w, h, d);
    g.translate(x, y, z);
    parts.push(g);
  };
  const desk = new Group();
  const slab = new RoundedBoxGeometry(DESK.w, DESK.top, DESK.d, 3, 0.008);
  slab.translate(0, DESK.h - DESK.top / 2, 0);
  parts.push(slab);
  const pedH = PED.y1 - PED.y0;
  const inner: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const x = side * PED.x;
    box(0.012, pedH, DESK.d - 0.03, x - PED.w / 2 + 0.006, PED.y0 + pedH / 2, -0.005);
    box(0.012, pedH, DESK.d - 0.03, x + PED.w / 2 - 0.006, PED.y0 + pedH / 2, -0.005);
    box(PED.w, pedH, 0.012, x, PED.y0 + pedH / 2, -DESK.d / 2 + 0.02);
    // The rails between drawers.
    for (let r = 0; r <= 4; r++) box(PED.w, RAIL, 0.022, x, PED.y1 - RAIL / 2 - r * (ROW_H + RAIL), FRONT - 0.011);
    // The dark inside of the pedestal, seen through an open drawer's slot.
    const cav = new BoxGeometry(PED.w - 0.026, pedH - 0.006, DESK.d - 0.06);
    cav.translate(x, PED.y0 + pedH / 2, -0.02);
    inner.push(cav);
    const plinth = new Mesh(new BoxGeometry(PED.w - 0.03, PED.y0, DESK.d - 0.1), kick);
    plinth.position.set(x, PED.y0 / 2, -0.03);
    desk.add(plinth);
  }
  // Over the knee hole: the centre drawer's housing and the modesty panel at the back.
  const kneeW = 2 * (PED.x - PED.w / 2);
  box(kneeW, RAIL, 0.022, 0, PED.y1 - RAIL - CENTRE.h - RAIL / 2 - 0.004, FRONT - 0.011);
  box(kneeW, 0.5, 0.012, 0, DESK.h - 0.3, -DESK.d / 2 + 0.06);
  const cav = new BoxGeometry(kneeW - 0.01, CENTRE.h + 0.006, DESK.d - 0.06);
  cav.translate(0, PED.y1 - RAIL - CENTRE.h / 2, -0.02);
  inner.push(cav);
  // The rounded top has no index and the boxes do: merge them all unindexed.
  desk.add(new Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), steel));
  desk.add(new Mesh(mergeGeometries(inner), cavity));
  for (const g of [...parts, ...inner]) g.dispose();
  // A linoleum top inset into the steel.
  const lino = new Mesh(new BoxGeometry(DESK.w - 0.07, 0.003, DESK.d - 0.08), top);
  lino.position.set(0, DESK.h + 0.0015, 0);
  desk.add(lino);
  return desk;
}

export async function createDesk(stage: Stage, { host, drawers }: Options) {
  const { renderer, phone } = stage;
  const scene = new Scene();
  scene.background = new Color(0x0a0b0a);
  scene.fog = new Fog(0x050605, 3.2, 9);

  const m = materials(await roomSurfaces(phone));
  // The desk's paint: a government green-grey, satin, with a little wear in
  // its sheen (the cart steel's roughness) and the faint ripple of pressed steel.
  const paint = (color: number) =>
    new MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.35, roughnessMap: m.steel.roughnessMap, normalMap: m.alu.normalMap, normalScale: new Vector2(0.12, 0.12) });
  const steel = paint(0x323a33);
  const faceMat = paint(0x3b443c);
  const cavity = new MeshStandardMaterial({ color: 0x060706, roughness: 1, side: BackSide });
  const kick = new MeshStandardMaterial({ color: 0x0b0c0b, roughness: 0.9 });
  const lino = new MeshStandardMaterial({ color: 0x22302a, roughness: 0.62, normalMap: m.floor.normalMap, normalScale: new Vector2(0.12, 0.12) });
  const drawerInside = new MeshStandardMaterial({ color: 0x2a2f29, roughness: 0.7, metalness: 0.2 });
  const manila = new MeshStandardMaterial({ map: folderCard('', false), roughness: 0.92 });
  const rod = new MeshStandardMaterial({ color: 0x8d8a83, roughness: 0.35, metalness: 0.8 });

  scene.add(buildDesk(steel, lino, cavity, kick));

  // ---- The drawers.
  const pullGeo = (() => {
    const bar = new CylinderGeometry(0.0055, 0.0055, 0.13, 16);
    bar.rotateZ(Math.PI / 2);
    bar.translate(0, 0, 0.026);
    const legs = [-0.055, 0.055].map((x) => {
      const g = new CylinderGeometry(0.0038, 0.0038, 0.024, 10);
      g.rotateX(Math.PI / 2);
      g.translate(x, 0, 0.014);
      return g;
    });
    const out = mergeGeometries([bar, ...legs]);
    [bar, ...legs].forEach((g) => g.dispose());
    return out;
  })();
  const lockGeo = new CylinderGeometry(0.0095, 0.0095, 0.008, 24);
  lockGeo.rotateX(Math.PI / 2);
  const slotGeo = new BoxGeometry(0.0022, 0.0095, 0.002);
  const dark = new MeshBasicMaterial({ color: 0x050505 });

  interface Drawer {
    group: Group;
    face: Mesh;
    inside: Mesh;
    folders: Group[];
    s: ReturnType<typeof slot>;
    slide: number;
    rattle: number;
    locked: boolean;
    cardMat: MeshStandardMaterial;
    mid: number;
    hits: Mesh[];
  }
  // What a click can reach: the drawer faces and the parts with every drawer
  // shut; only the open drawer (its face, inside and files) while one is open.
  const faces: Object3D[] = [];
  const parts: Object3D[] = [];
  const set: Drawer[] = drawers.map((d, i) => {
    const s = slot(i);
    const group = new Group();
    group.position.set(s.x, s.y, FRONT);
    const face = new Mesh(new RoundedBoxGeometry(s.w, s.h, 0.02, 2, 0.005), faceMat);
    face.position.z = 0.01;
    face.userData.hit = { i };
    group.add(face);
    // The label holder: a chrome frame and the card in it.
    const cw = s.centre ? 0.1 : 0.13;
    const ch = cw * 0.3;
    const cx = s.centre ? -0.16 : 0;
    const cy = s.centre ? 0 : s.h * 0.2;
    const frame = new Mesh(new RoundedBoxGeometry(cw + 0.01, ch + 0.01, 0.004, 1, 0.0015), m.chrome);
    frame.position.set(cx, cy, 0.021);
    group.add(frame);
    const cardTex = drawerCard(d.no, d.name, !d.files.length);
    const cardMat = new MeshStandardMaterial({ map: cardTex, emissiveMap: cardTex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85 });
    const card = new Mesh(new PlaneGeometry(cw, ch), cardMat);
    card.position.set(cx, cy, 0.0234);
    group.add(card);
    const pull = new Mesh(pullGeo, m.chrome);
    pull.position.set(s.centre ? 0.04 : 0, s.centre ? 0 : -s.h * 0.22, 0.02);
    group.add(pull);
    if (!d.files.length) {
      const lock = new Mesh(lockGeo, m.chrome);
      lock.position.set(s.w / 2 - 0.03, s.centre ? 0 : s.h / 2 - 0.028, 0.024);
      group.add(lock);
      const key = new Mesh(slotGeo, dark);
      key.position.set(lock.position.x, lock.position.y, 0.0285);
      group.add(key);
    }
    // The drawer's body behind the face: sides, bottom and back in one mesh.
    const depth = s.centre ? DEPTH * 0.8 : DEPTH;
    const ih = s.h - 0.03;
    const walls = [
      [0.01, ih, depth, -s.w / 2 + 0.018, -0.006, -depth / 2],
      [0.01, ih, depth, s.w / 2 - 0.018, -0.006, -depth / 2],
      [s.w - 0.036, 0.008, depth, 0, -ih / 2 - 0.006, -depth / 2],
      [s.w - 0.036, ih, 0.01, 0, -0.006, -depth + 0.005],
    ].map(([w, h, dd, x, y, z]) => {
      const g = new BoxGeometry(w, h, dd);
      g.translate(x, y, z);
      return g;
    });
    const inside = new Mesh(mergeGeometries(walls), drawerInside);
    walls.forEach((g) => g.dispose());
    inside.visible = false;
    inside.userData.hit = { i, block: true };
    group.add(inside);

    // Hanging files, front to back, tabs staggered so every one shows.
    const n = d.files.length;
    const gap = n ? Math.min(0.11, (depth - 0.16) / n) : 0;
    const fw = s.w - 0.06;
    const fh = ih - 0.014;
    const hitMat = new MeshBasicMaterial({ visible: false });
    const hits: Mesh[] = [];
    const folders = d.files.map((f, j) => {
      const folder = new Group();
      folder.position.set(0, -s.h / 2 + 0.014 + fh / 2, -0.07 - j * gap);
      folder.userData.y = folder.position.y;
      const sheet = new Mesh(new BoxGeometry(fw, fh, 0.003), manila);
      folder.add(sheet);
      const tab = new Mesh(new BoxGeometry(0.08, 0.026, 0.0032), new MeshStandardMaterial({ map: tabCard(f.code), roughness: 0.9 }));
      tab.position.set([-1, 0, 1][j % 3] * (fw / 2 - 0.05), fh / 2 + 0.013, 0);
      folder.add(tab);
      const bar = new Mesh(new CylinderGeometry(0.0022, 0.0022, s.w - 0.03, 8), rod);
      bar.rotation.z = Math.PI / 2;
      bar.position.y = fh / 2 - 0.003;
      folder.add(bar);
      folder.visible = false;
      group.add(folder);
      // The file's hit area: a thin card where it rests (sheet and tab). Thin, so
      // a ray to a file further back passes over the ones in front of it (a
      // thick box reached back into the gap and caught the file in front).
      const hh = fh + 0.026;
      const hitGeo = new BoxGeometry(fw, hh, 0.006);
      hitGeo.translate(0, hh / 2, 0);
      const hit = new Mesh(hitGeo, hitMat);
      hit.position.set(0, folder.position.y - fh / 2, folder.position.z);
      hit.userData.hit = { i, j };
      hit.userData.h = hh;
      hit.visible = false;
      group.add(hit);
      hits.push(hit);
      return folder;
    });
    faces.push(face);
    scene.add(group);
    // Where the files sit, front to back: what the camera looks at when the drawer is open.
    const mid = -0.07 - ((Math.max(n, 1) - 1) * gap) / 2;
    return { group, face, inside, folders, hits, s, slide: 0, rattle: -1, locked: !n, cardMat, mid };
  });

  // ---- The terminal on the desk, its glass showing the readout (and covers).
  const { mon, lampMat, front, keys } = buildMonitor(m);
  // Here the whole terminal is one thing to press (its keys work the home page's monitor).
  for (const k of keys) delete k.userData.hit;
  mon.scale.setScalar(MON_SCALE);
  mon.position.set(-0.2, DESK.h + 0.004 + MON_SCALE * (0.28 + 0.012), 0.13);
  mon.rotation.y = 0.1;
  scene.add(mon);
  const gw = SCR.w + GLASS_MARGIN * 2;
  const gh = SCR.h + GLASS_MARGIN * 2;
  const glassGeo = new PlaneGeometry(gw, gh, 40, 30);
  const gp = glassGeo.attributes.position;
  for (let k = 0; k < gp.count; k++) {
    const u = (gp.getX(k) / gw) * 2;
    const v = (gp.getY(k) / gh) * 2;
    gp.setZ(k, 0.03 * (1 - u * u) * (1 - v * v));
  }
  glassGeo.computeVertexNormals();
  const readout = new Readout();
  const glassMat = screenMaterial(readout.texture, { w: gw, h: gh, r: SCR.r, bow: SCR.bow }, { media: true });
  const u = glassMat.uniforms;
  u.uLamp.value = 0.6;
  const glass = new Mesh(glassGeo, glassMat);
  glass.position.set(SCR.x, SCR.y, front - 0.01);
  mon.add(glass);

  // ---- On the desk: a desk lamp, a stack of case files and a mug.
  const enamel = new MeshStandardMaterial({ color: 0x31453a, roughness: 0.3, metalness: 0.15 });
  const lamp = new Group();
  lamp.position.set(0.56, DESK.h + 0.003, -0.14);
  const base = new Mesh(new CylinderGeometry(0.07, 0.082, 0.022, 40), enamel);
  base.position.y = 0.011;
  lamp.add(base);
  const stem = new Mesh(new CylinderGeometry(0.008, 0.008, 0.36, 12), m.chrome);
  stem.position.set(0, 0.2, 0);
  stem.rotation.z = 0.08;
  lamp.add(stem);
  const arm = new Mesh(new CylinderGeometry(0.007, 0.007, 0.3, 12), m.chrome);
  arm.position.set(-0.11, 0.39, 0.07);
  arm.rotation.set(0.5, 0, 1.05);
  lamp.add(arm);
  const shade = new Group();
  shade.position.set(-0.22, 0.43, 0.15);
  shade.rotation.set(0.35, 0, 0.55);
  const profile = [new Vector2(0.018, 0.06), new Vector2(0.03, 0.05), new Vector2(0.07, 0.0), new Vector2(0.105, -0.07), new Vector2(0.108, -0.074)];
  const outer = enamel.clone();
  outer.side = BackSide;
  const shadeShell = new Mesh(new LatheGeometry(profile, 40), outer);
  shade.add(shadeShell);
  // The white enamel inside, lit by the bulb.
  const glowMat = new MeshBasicMaterial({ color: new Color(1, 0.84, 0.64).multiplyScalar(0.9) });
  shade.add(new Mesh(new LatheGeometry(profile.map((p) => new Vector2(p.x - 0.003, p.y)), 40), glowMat));
  const bulbMat = new MeshBasicMaterial({ color: new Color(1, 0.86, 0.66).multiplyScalar(5) });
  const bulb = new Mesh(new SphereGeometry(0.028, 20, 14), bulbMat);
  bulb.position.y = -0.035;
  shade.add(bulb);
  const rimMat = new MeshBasicMaterial({ color: new Color(1, 0.82, 0.62).multiplyScalar(0.8) });
  const rimGlow = new Mesh(new TorusGeometry(0.106, 0.0022, 8, 48), rimMat);
  rimGlow.rotation.x = Math.PI / 2;
  rimGlow.position.y = -0.072;
  shade.add(rimGlow);
  lamp.add(shade);
  lamp.userData.hit = { i: -1, part: 'lamp' };
  scene.add(lamp);

  const stack = new Group();
  const edge = new MeshStandardMaterial({ color: 0x9c8457, roughness: 0.95 });
  const folderGeo = new BoxGeometry(0.31, 0.006, 0.235);
  const topCard = new MeshStandardMaterial({ map: folderCard('FILE 0001', true), roughness: 0.92 });
  const sheets = [-0.05, 0.12, -0.2].map((r, k) => {
    const f = new Mesh(folderGeo, [edge, edge, k === 2 ? topCard : manila, edge, edge, edge]);
    f.position.set(0, 0.003 + k * 0.0062, 0);
    f.rotation.y = r;
    stack.add(f);
    return f;
  });
  const topSheet = sheets[2];
  const topRest = { y: topSheet.position.y, ry: topSheet.rotation.y };
  stack.position.set(0.32, DESK.h + 0.003, 0.2);
  stack.userData.hit = { i: -1, part: 'stack' };
  scene.add(stack);

  const mug = new Group();
  const mugMat = new MeshStandardMaterial({ color: 0x24282a, roughness: 0.28 });
  mug.add(new Mesh(new LatheGeometry([new Vector2(0, 0), new Vector2(0.036, 0), new Vector2(0.039, 0.004), new Vector2(0.04, 0.09), new Vector2(0.036, 0.09), new Vector2(0.035, 0.012), new Vector2(0, 0.012)], 32), mugMat));
  const ear = new Mesh(new TorusGeometry(0.024, 0.006, 10, 24, Math.PI), mugMat);
  ear.rotation.z = -Math.PI / 2;
  ear.position.set(0.04, 0.046, 0);
  mug.add(ear);
  mug.position.set(-0.66, DESK.h + 0.003, 0.2);
  mug.rotation.y = 2.2;
  mug.userData.hit = { i: -1, part: 'mug' };
  scene.add(mug);
  mon.userData.hit = { i: -1, part: 'terminal' };
  parts.push(lamp, stack, mug, mon);

  // ---- The room: concrete floor and wall, contact shadows under everything.
  const floor = new Mesh(new PlaneGeometry(14, 14), m.floor);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const wall = new Mesh(new PlaneGeometry(10, 5), m.wall);
  wall.position.set(0.4, 2.2, -1.25);
  scene.add(wall);
  const shadowTex = pool();
  const shadow = (w: number, d: number, x: number, y: number, z: number, opacity: number) => {
    const s = new Mesh(new PlaneGeometry(w, d), new MeshBasicMaterial({ map: shadowTex, color: 0x000000, transparent: true, opacity, depthWrite: false }));
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, y, z);
    scene.add(s);
  };
  shadow(2.3, 1.35, 0, 0.002, 0, 0.95);
  for (const side of [-1, 1]) shadow(0.7, 1.0, side * PED.x, 0.003, 0, 0.8);
  shadow(0.62, 0.7, -0.2, DESK.h + 0.0035, -0.12, 0.7);
  shadow(0.26, 0.26, 0.56, DESK.h + 0.0035, -0.14, 0.55);
  shadow(0.42, 0.34, 0.32, DESK.h + 0.0035, 0.2, 0.35);

  // ---- Light: the desk lamp's warm pool, a cold key from the front left for
  // the drawer fronts, the screen's spill, moonlight and a rim from behind.
  const lampLight = new SpotLight(0xffd2a0, 3, 3, 0.78, 0.75, 1.5);
  lamp.updateMatrixWorld(true);
  const shadeAt = new Vector3();
  bulb.getWorldPosition(shadeAt);
  lampLight.position.copy(shadeAt);
  lampLight.target.position.set(0.1, DESK.h, 0.25);
  scene.add(lampLight, lampLight.target);
  const key = new SpotLight(0xc8d3da, 6, 9, 0.42, 0.9, 1.1);
  key.position.set(-2.1, 1.9, 2.9);
  key.target.position.set(0.05, 0.36, 0.3);
  scene.add(key, key.target);
  const keyRest = key.target.position.clone();
  const keyTo = new Vector3();
  const spill = new SpotLight(PHOSPHOR, 0, 3, 1.1, 1, 1.4);
  const screenAt = new Vector3(SCR.x, SCR.y, front + 0.06);
  mon.updateMatrixWorld(true);
  mon.localToWorld(screenAt);
  spill.position.copy(screenAt);
  spill.target.position.set(-0.1, DESK.h, 0.9);
  scene.add(spill, spill.target);
  const rim = new DirectionalLight(0x9fb4c0, 0.45);
  rim.position.set(1.6, 1.8, -2);
  scene.add(rim);
  const moon = new DirectionalLight(0x9fb2c4, 0.2);
  moon.position.set(2.2, 1.2, 2.4);
  scene.add(moon);
  scene.add(new HemisphereLight(0x6f7c7c, 0x050505, 0.12));

  const camera = new PerspectiveCamera(30, 1, 0.02, 30);
  const post = new Post(renderer, { samples: phone ? 2 : 4 });
  post.composite.uniforms.uExposure.value = 1.05;

  // ---- The screen: covers load when a file is first lifted.
  const covers = new Map<string, { tex: Texture; gain: number; tint: Color } | 'loading'>();
  function cover(f: DeskFile) {
    const have = covers.get(f.slug);
    if (have || !f.cover) return have === 'loading' ? null : (have ?? null);
    covers.set(f.slug, 'loading');
    const img = new Image();
    img.decoding = 'async';
    img.src = f.cover;
    img
      .decode()
      .then(() => {
        const t = new Texture(img);
        t.colorSpace = SRGBColorSpace;
        t.minFilter = LinearMipmapLinearFilter;
        t.magFilter = LinearFilter;
        t.anisotropy = 4;
        t.needsUpdate = true;
        renderer.initTexture(t);
        const { g } = canvas(1, 1);
        g.drawImage(img, 0, 0, 1, 1);
        const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
        const tint = new Color().setRGB(r / 255, gg / 255, b / 255, SRGBColorSpace);
        const lum = 0.2126 * tint.r + 0.7152 * tint.g + 0.0722 * tint.b;
        covers.set(f.slug, { tex: t, tint, gain: 0.78 * MathUtils.clamp(Math.pow(0.25 / Math.max(lum, 0.01), 0.35), 0.7, 1.35) });
      })
      .catch(() => covers.delete(f.slug));
    return null;
  }
  const fit = u.uFit.value as Vector4;
  function place(f: DeskFile) {
    const aspect = f.w / f.h;
    const sa = SCR.w / SCR.h;
    let fw = 0.9;
    let fh = (fw * sa) / aspect;
    if (fh > 0.8) {
      fh = 0.8;
      fw = (fh * aspect) / sa;
    }
    fit.set(1 / fw, 1 / fh, 0, 0);
  }

  // ---- State.
  let hovered: DeskTarget | null = null;
  let opened = -1;
  let shownKey = '';
  let fx = 0; // static on the tube, 0..1
  const tint = PHOSPHOR.clone();
  const tintTo = PHOSPHOR.clone();
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const lift = new Map<Group, number>();
  const total = drawers.reduce((n, d) => n + d.files.length, 0);
  const inUse = drawers.filter((d) => d.files.length).length;
  const pad = (n: number) => String(n).padStart(2, '0');
  // Play: the lamp's switch (with the filament catching), the terminal's
  // channel, the mug rocking, the top case file lifting, and looking round.
  const play = { lamp: 1, lampOn: true, catchT: -1, channel: 0, mugA: 0, mugV: 0, fileY: 0, fileV: 0, orbit: 0, orbitTo: 0, dragging: false };
  const mugY = mug.rotation.y;
  const glowRest = glowMat.color.clone();
  const rimRest = rimMat.color.clone();
  const bulbRest = bulbMat.color.clone();
  const inUseList = drawers.flatMap((d) => (d.files.length ? [`${d.no}  ${d.name.toUpperCase()}  ${pad(d.files.length)}`] : []));

  function screen(now: number) {
    const cursor = Math.floor(now * 1.6) % 2 === 0;
    // Parts and the inside of the open drawer say nothing on the screen.
    const h = hovered && hovered.i >= 0 && !hovered.block ? hovered : null;
    const t = h ?? (opened >= 0 ? { i: opened } : null);
    const d = t ? drawers[t.i] : null;
    const f = t && t.j !== undefined && d ? d.files[t.j] : null;
    const c = f ? cover(f) : null;
    const key = f ? `f:${f.slug}:${!!c}` : d ? `d:${t!.i}` : `idle:${play.channel}`;
    if (key !== shownKey) {
      // A short static burst on each change, through the site's flash limiter.
      if (shownKey && claimFlash()) fx = 0.55;
      shownKey = key;
      if (f && c && typeof c === 'object') {
        u.uMedia.value = c.tex;
        place(f);
        u.uGain.value = c.gain;
        tintTo.copy(c.tint);
      } else {
        u.uMedia.value = null;
        u.uGain.value = 0.9;
        tintTo.copy(PHOSPHOR);
      }
    }
    if (f) readout.draw(`${f.code} // ${f.title.toUpperCase()}`, `DRAWER ${d!.no}`, c ? [] : [f.title.toUpperCase(), f.date.toUpperCase()], f.date.toUpperCase(), false);
    else if (d) {
      const n = d.files.length;
      const name = d.name.toUpperCase();
      const body = n
        ? opened === t!.i
          ? [`DRAWER ${d.no} OPEN`, ...d.files.slice(0, 4).map((x) => `${x.code}  ${x.title.toUpperCase()}`)]
          : [name, `${pad(n)} FILE${n === 1 ? '' : 'S'} ON RECORD`]
        : d.name
          ? [name, 'LOCKED · NOTHING FILED']
          : ['LOCKED'];
      readout.draw(`ARCHIVE // DRAWER ${d.no}`, n ? 'IN USE' : 'LOCKED', body, 'FILE 0001', n > 0 && opened !== t!.i && cursor);
    } else if (play.channel === 1) readout.draw('ARCHIVE // INDEX', 'CH 02', ['DRAWERS IN USE', ...inUseList], 'AGENTH1TMAN', false);
    else if (play.channel === 2) readout.draw('', 'CH 03', [], 'NO SIGNAL', false);
    else readout.draw('ARCHIVE // FILE 0001', 'CH 01', [`${pad(total)} FILES ON RECORD`, `${pad(inUse)} OF ${pad(drawers.length)} DRAWERS IN USE`, 'SELECT A DRAWER'], 'AGENTH1TMAN', cursor);
  }

  // ---- The camera: the whole desk, or looking down into the open drawer.
  let aspect = 1;
  const pos = new Vector3();
  const aim = new Vector3();
  const goalPos = new Vector3();
  const goalAim = new Vector3();
  let placed = false;
  const tanH = () => Math.tan(MathUtils.degToRad(camera.fov / 2));
  /** How far right of centre the subject sits (in view widths ±1): wide screens leave the left for the title. */
  const shift = () => (aspect >= 1.25 ? 0.28 : 0);

  function goal() {
    const t = tanH();
    const c = shift();
    let yaw: number, pitch: number, dist: number;
    if (opened >= 0) {
      const { s, mid } = set[opened];
      const o = s.centre ? OPEN.centre : OPEN.ped;
      goalAim.set(s.x, s.y, FRONT + o + mid);
      yaw = -0.12 * (s.side || -1);
      pitch = 0.82;
      // The drawer's inside fills most of the frame (phones: its width, with
      // room at the top of the frame for the docked label).
      dist = aspect < 1 ? 0.46 / (t * aspect) : Math.max(0.5 / t, 0.62 / (t * aspect * (1 - c)));
      if (aspect < 1) goalAim.y += 0.05;
    } else {
      goalAim.set(0.02, 0.56, 0.05);
      yaw = -0.24;
      pitch = 0.2;
      dist = aspect < 1 ? 0.98 / (t * aspect) : Math.max(0.86 / t, 1.16 / (t * aspect * (1 - c * 1.1)));
    }
    // Wide screens: the subject sits right of centre.
    const hw = dist * t * aspect;
    const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    goalAim.addScaledVector(right, -c * hw);
    // Lean toward the pointer: a little way round, a little up or down.
    yaw += lean.x * 0.08 + (opened >= 0 ? 0 : play.orbit);
    pitch += lean.y * 0.04;
    goalPos.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(goalAim);
  }

  const ray = new Raycaster();
  const ndc = new Vector2();
  const tmp = new Vector3();
  let opacity = 0;

  const piece: Piece = {
    el: host,
    host,
    idle: false,
    get opacity() {
      return opacity;
    },
    tier: (on) => post.setLite(on),
    resize(w, h) {
      aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      post.setSize(w, h);
      placed = false;
    },
    frame(_r, dt, now) {
      // Drawers slide on their runners: out when open, a touch when hovered.
      for (const [k, d] of set.entries()) {
        const want = k === opened ? (d.s.centre ? OPEN.centre : OPEN.ped) : hovered && hovered.i === k && hovered.j === undefined && !d.locked ? 0.024 : 0;
        const rate = k === opened || d.slide > 0.05 ? 6.5 : 14;
        d.slide += (want - d.slide) * (1 - Math.exp(-dt * rate));
        let z = d.slide;
        let tilt = 0;
        if (d.rattle >= 0) {
          d.rattle += dt;
          const e = Math.exp(-d.rattle * 9);
          z += Math.abs(Math.sin(d.rattle * 52)) * 0.007 * e;
          tilt = Math.sin(d.rattle * 47) * 0.006 * e;
          if (d.rattle > 0.5) d.rattle = -1;
        }
        d.group.position.z = FRONT + z;
        d.group.rotation.z = tilt;
        d.inside.visible = d.slide > 0.004;
        const show = d.slide > 0.05;
        for (const [j, folder] of d.folders.entries()) {
          folder.visible = show;
          d.hits[j].visible = show;
          if (!show) continue;
          const up = hovered && hovered.i === k && hovered.j === j ? 1 : 0;
          // The lifted file's hit area grows to cover it where it now is, and no further.
          d.hits[j].scale.y = 1 + (up * (d.s.centre ? LIFT.centre : LIFT.ped)) / d.hits[j].userData.h;
          const l = (lift.get(folder) ?? 0) + (up - (lift.get(folder) ?? 0)) * (1 - Math.exp(-dt * 12));
          lift.set(folder, l);
          folder.position.y = folder.userData.y + l * (d.s.centre ? LIFT.centre : LIFT.ped);
          folder.rotation.x = -0.06 * l;
        }
        // The hovered drawer's card lights up a little.
        const glow = hovered && hovered.i === k ? 0.28 : 0;
        d.cardMat.emissiveIntensity += (glow - d.cardMat.emissiveIntensity) * (1 - Math.exp(-dt * 10));
      }

      // The cold key swings onto the open drawer's files.
      if (opened >= 0) {
        const d = set[opened];
        keyTo.set(d.s.x, d.s.y, FRONT + (d.s.centre ? OPEN.centre : OPEN.ped) + d.mid);
      } else keyTo.copy(keyRest);
      key.target.position.lerp(keyTo, 1 - Math.exp(-dt * 3));
      key.intensity += ((opened >= 0 ? 8 : 6) - key.intensity) * (1 - Math.exp(-dt * 3));

      // The lamp: off fades in a blink; on, the filament catches twice first.
      let want = play.lampOn ? 1 : 0;
      if (play.catchT >= 0) {
        play.catchT += dt;
        const c = play.catchT;
        want = c < 0.05 || (c > 0.12 && c < 0.17) || c > 0.3 ? 1 : 0.06;
        if (c > 0.5) play.catchT = -1;
      }
      play.lamp += (want - play.lamp) * (1 - Math.exp(-dt * (play.catchT >= 0 ? 60 : 14)));
      const lv = play.lamp;
      lampLight.intensity = 3 * lv;
      glowMat.color.copy(glowRest).multiplyScalar(0.12 + 0.88 * lv);
      rimMat.color.copy(rimRest).multiplyScalar(0.1 + 0.9 * lv);
      bulbMat.color.copy(bulbRest).multiplyScalar(0.06 + 0.94 * lv);
      u.uLamp.value = 0.6 * lv;
      // The mug rocks on its base, the top file drops back, the view springs back after a drag.
      play.mugV += (-60 * play.mugA - 4 * play.mugV) * dt;
      play.mugA += play.mugV * dt;
      mug.rotation.z = play.mugA;
      mug.rotation.y = mugY + play.mugA * 0.5;
      play.fileV += (-80 * play.fileY - 9 * play.fileV) * dt;
      play.fileY += play.fileV * dt;
      topSheet.position.y = topRest.y + Math.max(0, play.fileY) * 0.06;
      topSheet.rotation.y = topRest.ry + play.fileY * 0.25;
      topSheet.rotation.x = -play.fileY * 0.2;
      play.orbit += (play.orbitTo - play.orbit) * (1 - Math.exp(-dt * (play.dragging ? 16 : 3.5)));

      screen(now);
      if (play.channel === 2 && !hovered && opened < 0) fx = Math.max(fx, 0.5);
      fx *= Math.exp(-dt * 9);
      u.uStatic.value = fx;
      u.uTime.value = now % 1000;
      tint.lerp(tintTo, 1 - Math.exp(-dt * 4));
      spill.color.copy(tint).lerp(PHOSPHOR, 0.45);
      spill.intensity = (2.4 + fx * 1.5) * (0.97 + 0.03 * Math.sin(now * 59));
      lampMat.color.setRGB(0.85, 0.64, 0.26).multiplyScalar(1.4 + 0.25 * Math.sin(now * 2.1));

      lean.x += (lean.tx - lean.x) * (1 - Math.exp(-dt * 3));
      lean.y += (lean.ty - lean.y) * (1 - Math.exp(-dt * 3));
      goal();
      if (!placed) {
        pos.copy(goalPos);
        aim.copy(goalAim);
        placed = true;
      }
      const k = 1 - Math.exp(-dt * 3.4);
      pos.lerp(goalPos, k);
      aim.lerp(goalAim, k);
      camera.position.set(pos.x + Math.sin(now * 0.37) * 0.005, pos.y + Math.sin(now * 0.51 + 1) * 0.003, pos.z);
      camera.lookAt(aim);
      post.render(scene, camera, now);
    },
  };

  /** What is under a point of the stage (-1..1 each way). */
  function pick(x: number, y: number): DeskTarget | null {
    ray.setFromCamera(ndc.set(x, y), camera);
    const open = set[opened];
    const reach = open ? [open.face, open.inside, ...open.hits] : [...faces, ...parts];
    for (const hit of ray.intersectObjects(reach, true)) {
      let o: Object3D | null = hit.object;
      let seen = true;
      for (let p: Object3D | null = o; p; p = p.parent) if (!p.visible) seen = false;
      if (!seen) continue;
      while (o && !o.userData.hit) o = o.parent;
      if (o) return { ...(o.userData.hit as DeskTarget) };
    }
    return null;
  }

  return {
    pick,
    hover(t: DeskTarget | null) {
      hovered = t;
    },
    /** Open drawer `i` (-1 closes it). `instant` puts it there without the slide (taking over from the cabinet). */
    open(i: number, instant = false) {
      opened = i;
      if (instant && i >= 0) set[i].slide = set[i].s.centre ? OPEN.centre : OPEN.ped;
      if (instant) placed = false;
    },
    get lampOn() {
      return play.lampOn;
    },
    /** Work a part of the desk. Returns the lamp's new state for the lamp. */
    press(part: DeskPart) {
      if (part === 'lamp') {
        play.lampOn = !play.lampOn;
        play.catchT = play.lampOn ? 0 : -1;
        return play.lampOn;
      }
      if (part === 'terminal') {
        play.channel = (play.channel + 1) % 3;
        if (claimFlash()) fx = 0.8;
      } else if (part === 'mug') play.mugV += 1.4;
      else if (part === 'stack') play.fileV += 2.2;
      return true;
    },
    /** Look round the desk while dragging (`turn` in radians), or let go (null): it springs back. */
    drag(turn: number | null) {
      play.dragging = turn !== null;
      play.orbitTo = turn === null ? 0 : MathUtils.clamp(turn, -0.6, 0.6);
    },
    rattle(i: number) {
      if (set[i]) set[i].rattle = 0;
    },
    lean(x: number, y: number) {
      lean.tx = MathUtils.clamp(x, -1, 1);
      lean.ty = MathUtils.clamp(y, -1, 1);
    },
    /** Where the label should point for `t`, in the stage's own pixels, and which side has room. */
    anchor(t: DeskTarget) {
      const d = set[t.i];
      if (!d) return null;
      if (t.j !== undefined) {
        const folder = d.folders[t.j];
        if (!folder) return null;
        tmp.set(0, d.s.h / 2, 0);
        folder.localToWorld(tmp);
      } else if (d.s.centre) {
        tmp.set(0, d.s.h / 2, 0.02);
        d.group.localToWorld(tmp);
      } else {
        tmp.set((d.s.side * d.s.w) / 2, 0, 0.02);
        d.group.localToWorld(tmp);
      }
      tmp.project(camera);
      const W = host.clientWidth;
      const H = host.clientHeight;
      const side: 'left' | 'right' | 'up' = t.j !== undefined ? (d.s.side > 0 ? 'right' : 'left') : d.s.centre ? 'up' : d.s.side > 0 ? 'right' : 'left';
      return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, side };
    },
    /** Camera numbers, for the tests. */
    debug: () => ({ hovered: hovered && `${hovered.i}:${hovered.j ?? ''}${hovered.part ?? ''}`, pos: pos.toArray(), aim: aim.toArray(), goalAim: goalAim.toArray(), aspect, opened, slide: set.map((d) => +d.slide.toFixed(3)), size: [host.clientWidth, host.clientHeight] }),
    /** The middle of a drawer's face or a file's tab, in stage pixels (for the tests). */
    centre(t: DeskTarget) {
      if (t.part) {
        ({ lamp: shade, terminal: mon, mug, stack } as Record<DeskPart, Object3D>)[t.part].getWorldPosition(tmp);
        tmp.project(camera);
        return [(tmp.x * 0.5 + 0.5) * host.clientWidth, (-tmp.y * 0.5 + 0.5) * host.clientHeight];
      }
      const d = set[t.i];
      if (!d) return null;
      if (t.j !== undefined) {
        const folder = d.folders[t.j];
        if (!folder?.visible) return null;
        tmp.set(folder.children[1].position.x, d.s.h / 2 - 0.02, 0);
        folder.localToWorld(tmp);
      } else {
        tmp.set(0, -d.s.h * 0.3, 0.02);
        d.group.localToWorld(tmp);
      }
      tmp.project(camera);
      return [(tmp.x * 0.5 + 0.5) * host.clientWidth, (-tmp.y * 0.5 + 0.5) * host.clientHeight];
    },
    /** Fade the desk in (it has been drawing unseen while the probe ran). */
    reveal() {
      const t0 = performance.now();
      const step = () => {
        opacity = Math.min(1, (performance.now() - t0) / 500);
        if (opacity < 1) requestAnimationFrame(step);
      };
      step();
    },
    /** Compile the shaders, then join the stage (drawing, but unseen, until reveal()). */
    async warm() {
      post.compile();
      goal();
      camera.position.copy(goalPos);
      camera.lookAt(goalAim);
      // Compile what only shows with a drawer open too, so the first open doesn't stall.
      const hidden = set.flatMap((d) => [d.inside, ...d.folders]);
      hidden.forEach((o) => (o.visible = true));
      await post.compileScene(scene, camera);
      hidden.forEach((o) => (o.visible = false));
      // And send the tabs' textures to the GPU now rather than on that first frame.
      for (const d of set)
        for (const folder of d.folders)
          folder.traverse((o) => {
            const map = ((o as Mesh).material as MeshStandardMaterial | undefined)?.map;
            if (map) renderer.initTexture(map);
          });
      await stage.settled();
      stage.add(piece);
    },
  };
}
