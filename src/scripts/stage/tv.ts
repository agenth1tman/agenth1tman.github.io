// Set piece #1 (PRD §5.1): an original 1960s-style CRT set on a steel AV cart in
// a concrete room, under one hanging lamp. Lit by the lamp and its own screen,
// seen through a lens (post.ts). Everything is built here from geometry and
// procedural textures (textures.ts): no model or image files to download.
import {
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  Points,
  Shape,
  Path,
  ExtrudeGeometry,
  CylinderGeometry,
  LatheGeometry,
  PlaneGeometry,
  BoxGeometry,
  SphereGeometry,
  ConeGeometry,
  TubeGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  CatmullRomCurve3,
  MeshStandardMaterial,
  MeshBasicMaterial,
  ShaderMaterial,
  SpotLight,
  PointLight,
  DirectionalLight,
  HemisphereLight,
  Color,
  Vector2,
  Vector3,
  Fog,
  CubeTexture,
  MeshPhongMaterial,
  MixOperation,
  SRGBColorSpace,
  MathUtils,
  Raycaster,
  PCFShadowMap,
  AdditiveBlending,
  BackSide,
  DoubleSide,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import { gsap } from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Piece, Stage } from './stage';
import { ScreenPicture, screenMaterial, CHANNELS, type OpLine } from './screen';
import { Post } from './post';
import { rng } from './textures';
import { roomSurfaces, folderCard } from './surfaces';

// Dimensions in metres.
const CAB = { w: 1.04, h: 0.8, d: 0.5 };
const HOLE = { x: -0.1, y: 0.015, w: 0.64, h: 0.5, r: 0.085, bow: 0.012 };
const GLASS_MARGIN = 0.012;
const FLOOR_Y = -1.18;
const CART_TOP = -CAB.h / 2 - 0.012;
// The lamp hangs over the set, so the TV sits inside its cone of light.
const LAMP = new Vector3(-0.08, 1.22, -0.12);
const LAMP_ANGLE = 0.44;

const WARM = new Color(1, 0.79, 0.55);
const PHOSPHOR = 0xcfe1de;

/** The state the power-on, the dive and the visitor's play drive. */
export interface TvState {
  channel: number;
  roll: number;
  line: number;
  open: number;
  on: number;
  static: number;
  typed: number;
  cursor: boolean;
  dive: number;
  led: number;
}

/** A "TV-shaped" outline: a rounded rectangle whose sides bow out slightly. */
function tvPath<T extends Path>(path: T, cx: number, cy: number, w: number, h: number, r: number, bow = 0): T {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const y0 = cy - h / 2;
  const y1 = cy + h / 2;
  path.moveTo(x0 + r, y0);
  path.quadraticCurveTo(cx, y0 - bow * 2, x1 - r, y0);
  path.quadraticCurveTo(x1, y0, x1, y0 + r);
  path.quadraticCurveTo(x1 + bow * 2, cy, x1, y1 - r);
  path.quadraticCurveTo(x1, y1, x1 - r, y1);
  path.quadraticCurveTo(cx, y1 + bow * 2, x0 + r, y1);
  path.quadraticCurveTo(x0, y1, x0, y1 - r);
  path.quadraticCurveTo(x0 - bow * 2, cy, x0, y0 + r);
  path.quadraticCurveTo(x0, y0, x0 + r, y0);
  return path;
}

function shadowed<T extends Object3D>(o: T, cast = true, receive = true): T {
  o.traverse((c) => {
    c.castShadow = cast;
    c.receiveShadow = receive;
  });
  return o;
}

/** A knurled bakelite dial: a cylinder with fine ridges round its edge. */
function knurledKnob(radius: number, depth: number) {
  const geo = new CylinderGeometry(radius * 0.94, radius, depth, 96, 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < radius * 0.5) continue;
    const a = Math.atan2(z, x);
    const k = 1 + 0.045 * Math.pow(Math.abs(Math.cos(a * 18)), 0.6);
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, depth / 2);
  return geo;
}

/**
 * Reflections for the chrome: a tiny hand-drawn cube of the room (the lamp
 * above, the window to the right, the dark floor). Phong reads a cube map
 * directly, so this needs none of the PMREM pre-filtering that would otherwise
 * stall the main thread for half a second while the gate is open.
 */
function reflections() {
  const face = (draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d')!;
    g.fillStyle = '#050505';
    g.fillRect(0, 0, 32, 32);
    draw(g);
    return c;
  };
  const glow = (g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
  };
  const cube = new CubeTexture([
    face((g) => glow(g, 16, 14, 13, 'rgba(120,140,165,0.9)')), // +x: the window
    face(() => {}), // -x
    face((g) => glow(g, 13, 18, 12, 'rgba(255,214,160,1)')), // +y: the lamp
    face((g) => {
      g.fillStyle = '#0e0e0d';
      g.fillRect(0, 0, 32, 32);
    }), // -y: the floor
    face((g) => glow(g, 16, 18, 18, 'rgba(40,46,48,1)')), // +z: the room behind the camera
    face(() => {}), // -z
  ]);
  cube.colorSpace = SRGBColorSpace;
  cube.needsUpdate = true;
  return cube;
}

function materials(t: Awaited<ReturnType<typeof roomSurfaces>>) {
  const { walnut: wood, floor, wall, steel, cloth: weave, alu } = t;
  for (const s of [floor, wall]) for (const tex of [s.map, s.normalMap, s.orm]) tex.repeat.set(3, 3);
  const env = reflections();

  return {
    // Lacquered walnut. A clearcoat (MeshPhysicalMaterial) took Chrome over two
    // seconds to compile on the page's thread; a slightly glossier standard
    // material reads the same at this distance.
    walnut: new MeshStandardMaterial({
      map: wood.map,
      normalMap: wood.normalMap,
      roughnessMap: wood.orm,
      normalScale: new Vector2(0.18, 0.18),
      color: 0xd9c4b0,
      roughness: 0.8,
    }),
    fascia: new MeshStandardMaterial({ color: 0x171816, roughness: 0.48, metalness: 0.25, normalMap: alu.normalMap, normalScale: new Vector2(0.3, 0.3) }),
    alu: new MeshStandardMaterial({ map: alu.map, roughnessMap: alu.orm, normalMap: alu.normalMap, color: 0x8f8c86, metalness: 0.35 }),
    chrome: new MeshPhongMaterial({ color: 0x1c1c1b, specular: 0xe8e6df, shininess: 90, envMap: env, combine: MixOperation, reflectivity: 0.85 }),
    bakelite: new MeshStandardMaterial({ color: 0x0b0b0a, roughness: 0.32 }),
    housing: new MeshStandardMaterial({ color: 0x121311, roughness: 0.62, normalMap: floor.normalMap, normalScale: new Vector2(0.15, 0.15) }),
    cloth: new MeshStandardMaterial({ map: weave.map, normalMap: weave.normalMap, roughness: 0.95, color: 0xb9ac98 }),
    steel: new MeshStandardMaterial({
      map: steel.map,
      normalMap: steel.normalMap,
      roughnessMap: steel.orm,
      metalnessMap: steel.orm,
      normalScale: new Vector2(0.6, 0.6),
    }),
    rubber: new MeshStandardMaterial({ color: 0x0d0d0d, roughness: 0.55 }),
    radio: new MeshStandardMaterial({ color: 0x4a5340, roughness: 0.55, normalMap: alu.normalMap, normalScale: new Vector2(0.2, 0.2) }),
    floor: new MeshStandardMaterial({ map: floor.map, normalMap: floor.normalMap, roughnessMap: floor.orm, color: 0x7d7a74 }),
    wall: new MeshStandardMaterial({
      map: wall.map,
      normalMap: wall.normalMap,
      roughnessMap: wall.orm,
      color: 0xbdbdb6,
      // Moonlight through a blind, to the left of the set.
      lightMap: t.blinds,
      lightMapIntensity: 8,
    }),
  };
}

type Mats = ReturnType<typeof materials>;

function buildSet(m: Mats) {
  const tv = new Group();
  const dials: Group[] = [];

  // The cabinet: walnut, rounded at the front corners, edges eased.
  const body = tvPath(new Shape(), 0, 0, CAB.w - 0.04, CAB.h - 0.04, 0.05);
  const bodyGeo = new ExtrudeGeometry(body, { depth: CAB.d - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 6, curveSegments: 16 });
  bodyGeo.translate(0, 0, -CAB.d + 0.02);
  tv.add(new Mesh(bodyGeo, m.walnut));

  // The front: a dark fascia with the screen opening, and a chrome lip round it.
  const fascia = tvPath(new Shape(), 0, 0, CAB.w - 0.08, CAB.h - 0.08, 0.03);
  fascia.holes.push(tvPath(new Path(), HOLE.x, HOLE.y, HOLE.w, HOLE.h, HOLE.r, HOLE.bow));
  const fasciaGeo = new ExtrudeGeometry(fascia, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 20 });
  tv.add(new Mesh(fasciaGeo, m.fascia));
  const FRONT = 0.02;

  const lip = tvPath(new Shape(), HOLE.x, HOLE.y, HOLE.w + 0.034, HOLE.h + 0.034, HOLE.r + 0.017, HOLE.bow);
  lip.holes.push(tvPath(new Path(), HOLE.x, HOLE.y, HOLE.w - 0.004, HOLE.h - 0.004, HOLE.r - 0.002, HOLE.bow));
  const lipGeo = new ExtrudeGeometry(lip, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.005, bevelSegments: 4, curveSegments: 24 });
  lipGeo.translate(0, 0, FRONT - 0.002);
  tv.add(new Mesh(lipGeo, m.chrome));

  // A blank chrome badge under the screen.
  const badge = new Mesh(
    new ExtrudeGeometry(tvPath(new Shape(), 0, 0, 0.1, 0.02, 0.008), { depth: 0.003, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }),
    m.chrome,
  );
  badge.position.set(HOLE.x, -0.312, FRONT);
  tv.add(badge);

  // The control column: a brushed plate with two knurled dials on chrome
  // skirts, the speaker behind chrome bars, and the power lamp.
  const plate = new Mesh(
    new ExtrudeGeometry(tvPath(new Shape(), 0.372, 0, 0.17, 0.66, 0.02), { depth: 0.005, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }),
    m.alu,
  );
  plate.position.z = FRONT;
  tv.add(plate);
  const PLATE = FRONT + 0.009;

  const skirtGeo = new LatheGeometry(
    [new Vector2(0, 0), new Vector2(0.056, 0), new Vector2(0.058, 0.003), new Vector2(0.05, 0.012), new Vector2(0, 0.013)],
    64,
  );
  skirtGeo.rotateX(Math.PI / 2);
  const knobGeo = knurledKnob(0.036, 0.045);
  const capGeo = new CylinderGeometry(0.03, 0.03, 0.002, 48);
  capGeo.rotateX(Math.PI / 2);
  const tickGeo = new BoxGeometry(0.004, 0.022, 0.002);
  for (const [y, turn] of [
    [0.2, -0.7],
    [0.02, 1.1],
  ] as const) {
    const dial = new Group();
    dials.push(dial);
    dial.add(new Mesh(skirtGeo, m.chrome));
    const knob = new Mesh(knobGeo, m.bakelite);
    knob.position.z = 0.01;
    dial.add(knob);
    const cap = new Mesh(capGeo, m.chrome);
    cap.position.z = 0.056;
    dial.add(cap);
    const tick = new Mesh(tickGeo, m.bakelite);
    tick.position.set(0, 0.014, 0.058);
    dial.add(tick);
    dial.position.set(0.372, y, PLATE);
    dial.rotation.z = turn;
    tv.add(dial);
  }

  const speaker = new Mesh(new PlaneGeometry(0.13, 0.2), m.cloth);
  speaker.position.set(0.372, -0.175, PLATE + 0.001);
  tv.add(speaker);
  const barGeo = new CylinderGeometry(0.0025, 0.0025, 0.13, 8);
  barGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const bar = new Mesh(barGeo, m.chrome);
    bar.position.set(0.372, -0.095 - i * 0.04, PLATE + 0.004);
    tv.add(bar);
  }

  // The power lamp.
  const power = new Group();
  const ledMat = new MeshBasicMaterial({ color: 0x1a0503 });
  const led = new Mesh(new SphereGeometry(0.006, 20, 10), ledMat);
  led.position.set(0.028, 0, 0.001);
  power.add(led);
  const bezel = new Mesh(new CylinderGeometry(0.013, 0.013, 0.004, 32), m.chrome);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.set(0.028, 0, 0);
  power.add(bezel);
  power.position.set(0.372, -0.31, PLATE);
  tv.add(power);

  // The tube's housing tapering away behind: the part that says "CRT".
  const back = new CylinderGeometry(0.6, 1, 1, 4, 1);
  back.rotateY(Math.PI / 4);
  back.rotateX(-Math.PI / 2);
  back.scale(0.9 / 1.414, 0.68 / 1.414, 0.34);
  back.translate(0, 0.02, -CAB.d - 0.17);
  tv.add(new Mesh(back.toNonIndexed(), m.housing));
  back.dispose();

  // Rubber feet.
  const footGeo = new CylinderGeometry(0.02, 0.024, 0.012, 20);
  for (const x of [-0.42, 0.42])
    for (const z of [-0.06, -0.42]) {
      const foot = new Mesh(footGeo, m.rubber);
      foot.position.set(x, -CAB.h / 2 - 0.006, z);
      tv.add(foot);
    }

  // Rabbit ears: telescoping chrome rods on a domed base.
  const base = new Group();
  base.add(new Mesh(new SphereGeometry(0.055, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), m.bakelite));
  base.add(new Mesh(new CylinderGeometry(0.062, 0.062, 0.008, 40), m.chrome));
  base.position.set(0.1, CAB.h / 2, -0.3);
  tv.add(base);
  const segs = [
    [0.0055, 0.2],
    [0.0042, 0.18],
    [0.0032, 0.16],
  ];
  for (const side of [-1, 1]) {
    const rod = new Group();
    let y = 0;
    for (const [r, len] of segs) {
      const s = new Mesh(new CylinderGeometry(r, r, len, 12), m.chrome);
      s.position.y = y + len / 2;
      rod.add(s);
      const collar = new Mesh(new CylinderGeometry(r * 1.5, r * 1.5, 0.008, 12), m.chrome);
      collar.position.y = y + len;
      rod.add(collar);
      y += len - 0.01;
    }
    const tip = new Mesh(new SphereGeometry(0.009, 16, 10), m.chrome);
    tip.position.y = y + 0.01;
    rod.add(tip);
    rod.position.set(0.1, CAB.h / 2 + 0.04, -0.3);
    rod.rotation.set(-0.2, side * 0.2, -side * (side < 0 ? 0.52 : 0.38));
    tv.add(rod);
  }

  shadowed(tv);
  return { tv, ledMat, front: FRONT, dials };
}

/** A school AV cart: steel trays with a lip, tube legs, casters. */
function buildCart(m: Mats) {
  const cart = new Group();
  const w = 1.2;
  const d = 0.64;
  const zc = -0.24;
  const tray = (y: number) => {
    const t = new Group();
    t.add(new Mesh(new BoxGeometry(w, 0.018, d), m.steel));
    for (const [sx, sz, px, pz] of [
      [w, 0.012, 0, d / 2],
      [w, 0.012, 0, -d / 2],
      [0.012, d, w / 2, 0],
      [0.012, d, -w / 2, 0],
    ]) {
      const lip = new Mesh(new BoxGeometry(sx, 0.03, sz), m.steel);
      lip.position.set(px, 0.006, pz);
      t.add(lip);
    }
    t.position.set(0, y, zc);
    return t;
  };
  cart.add(tray(CART_TOP - 0.009));
  const SHELF = FLOOR_Y + 0.24;
  cart.add(tray(SHELF));

  const legLen = CART_TOP - (FLOOR_Y + 0.07);
  const legGeo = new CylinderGeometry(0.016, 0.016, legLen, 16);
  const wheelGeo = new CylinderGeometry(0.032, 0.032, 0.022, 24);
  wheelGeo.rotateZ(Math.PI / 2);
  const forkGeo = new BoxGeometry(0.03, 0.04, 0.04);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * (w / 2 - 0.03);
      const z = zc + sz * (d / 2 - 0.03);
      const leg = new Mesh(legGeo, m.steel);
      leg.position.set(x, FLOOR_Y + 0.07 + legLen / 2, z);
      cart.add(leg);
      const fork = new Mesh(forkGeo, m.steel);
      fork.position.set(x, FLOOR_Y + 0.055, z);
      cart.add(fork);
      const wheel = new Mesh(wheelGeo, m.rubber);
      wheel.position.set(x, FLOOR_Y + 0.032, z + 0.012);
      cart.add(wheel);
    }

  // Case files on the lower shelf. The top one is stamped.
  let topFolder!: Mesh;
  const r = rng(4);
  const folders = [
    ['FILE 0001', true],
    ['FILE 0007', false],
    ['FILE 0012', false],
  ] as const;
  folders.forEach(([label, stamp], i) => {
    const mat = new MeshStandardMaterial({ map: folderCard(label, stamp), roughness: 0.85 });
    const f = new Mesh(new BoxGeometry(0.34, 0.012, 0.255), mat);
    const n = folders.length - 1 - i;
    f.position.set(-0.22 + (r() - 0.5) * 0.04, SHELF + 0.016 + n * 0.013, zc + (r() - 0.5) * 0.05);
    f.rotation.y = (r() - 0.5) * 0.2;
    cart.add(f);
    if (stamp) topFolder = f;
  });

  // A field radio standing on the lower shelf: hover it and it crackles into
  // life; click it to make contact.
  const radio = new Group();
  const body = new Mesh(new RoundedBoxGeometry(0.068, 0.15, 0.036, 3, 0.008), m.radio);
  body.position.y = 0.075;
  radio.add(body);
  const grilleMat = new MeshStandardMaterial({ color: 0x0b0c0b, roughness: 0.7 });
  for (let i = 0; i < 6; i++) {
    const slot = new Mesh(new BoxGeometry(0.042, 0.0035, 0.002), grilleMat);
    slot.position.set(0, 0.095 - i * 0.009, 0.0185);
    radio.add(slot);
  }
  const label = new Mesh(new BoxGeometry(0.046, 0.026, 0.002), m.alu);
  label.position.set(0, 0.03, 0.0185);
  radio.add(label);
  const aerial = new Mesh(new CylinderGeometry(0.0045, 0.006, 0.1, 12), m.rubber);
  aerial.position.set(-0.02, 0.2, 0);
  radio.add(aerial);
  const knob = new Mesh(knurledKnob(0.008, 0.012), m.bakelite);
  knob.rotation.x = -Math.PI / 2;
  knob.position.set(0.018, 0.15, 0);
  radio.add(knob);
  const radioLedMat = new MeshBasicMaterial({ color: 0x140c02 });
  const radioLed = new Mesh(new SphereGeometry(0.0035, 12, 8), radioLedMat);
  radioLed.position.set(0.0, 0.153, 0.012);
  radio.add(radioLed);
  // Its dial lamp throws a little warm light on the shelf and the files.
  const radioLight = new PointLight(0xffa040, 0, 0.6, 2);
  radioLight.position.set(0, 0.16, 0.05);
  radio.add(radioLight);
  radio.scale.setScalar(1.45);
  radio.position.set(0.3, SHELF + 0.009, zc + 0.19);
  radio.rotation.y = -0.5;
  cart.add(radio);

  // The set's power cable, off the back of the cart and across the floor.
  const cable = new CatmullRomCurve3([
    new Vector3(0.2, -0.2, -0.82),
    new Vector3(0.26, -0.36, -0.98),
    new Vector3(0.32, -0.8, -1.0),
    new Vector3(0.5, FLOOR_Y + 0.009, -1.1),
    new Vector3(1.1, FLOOR_Y + 0.009, -1.35),
    new Vector3(2.4, FLOOR_Y + 0.009, -1.5),
  ]);
  cart.add(new Mesh(new TubeGeometry(cable, 80, 0.008, 8), m.rubber));

  return { cart: shadowed(cart), topFolder, radio, radioLedMat, radioLight };
}

/** The hanging lamp: cord, enamel shade, bare bulb, its cone of light and dust. */
function buildLamp(phone: boolean) {
  const pivot = new Group();
  const ceiling = 3.2;
  pivot.position.set(LAMP.x, ceiling, LAMP.z);
  const drop = ceiling - LAMP.y;

  const cord = new Mesh(new CylinderGeometry(0.004, 0.004, drop, 6), new MeshStandardMaterial({ color: 0x111111, roughness: 0.6 }));
  cord.position.y = -drop / 2;
  pivot.add(cord);

  const shade = new Group();
  shade.position.y = -drop;
  pivot.add(shade);
  const profile = [
    new Vector2(0.022, 0.02),
    new Vector2(0.03, 0),
    new Vector2(0.06, -0.04),
    new Vector2(0.14, -0.13),
    new Vector2(0.2, -0.2),
    new Vector2(0.206, -0.21),
  ];
  const shadeGeo = new LatheGeometry(profile, 64);
  // The lathe's faces point inward, so the enamel is drawn on the back faces
  // and the white inside on the front faces.
  const outer = new Mesh(shadeGeo, new MeshStandardMaterial({ color: 0x27322c, roughness: 0.38, metalness: 0.3, side: BackSide }));
  outer.castShadow = true;
  shade.add(outer);
  const inner = new Mesh(
    shadeGeo,
    new MeshStandardMaterial({ color: 0xd9d3c4, roughness: 0.6, emissive: WARM, emissiveIntensity: 0.55 }),
  );
  inner.scale.setScalar(0.985);
  shade.add(inner);
  const bulb = new Mesh(new SphereGeometry(0.042, 24, 16), new MeshBasicMaterial({ color: WARM.clone().multiplyScalar(9) }));
  bulb.position.y = -0.11;
  shade.add(bulb);

  const light = new SpotLight(WARM, 16, 0, LAMP_ANGLE, 0.6, 2);
  light.position.y = -0.11;
  light.castShadow = true;
  light.shadow.mapSize.set(phone ? 512 : 1024, phone ? 512 : 1024);
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.02;
  light.shadow.camera.near = 0.1;
  light.shadow.camera.far = 4;
  shade.add(light);
  light.target.position.set(0, -2.6, 0);
  shade.add(light.target);

  // The visible cone: brightest down its axis, faded at the rim and the floor.
  const L = LAMP.y - FLOOR_Y;
  const coneGeo = new ConeGeometry(Math.tan(LAMP_ANGLE) * L * 0.92, L, 64, 1, true);
  coneGeo.translate(0, -L / 2, 0);
  const cone = new Mesh(
    coneGeo,
    new ShaderMaterial({
      uniforms: { uColor: { value: WARM }, uStrength: { value: 0.022 }, uLength: { value: L } },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uLength;
        varying float vFace;
        varying float vH;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec3 n = normalize(mat3(modelMatrix) * normal);
          vFace = abs(dot(n, normalize(cameraPosition - wp.xyz)));
          vH = -position.y / uLength;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uStrength;
        varying float vFace;
        varying float vH;
        void main() {
          float a = pow(vFace, 3.0) * smoothstep(0.0, 0.12, vH) * pow(1.0 - vH, 1.4) * uStrength;
          gl_FragColor = vec4(uColor * a, 1.0);
        }
      `,
    }),
  );
  cone.position.y = -0.11;
  shade.add(cone);

  // Dust hanging in the room, lit only where the beam falls: as the lamp
  // swings, the glowing motes move with the light and new ones catch it.
  const count = phone ? 300 : 1100;
  const r = rng(77);
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const h = 0.15 + r() * (L - 0.3);
    // Most motes sit in the beam at rest; the rest spread wider, so a swing
    // always finds dust to light.
    const cone = Math.tan(LAMP_ANGLE) * h * 0.9;
    const rad = Math.sqrt(r()) * (i % 10 < 7 ? cone : cone + 0.4);
    const a = r() * Math.PI * 2;
    pos.set([LAMP.x + Math.cos(a) * rad, LAMP.y - 0.11 - h, LAMP.z + Math.sin(a) * rad], i * 3);
    seed[i] = r();
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  dustGeo.setAttribute('seed', new Float32BufferAttribute(seed, 1));
  const dustMat = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: WARM },
      uScale: { value: 1 },
      uApex: { value: new Vector3() },
      uAxis: { value: new Vector3(0, -1, 0) },
      uTan: { value: Math.tan(LAMP_ANGLE) },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform float uTime, uScale, uTan;
      uniform vec3 uApex, uAxis;
      varying float vA;
      void main() {
        vec3 p = position;
        float t = uTime * (0.08 + seed * 0.12) + seed * 40.0;
        // Each mote wanders on its own slow loop, and rises a little in the warm air.
        p += vec3(sin(t * 1.3) * 0.07, sin(t * 0.7 + seed * 6.0) * 0.05 + mod(uTime * 0.012 + seed, 1.0) * 0.12, cos(t) * 0.07);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        // uScale turns metres into pixels at 1m: motes are 2-6mm across.
        gl_PointSize = clamp((0.002 + seed * 0.004) * uScale / -mv.z, 1.0, 5.0);
        // Lit only inside the beam as it is now, brightest near its axis and the bulb.
        vec3 d = p - uApex;
        float along = dot(d, uAxis);
        float radial = length(d - along * uAxis);
        float edge = max(along, 0.0) * uTan;
        float inBeam = step(0.0, along) * smoothstep(edge * 1.05, edge * 0.35, radial);
        float fall = 1.0 - clamp(along / 2.4, 0.0, 1.0) * 0.7;
        vA = (0.35 + 0.65 * (sin(t * 2.0 + seed * 9.0) * 0.5 + 0.5)) * fall * inBeam;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vA;
      void main() {
        if (vA < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA;
        gl_FragColor = vec4(uColor * a * 2.3, 1.0);
      }
    `,
  });
  const dust = new Points(dustGeo, dustMat);

  return { pivot, light, dust, dustMat, shade: outer };
}

export async function createTv(stage: Stage, el: HTMLElement, ops: OpLine[] = []) {
  const { renderer, phone } = stage;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color(0x0a0b0a);
  scene.fog = new Fog(0x050605, 5, 12);

  const m = materials(await roomSurfaces(phone));
  const { tv, ledMat, front, dials } = buildSet(m);
  scene.add(tv);
  const { cart, topFolder, radio, radioLedMat, radioLight } = buildCart(m);
  scene.add(cart);
  const lamp = buildLamp(phone);
  scene.add(lamp.pivot, lamp.dust);

  // The glass: a bulged plane set into the opening, edges hidden by the fascia.
  const gw = HOLE.w + GLASS_MARGIN * 2;
  const gh = HOLE.h + GLASS_MARGIN * 2;
  const glassGeo = new PlaneGeometry(gw, gh, 48, 36);
  const gp = glassGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const u = (gp.getX(i) / gw) * 2;
    const v = (gp.getY(i) / gh) * 2;
    gp.setZ(i, 0.042 * (1 - u * u) * (1 - v * v));
  }
  glassGeo.computeVertexNormals();
  const picture = new ScreenPicture(ops);
  const glassMat = screenMaterial(picture.texture, { w: gw, h: gh, r: HOLE.r, bow: HOLE.bow });
  const glass = new Mesh(glassGeo, glassMat);
  glass.position.set(HOLE.x, HOLE.y, front - 0.012);
  scene.add(glass);

  // The room: a concrete floor and wall falling away into the dark.
  const floor = new Mesh(new PlaneGeometry(12, 12), m.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  floor.receiveShadow = true;
  scene.add(floor);
  const wall = new Mesh(new PlaneGeometry(12, 7), m.wall);
  wall.position.set(-0.8, FLOOR_Y + 3.5, -2.0);
  wall.rotation.y = 0.36;
  wall.receiveShadow = true;
  scene.add(wall);

  // The screen throws cold light forward onto the cart, the floor and the room.
  const screenLight = new SpotLight(PHOSPHOR, 0, 8, 1.2, 1, 1.6);
  screenLight.position.set(HOLE.x, HOLE.y, front + 0.05);
  screenLight.target.position.set(HOLE.x, FLOOR_Y, 1.6);
  scene.add(screenLight, screenLight.target);
  // A cold edge from behind and a faint spill on the wall, so the silhouette separates.
  const rim = new DirectionalLight(0x9fb4c0, 0.42);
  rim.position.set(2, 2.2, -2.4);
  scene.add(rim);
  const spill = new PointLight(0xa8b8b8, 1.2, 3.4, 1.6);
  spill.position.set(0.3, 0.1, -1.3);
  scene.add(spill);
  scene.add(new HemisphereLight(0x6f7c7c, 0x050505, 0.08));
  // The same moonlight, faintly, across the front of the set.
  const moon = new DirectionalLight(0x9fb2c4, 0.35);
  moon.position.set(2.5, 1.6, 2.2);
  scene.add(moon);

  const camera = new PerspectiveCamera(30, 1, 0.01, 40);
  const post = new Post(renderer, { samples: 4 });

  // Starts dark: the power-on brings it up. `dive` is the scroll target; the
  // camera eases toward it each frame so touch scrolling stays smooth.
  const state: TvState = { channel: 0, roll: 0, line: 0, open: 0, on: 0, static: 0, typed: 0, cursor: false, dive: 0, led: 0 };
  const total = picture.total;

  // Framing. The wide shot keeps the set in view at any aspect: phones fit its
  // width, wide screens its height. A three-quarter view from a little above.
  const wide = new Vector3();
  const look = new Vector3(0, -0.02, -0.2);
  const shake = new Vector3();
  // The dive: a curve from the wide shot round to square-on, then in through
  // the glass. P1 and P2 are its control points.
  const glassFront = new Vector3(HOLE.x, HOLE.y, front + 0.03);
  const p1 = new Vector3();
  const p2 = new Vector3();
  const end = new Vector3();
  const lookEnd = new Vector3(HOLE.x, HOLE.y, -2);
  const pos = new Vector3();
  const aim = new Vector3();
  const up = new Vector3(0, 1, 0);
  let fill = 0.8; // camera distance from the glass at which the picture fills the view
  let aspect = 1;
  let dive = 0;

  function frame() {
    const t = Math.tan(MathUtils.degToRad(camera.fov / 2)) * 2;
    const visH = 2.6; // the lamp's shade down to the casters
    const visW = 1.55; // the cart's width, with a little air
    const dist = Math.max(visH / t, visW / (t * aspect));
    wide.set(dist * 0.4, 0.22 + dist * 0.045, dist * 0.92);
    fill = Math.min((HOLE.h * 0.88) / t, (HOLE.w * 0.88) / (t * aspect));
    p1.set(wide.x * 0.45, wide.y * 0.55, wide.z * 0.7);
    p2.copy(glassFront).add(new Vector3(0, 0, fill * 1.6));
    end.copy(glassFront).add(new Vector3(0, 0, 0.05));
  }

  const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function bezier(t: number, out: Vector3) {
    const u = 1 - t;
    return out
      .copy(wide)
      .multiplyScalar(u * u * u)
      .addScaledVector(p1, 3 * u * u * t)
      .addScaledVector(p2, 3 * u * t * t)
      .addScaledVector(end, t * t * t);
  }

  const ledOn = new Color(0xff2a1c).multiplyScalar(1.8);
  const ledOff = new Color(0x1a0503);

  // ---- Play: what the visitor can touch.
  // The camera leans toward the pointer (or the phone's tilt) and can be
  // dragged round the set a little; it springs back on release.
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const orbit = { yaw: 0, target: 0 };
  // The lamp is a pendulum: a push sets it swinging, and it settles.
  const swing = { z: 0, x: 0, vz: 0, vx: 0 };
  const targets = { channel: dials[0], hold: dials[1], lamp: lamp.shade, file: topFolder, radio, screen: glass };
  type Target = keyof typeof targets;
  for (const [name, o] of Object.entries(targets)) o.userData.hit = name;
  const pickable = Object.values(targets);
  const ray = new Raycaster();
  const ndc = new Vector2();
  const lift = new Map<Target, number>();
  let hovered: Target | null = null;
  let lastChannel = -Infinity;
  let sound: (name: 'tick' | 'static' | 'power' | 'type' | 'blip') => void = () => {};
  let radioOn = 0; // 0..1, eased
  let radioWanted = false;
  let dragging = false;
  const apex = new Vector3();
  const beamEnd = new Vector3();
  const radioY = radio.position.y;
  const radioRx = radio.rotation.x;
  const radioLedOn = new Color(1, 0.62, 0.2).multiplyScalar(2.5);
  const radioLedOff = new Color(0x140c02);

  const folderY = topFolder.position.y;
  const dialScale = (d: Group, k: number) => d.scale.setScalar(1 + 0.06 * k);

  /** The power-on: a scan line, the picture opening out of it, one burst of static, the readout typed in. */
  function powerOn(quick = 1, onDone?: () => void) {
    sound('power');
    let typed = state.channel === 0 ? 0 : total;
    Object.assign(state, { on: 1, led: 1, cursor: true, typed });
    const tl = gsap
      .timeline({ onComplete: () => onDone?.() })
      .fromTo(state, { line: 0, open: 0 }, { line: 1, duration: 0.16 * quick, ease: 'power2.in' })
      .to(state, { open: 1, duration: 0.55 * quick, ease: 'expo.out' }, '>-0.02')
      .fromTo(state, { static: 0.85 }, { static: 0, duration: 0.35, ease: 'power1.in', onStart: () => sound('static') }, '<');
    if (state.channel === 0)
      tl.to(
        state,
        {
          typed: total,
          duration: total * 0.028,
          ease: 'none',
          onUpdate: () => {
            if (Math.floor(state.typed) > typed) {
              typed = Math.floor(state.typed);
              sound('type');
            }
          },
        },
        `<${0.4 * quick}`,
      );
  }

  function turn(dial: Group, by: number) {
    gsap.to(dial.rotation, { z: dial.rotation.z + by, duration: 0.35, ease: 'back.out(3)' });
    sound('tick');
  }

  /** Next channel, through a short burst of static. At most about two a second. */
  function nextChannel() {
    turn(dials[0], -Math.PI / 4);
    const now = performance.now();
    if (!state.on || now - lastChannel < 450) return;
    lastChannel = now;
    sound('static');
    gsap.fromTo(state, { static: 0.8 }, { static: 0, duration: 0.3, ease: 'power1.in' });
    gsap.delayedCall(0.06, () => {
      state.channel = (state.channel + 1) % CHANNELS;
      state.typed = total;
    });
  }

  /** The vertical hold slips: the frame rolls once through the tube. */
  function roll() {
    turn(dials[1], Math.PI / 4);
    if (!state.on || state.roll > 0) return;
    gsap.fromTo(state, { roll: 0.0001 }, { roll: 1, duration: 0.9, ease: 'power2.inOut', onComplete: () => void (state.roll = 0) });
  }

  const piece: Piece = {
    el,
    idle: false,
    resize(w, h) {
      aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      post.setSize(w, h);
      lamp.dustMat.uniforms.uScale.value = (h * renderer.getPixelRatio()) / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
      frame();
    },
    frame(_r, dt, now) {
      // Ease toward the scroll target; a frame or two of lag smooths raw touch scroll.
      dive += (state.dive - dive) * (1 - Math.exp(-dt * 14));
      if (Math.abs(state.dive - dive) < 1e-4) dive = state.dive;
      const e = ease(Math.min(1, dive));

      const u = glassMat.uniforms;
      u.uTime.value = now % 1000;
      u.uLine.value = state.line;
      u.uOpen.value = state.open;
      u.uOn.value = state.on;
      // CH 04 is snow: steady static, which flickers per pixel but never as a whole.
      u.uStatic.value = Math.max(state.static, state.channel === 3 ? 0.5 : 0);
      u.uRoll.value = state.roll;
      u.uDive.value = MathUtils.smoothstep(e, 0.55, 0.97);
      // The cursor blinks about once a second (well under the 3-a-second flash limit).
      const blink = state.typed >= total ? Math.floor(now / 0.53) % 2 === 0 : true;
      picture.draw(state.typed, state.cursor && blink, state.channel);
      lamp.dustMat.uniforms.uTime.value = now % 1000;

      // The lamp: a faint sway on its cord, plus any swing the visitor gave it.
      const k = 5; // g / cord length
      swing.vz += (-k * swing.z - 0.5 * swing.vz) * dt;
      swing.vx += (-k * swing.x - 0.5 * swing.vx) * dt;
      // A few degrees at most, so the beam stays on the set (it is narrow:
      // swing it further and the room goes dark).
      swing.z = MathUtils.clamp(swing.z + swing.vz * dt, -0.06, 0.06);
      swing.x = MathUtils.clamp(swing.x + swing.vx * dt, -0.03, 0.03);
      lamp.pivot.rotation.z = Math.sin(now * 0.62) * 0.018 + swing.z;
      lamp.pivot.rotation.x = Math.sin(now * 0.41 + 1) * 0.012 + swing.x;
      // The dust is lit by the beam where it is now.
      lamp.pivot.updateMatrixWorld();
      lamp.light.getWorldPosition(apex);
      lamp.light.target.getWorldPosition(beamEnd);
      lamp.dustMat.uniforms.uApex.value.copy(apex);
      lamp.dustMat.uniforms.uAxis.value.copy(beamEnd.sub(apex).normalize());

      // The radio: its lamp lights and it buzzes faintly on the shelf while on.
      radioOn += ((radioWanted ? 1 : 0) - radioOn) * (1 - Math.exp(-dt * 12));
      // Off, its lamp breathes slowly (once every two seconds) to invite a hover.
      const standby = 0.18 + 0.17 * (0.5 + 0.5 * Math.sin(now * Math.PI));
      radioLedMat.color.copy(radioLedOff).lerp(radioLedOn, Math.max(radioOn, standby));
      radioLight.intensity = 0.04 * standby + 0.35 * radioOn;
      radio.position.y = radioY + radioOn * 0.0008 * Math.sin(now * 90);
      radio.rotation.x = radioRx + radioOn * 0.004 * Math.sin(now * 53);

      // The room is lit by the picture: its light follows the tube's brightness.
      const lit = state.on * (0.25 + 0.75 * state.open) * (1 + state.static * 0.4);
      screenLight.intensity = 6 * lit * (0.97 + 0.03 * Math.sin(now * 59));
      ledMat.color.copy(state.led > 0.5 ? ledOn : ledOff);

      // Hover: dials grow a touch, the stamped file lifts off the pile.
      for (const name of ['channel', 'hold', 'file'] as Target[]) {
        const v = lift.get(name) ?? 0;
        lift.set(name, v + ((hovered === name ? 1 : 0) - v) * (1 - Math.exp(-dt * 14)));
      }
      dialScale(dials[0], lift.get('channel')!);
      dialScale(dials[1], lift.get('hold')!);
      topFolder.position.y = folderY + 0.025 * lift.get('file')!;
      topFolder.rotation.z = -0.05 * lift.get('file')!;

      // The camera: the dive's curve, leaning toward the pointer and swung by a
      // drag, both fading out as it dives; a held drift of a few millimetres.
      const hold = 1 - e;
      lean.x += (lean.tx - lean.x) * (1 - Math.exp(-dt * 3));
      lean.y += (lean.ty - lean.y) * (1 - Math.exp(-dt * 3));
      // A drag follows the hand closely; on release the set springs back softly.
      orbit.yaw += (orbit.target - orbit.yaw) * (1 - Math.exp(-dt * (dragging ? 30 : 6)));
      bezier(e, pos);
      const yaw = (lean.x * 0.16 + orbit.yaw) * hold;
      pos.sub(look).applyAxisAngle(up, yaw).add(look);
      pos.y += lean.y * 0.22 * hold;
      shake.set(Math.sin(now * 0.31) * 0.012 + Math.sin(now * 0.83) * 0.004, Math.sin(now * 0.43 + 2) * 0.008, 0);
      camera.position.copy(pos).addScaledVector(shake, hold);
      camera.lookAt(aim.lerpVectors(look, lookEnd, MathUtils.smoothstep(e, 0, 0.75)));
      post.render(scene, camera, now);
    },
  };

  stage.add(piece);

  return {
    state,
    total,
    powerOn,
    /** Set the voice player (the sound engine lives in the main bundle). */
    set sound(fn: typeof sound) {
      sound = fn;
    },
    /** Lean toward a point, -1..1 on each axis (pointer or tilt). */
    lean(x: number, y: number) {
      lean.tx = MathUtils.clamp(x, -1, 1);
      lean.ty = MathUtils.clamp(y, -1, 1);
    },
    /** Swing the camera round the set by `yaw` radians while dragging; on release it springs back. */
    orbit(yaw: number, active: boolean) {
      dragging = active;
      orbit.target = active ? MathUtils.clamp(yaw, -0.55, 0.55) : 0;
    },
    /** The radio switched on (hovered or tapped) or off. */
    set radio(on: boolean) {
      radioWanted = on;
    },
    /** What is under a point in normalised device coordinates, if anything. */
    pick(x: number, y: number): Target | null {
      ray.setFromCamera(ndc.set(x, y), camera);
      for (const hit of ray.intersectObjects(pickable, true)) {
        let o: Object3D | null = hit.object;
        while (o && !o.userData.hit) o = o.parent;
        if (o) return o.userData.hit as Target;
      }
      return null;
    },
    hover(name: Target | null) {
      hovered = name;
    },
    /** Act on a target. `side` is -1..1, where on screen it was pressed (for the lamp's push). */
    press(name: Target, side = 0) {
      if (name === 'channel' || name === 'screen') nextChannel();
      else if (name === 'hold') roll();
      else if (name === 'lamp') {
        sound('tick');
        swing.vz = MathUtils.clamp(swing.vz + (side >= 0 ? -1 : 1) * 0.13, -0.15, 0.15);
        swing.vx = MathUtils.clamp(swing.vx + 0.03, -0.05, 0.05);
      }
    },
    get channel() {
      return state.channel;
    },
    /**
     * Compile every shader and draw once before the set is shown or the probe
     * measures it, so neither counts the compile. A browser's first shader
     * compile can stall the page (in a fresh Chrome on Windows it starts the
     * D3D compiler: about 2s here); the TV loads as the page opens, so that
     * lands while the boot gate is being read.
     */
    async warm() {
      renderer.compile(scene, camera);
      post.compile();
      await stage.settled();
      piece.frame(renderer, 0, performance.now() / 1000);
      await stage.settled();
    },
    /** Pause drawing (the canvas is faded out) or resume. */
    set idle(v: boolean) {
      if (piece.idle === v) return;
      piece.idle = v;
      stage.wake();
    },
  };
}
