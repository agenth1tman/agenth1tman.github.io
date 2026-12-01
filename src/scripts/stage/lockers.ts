// The Loadout's locker room: a row of olive-enamel steel lockers under a
// fluorescent fixture, in the same concrete room and lens as the TV, a bench
// in front. As the section scrolls past, the doors swing open one after
// another onto steel name tags, one an item, under a small bulb; the last
// locker (the next unlock) stays padlocked. The camera leans toward the
// pointer; a locker (or an item in the list) pushes the camera in so its tags
// can be read. Geometry and canvas textures only, no model files.
import {
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  Shape,
  Path,
  ExtrudeGeometry,
  BoxGeometry,
  CylinderGeometry,
  TorusGeometry,
  PlaneGeometry,
  MeshStandardMaterial,
  MeshBasicMaterial,
  CanvasTexture,
  PointLight,
  DirectionalLight,
  SpotLight,
  HemisphereLight,
  Color,
  Vector2,
  Vector3,
  Fog,
  SRGBColorSpace,
  MathUtils,
  Raycaster,
  type Object3D,
} from 'three';
import { gsap } from 'gsap';
import type { Piece, Stage } from './stage';
import { Post } from './post';
import { roomSurfaces } from './surfaces';
import { materials } from './kit';
import { rng } from './textures';

export interface LockerData {
  name: string;
  items: string[];
  href: string;
  locked?: boolean;
}

export type LockerTarget = { kind: 'locker'; i: number } | { kind: 'tag'; i: number; item: string };

interface Options {
  host: HTMLElement;
  lockers: LockerData[];
  /** A door's latch let go, or the padlock rattled. */
  onSound?: (name: 'latch' | 'tick') => void;
}

// Metres. The row stands on the floor at y = 0, centred on x = 0.
const L = { w: 0.46, h: 1.85, d: 0.5, gap: 0.012, plinth: 0.08 };
const WARM = new Color(1, 0.8, 0.58);
const TUBE = new Color(0.86, 0.94, 0.96);

/** A stencilled door plate: the number and the slot's name. */
function plate(n: number, name: string, locked: boolean) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c9c2b0';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#2a2822';
  g.lineWidth = 4;
  g.strokeRect(6, 6, 244, 116);
  g.fillStyle = '#1d1c18';
  g.font = '44px "Departure Mono", monospace';
  g.fillText(String(n).padStart(2, '0'), 20, 58);
  g.font = '20px "Departure Mono", monospace';
  let t = name.toUpperCase();
  while (g.measureText(t).width > 216 && t.length > 4) t = t.slice(0, -2) + '…';
  g.fillText(t, 20, 100);
  if (locked) {
    g.fillStyle = '#c81f16';
    g.fillRect(170, 22, 66, 30);
    g.fillStyle = '#f4f3ef';
    g.font = '16px "Departure Mono", monospace';
    g.fillText('LOCKED', 176, 43);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** A steel name tag, the item stamped on it. */
function tagTexture(name: string, primary: boolean) {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 112;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 320, 112);
  grd.addColorStop(0, '#b8b6ae');
  grd.addColorStop(0.5, '#e2e0d8');
  grd.addColorStop(1, '#a7a59d');
  g.fillStyle = grd;
  g.fillRect(0, 0, 320, 112);
  // Brushed lines.
  const r = rng(name.length * 17 + 3);
  for (let i = 0; i < 140; i++) {
    g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '40,40,40'},${r() * 0.08})`;
    g.fillRect(0, r() * 112, 320, 1);
  }
  g.fillStyle = primary ? '#9e1a12' : '#24231f';
  g.font = `${primary ? 46 : 38}px "Departure Mono", monospace`;
  let t = name.toUpperCase();
  while (g.measureText(t).width > 250 && t.length > 3) t = t.slice(0, -2) + '…';
  g.fillText(t, 54, 72);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function roundedRect(w: number, h: number, r: number) {
  const s = new Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

export async function createLockers(stage: Stage, { host, lockers, onSound }: Options) {
  const { renderer, phone } = stage;
  const scene = new Scene();
  scene.background = new Color(0x0a0b0a);
  scene.fog = new Fog(0x050605, 3.5, 9);
  const m = materials(await roomSurfaces(phone));

  const n = lockers.length;
  const rowW = n * L.w + (n - 1) * L.gap;
  const xOf = (i: number) => -rowW / 2 + L.w / 2 + i * (L.w + L.gap);
  const interior = new MeshStandardMaterial({ color: 0x161816, roughness: 0.7, metalness: 0.2 });
  // Olive enamel on pressed steel: a fine grain from the brushed-metal normals, no chips.
  const enamel = new MeshStandardMaterial({ color: 0x3d463a, roughness: 0.42, metalness: 0.35, normalMap: m.alu.normalMap, normalScale: new Vector2(0.25, 0.25) });
  const doors: Group[] = [];
  const bulbs: { light: PointLight; mat: MeshBasicMaterial }[] = [];
  const tags: { mesh: Mesh; mat: MeshStandardMaterial; i: number; item: string; pivot: Group; swing: { a: number; v: number } }[] = [];
  const bodies: Mesh[] = [];
  const padlocks: Group[] = [];
  const tagCenter: number[] = [];

  // The room: a satin concrete floor and the blind-lit wall behind the row.
  const floorMat = m.floor.clone();
  floorMat.roughness = 0.55;
  const floor = new Mesh(new PlaneGeometry(14, 10), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const wall = new Mesh(new PlaneGeometry(14, 6), m.wall);
  wall.position.set(0.4, 3, -L.d - 0.02);
  scene.add(wall);

  const tagShape = roundedRect(0.15, 0.052, 0.01);
  tagShape.holes.push(new Path().absarc(-0.06, 0, 0.007, 0, Math.PI * 2, true));
  const tagGeo = new ExtrudeGeometry(tagShape, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 12 });
  {
    // Front-face UVs from the shape's own coordinates.
    const p = tagGeo.attributes.position;
    const uv = tagGeo.attributes.uv;
    for (let k = 0; k < p.count; k++) uv.setXY(k, (p.getX(k) + 0.075) / 0.15, (p.getY(k) + 0.026) / 0.052);
  }
  const chainGeo = new CylinderGeometry(0.0012, 0.0012, 1, 6);
  const hookGeo = new TorusGeometry(0.008, 0.0018, 6, 12, Math.PI);
  const slatGeo = new BoxGeometry(L.w * 0.56, 0.012, 0.004);

  lockers.forEach((data, i) => {
    const locker = new Group();
    locker.position.set(xOf(i), L.plinth, 0);
    scene.add(locker);
    // The carcass: back, sides, top, bottom and a hat shelf, dark inside.
    const t = 0.012;
    const parts: [number, number, number, number, number, number, boolean][] = [
      [L.w, L.h, t, 0, L.h / 2, -L.d / 2 + t / 2, false],
      [t, L.h, L.d, -L.w / 2 + t / 2, L.h / 2, 0, true],
      [t, L.h, L.d, L.w / 2 - t / 2, L.h / 2, 0, true],
      [L.w, t, L.d, 0, L.h - t / 2, 0, true],
      [L.w, t, L.d, 0, t / 2, 0, false],
      [L.w - 2 * t, t, L.d - 0.04, 0, L.h - 0.34, -0.02, false],
    ];
    for (const [w, h, d, px, py, pz, out] of parts) {
      const box = new Mesh(new BoxGeometry(w, h, d), out ? enamel : interior);
      box.position.set(px, py, pz);
      box.userData.hit = `locker:${i}`;
      locker.add(box);
      bodies.push(box);
    }
    // The door on its hinge (left edge): louvred vents, handle, number plate.
    const hinge = new Group();
    hinge.position.set(-L.w / 2, L.h / 2, L.d / 2);
    locker.add(hinge);
    doors.push(hinge);
    const door = new Mesh(new BoxGeometry(L.w - 0.006, L.h - 0.012, 0.016), enamel);
    door.position.set(L.w / 2, 0, 0.008);
    door.userData.hit = `locker:${i}`;
    hinge.add(door);
    for (const top of [L.h / 2 - 0.1, -L.h / 2 + 0.22])
      for (let v = 0; v < 5; v++) {
        const slat = new Mesh(slatGeo, enamel);
        slat.position.set(L.w / 2, top - v * 0.026, 0.019);
        slat.rotation.x = -0.6;
        hinge.add(slat);
        const gap = new Mesh(slatGeo, interior);
        gap.position.set(L.w / 2, top - v * 0.026 - 0.008, 0.0165);
        hinge.add(gap);
      }
    const handle = new Mesh(new BoxGeometry(0.02, 0.12, 0.024), m.chrome);
    handle.position.set(L.w - 0.05, -0.05, 0.03);
    hinge.add(handle);
    const sign = new Mesh(new PlaneGeometry(0.2, 0.1), new MeshStandardMaterial({ map: plate(i + 1, data.name, !!data.locked), roughness: 0.8 }));
    sign.position.set(L.w / 2, L.h / 2 - 0.36, 0.017);
    hinge.add(sign);
    if (data.locked) {
      // A red padlock through the handle.
      const lock = new Group();
      const red = new MeshStandardMaterial({ color: 0xb51a12, roughness: 0.4, metalness: 0.4 });
      lock.add(new Mesh(new BoxGeometry(0.05, 0.045, 0.02), red));
      const shackle = new Mesh(new TorusGeometry(0.016, 0.004, 8, 20, Math.PI), m.chrome);
      shackle.position.y = 0.022;
      lock.add(shackle);
      lock.position.set(L.w - 0.05, -0.14, 0.05);
      lock.userData.hit = `locker:${i}`;
      hinge.add(lock);
      padlocks.push(lock);
    }

    // Inside: a small bulb under the shelf, hooks and the tags.
    const mat = new MeshBasicMaterial({ color: new Color(0x111111) });
    const bulb = new Mesh(new CylinderGeometry(0.009, 0.009, 0.02, 12), mat);
    bulb.position.set(0, L.h - 0.355, -0.05);
    locker.add(bulb);
    const light = new PointLight(WARM, 0, 1.4, 1.6);
    light.position.set(0, L.h - 0.4, 0.02);
    locker.add(light);
    bulbs.push({ light, mat });

    const items = data.items;
    const cols = items.length > 4 ? 2 : 1;
    const rows = Math.ceil(items.length / cols);
    const step = Math.min(0.17, 0.95 / Math.max(rows, 1));
    tagCenter.push(L.plinth + L.h - 0.56 - ((rows - 1) * step) / 2 - 0.06);
    const r = rng(i * 13 + 5);
    items.forEach((item, k) => {
      const hx = cols === 1 ? 0.03 : -0.08 + (k % cols) * 0.18;
      const hy = L.h - 0.56 - Math.floor(k / cols) * step;
      const hz = -L.d / 2 + 0.06;
      const hook = new Mesh(hookGeo, m.chrome);
      hook.position.set(hx - 0.06, hy + 0.06, hz);
      locker.add(hook);
      const pivot = new Group();
      pivot.position.set(hx - 0.06, hy + 0.055, hz + 0.01);
      pivot.rotation.z = (r() - 0.5) * 0.12;
      locker.add(pivot);
      const chain = new Mesh(chainGeo, m.chrome);
      chain.scale.y = 0.05;
      chain.position.set(0, -0.025, 0);
      pivot.add(chain);
      const tmat = new MeshStandardMaterial({ map: tagTexture(item, data.name === 'Primary'), metalness: 0.55, roughness: 0.38, emissive: new Color(0xff3b2f), emissiveIntensity: 0 });
      const tag = new Mesh(tagGeo, tmat);
      tag.position.set(0.06, -0.076, 0);
      tag.userData.hit = `tag:${i}:${item}`;
      pivot.add(tag);
      tags.push({ mesh: tag, mat: tmat, i, item, pivot, swing: { a: 0, v: 0 } });
    });
  });

  // A bench in front of the row: a dark walnut plank on enamel legs.
  const bench = new Group();
  const plankMat = m.walnut.clone();
  plankMat.color = new Color(0x6a5446);
  const plank = new Mesh(new BoxGeometry(rowW * 0.7, 0.04, 0.3), plankMat);
  plank.position.y = 0.44;
  bench.add(plank);
  for (const sx of [-1, 1]) {
    const leg = new Mesh(new BoxGeometry(0.04, 0.42, 0.26), enamel);
    leg.position.set(sx * rowW * 0.3, 0.21, 0);
    bench.add(leg);
  }
  bench.position.set(0.1, 0, 0.95);
  scene.add(bench);

  // The fluorescent fixture above the row: a steel housing, two glowing tubes.
  const fixture = new Group();
  const housing = new Mesh(new BoxGeometry(rowW * 0.8, 0.05, 0.18), new MeshStandardMaterial({ color: 0x2a2d2b, roughness: 0.5, metalness: 0.5 }));
  fixture.add(housing);
  const tubeMat = new MeshBasicMaterial({ color: TUBE.clone().multiplyScalar(2.6) });
  for (const z of [-0.04, 0.04]) {
    const tube = new Mesh(new CylinderGeometry(0.014, 0.014, rowW * 0.76, 12), tubeMat);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0, -0.035, z);
    fixture.add(tube);
  }
  fixture.position.set(0, 2.75, 0.75);
  scene.add(fixture);

  // Light: the tubes' cold wash down the front of the row, the blind's
  // moonlight from the side, a little fill.
  const tubes = new SpotLight(TUBE, 9, 7, 1.0, 0.9, 1.4);
  tubes.position.set(0, 2.68, 0.8);
  tubes.target.position.set(0, 0.6, 0.2);
  scene.add(tubes, tubes.target);
  const rim = new DirectionalLight(0x9fb4c0, 0.35);
  rim.position.set(2.5, 2, -1.5);
  scene.add(rim);
  const fill = new DirectionalLight(0xcfdde0, 0.6);
  fill.position.set(-1.5, 2.2, 3);
  scene.add(fill);
  scene.add(new HemisphereLight(0x6f7c7c, 0x050505, 0.3));

  const camera = new PerspectiveCamera(30, 1, 0.05, 30);
  const post = new Post(renderer, { samples: phone ? 2 : 4 });

  // ---- State: scroll progress, the doors, the focused locker, the lean.
  const open = new Array(n).fill(0);
  const shown = new Array(n).fill(0);
  let p = 0;
  let focus = -1;
  const focusK = { v: 0 };
  let hovered: string | null = null;
  let lit: string | null = null;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  let aspect = 1;
  const pos = new Vector3();
  const aim = new Vector3();
  const goalPos = new Vector3();
  const goalAim = new Vector3();
  const tmp = new Vector3();
  const UP = new Vector3(0, 1, 0);
  let placed = false;
  const rattle = { a: 0, v: 0 };

  function goal() {
    const t = Math.tan(MathUtils.degToRad(camera.fov / 2)) * 2;
    // The row from three-quarters on, the whole height in frame; on narrow
    // screens the camera tracks along it with scroll.
    const narrow = phone || aspect < 1.6;
    const dist = Math.max(2.3 / t, Math.min(rowW + 0.6, narrow ? 1.9 : 9) / (t * aspect));
    const along = MathUtils.clamp((p - 0.1) / 0.75, 0, 1);
    const track = narrow ? MathUtils.lerp(-rowW / 2 + 0.6, rowW / 2 - 0.6, along) : MathUtils.lerp(-0.35, 0.35, along);
    const yaw = -0.32;
    goalAim.set(track, 1.02, 0);
    goalPos.set(track - Math.sin(yaw) * dist, 1.18, Math.cos(yaw) * dist);
    if (focusK.v > 0 && focus >= 0) {
      // Pushed in on one locker: its tags fill the frame.
      const fx = xOf(focus);
      const near = Math.max(0.36 / t, 0.62 / (t * aspect));
      const fy = tagCenter[focus];
      goalAim.lerp(tmp.set(fx + 0.02, fy, -L.d / 2 + 0.06), focusK.v);
      goalPos.lerp(tmp.set(fx + 0.04, fy + 0.04, -L.d / 2 + 0.06 + near), focusK.v);
    }
    goalPos.sub(goalAim).applyAxisAngle(UP, lean.x * 0.12 * (1 - focusK.v * 0.7));
    goalPos.y += lean.y * 0.08 * (1 - focusK.v * 0.7);
    goalPos.add(goalAim);
  }

  const piece: Piece = {
    el: host,
    host,
    idle: false,
    opacity: 1,
    resize(w, h) {
      aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      post.setSize(w, h);
      placed = false;
    },
    frame(_r, dt, now) {
      // Doors: open in turn as the section scrolls past (the locked one never),
      // or wide open when the camera has pushed in on it.
      for (let i = 0; i < n; i++) {
        const want = lockers[i].locked ? 0 : Math.max(open[i], focus === i ? 1 : 0);
        const before = shown[i];
        shown[i] += (want - shown[i]) * (1 - Math.exp(-dt * 6));
        if (before < 0.04 && shown[i] >= 0.04) onSound?.('latch');
        doors[i].rotation.y = -shown[i] * 1.95;
        const k = Math.min(1, shown[i] * 1.6);
        bulbs[i].light.intensity = 0.9 * k * (0.96 + 0.04 * Math.sin(now * 37 + i));
        bulbs[i].mat.color.setRGB(0.08 + 0.7 * k, 0.07 + 0.55 * k, 0.05 + 0.35 * k);
      }
      // The tubes hum: a few percent of shimmer, never a flicker.
      tubes.intensity = 9 * (0.985 + 0.015 * Math.sin(now * 100));
      // The padlock rattles when tried.
      rattle.v += (-180 * rattle.a - 9 * rattle.v) * dt;
      rattle.a += rattle.v * dt;
      for (const lock of padlocks) lock.rotation.z = rattle.a;
      // Tags: the hovered (or picked from the list) one glows a little and swings.
      for (const tg of tags) {
        const on = hovered === `tag:${tg.i}:${tg.item}` || lit === tg.item;
        tg.mat.emissiveIntensity += ((on ? 0.25 : 0) - tg.mat.emissiveIntensity) * (1 - Math.exp(-dt * 10));
        tg.swing.v += (-30 * tg.swing.a - 2.2 * tg.swing.v) * dt;
        tg.swing.a += tg.swing.v * dt;
        tg.pivot.rotation.y = tg.swing.a + Math.sin(now * 0.7 + tg.item.length) * 0.02;
      }

      lean.x += (lean.tx - lean.x) * (1 - Math.exp(-dt * 3));
      lean.y += (lean.ty - lean.y) * (1 - Math.exp(-dt * 3));
      goal();
      if (!placed) {
        pos.copy(goalPos);
        aim.copy(goalAim);
        placed = true;
      }
      const k = 1 - Math.exp(-dt * 4);
      pos.lerp(goalPos, k);
      aim.lerp(goalAim, k);
      camera.position.set(pos.x + Math.sin(now * 0.33) * 0.006, pos.y + Math.sin(now * 0.47 + 1) * 0.004, pos.z);
      camera.lookAt(aim);
      post.render(scene, camera, now);
    },
  };

  const ray = new Raycaster();
  const ndc = new Vector2();
  const pickable: Object3D[] = [...bodies, ...doors, ...tags.map((tg) => tg.mesh)];

  function setFocus(i: number) {
    if (i >= 0 && lockers[i]?.locked) {
      rattle.v += 6;
      onSound?.('tick');
      return;
    }
    focus = i;
    gsap.to(focusK, { v: focus >= 0 ? 1 : 0, duration: 0.9, ease: 'power3.inOut', overwrite: true });
  }

  return {
    /** Scroll progress through the section, 0..1: the doors open in turn. */
    set(progress: number) {
      p = MathUtils.clamp(progress, 0, 1);
      for (let i = 0; i < n; i++) open[i] = MathUtils.smoothstep(p, 0.12 + i * 0.08, 0.2 + i * 0.08);
      // Scrolling well away lets go of a locker you pushed in on.
      if (focus >= 0 && (p < 0.02 || p > 0.98)) setFocus(-1);
    },
    pick(x: number, y: number): LockerTarget | null {
      ray.setFromCamera(ndc.set(x, y), camera);
      for (const hit of ray.intersectObjects(pickable, true)) {
        let o: Object3D | null = hit.object;
        while (o && !o.userData.hit) o = o.parent;
        if (!o) continue;
        const [kind, i, item] = String(o.userData.hit).split(':');
        if (kind === 'tag') return { kind: 'tag', i: Number(i), item };
        return { kind: 'locker', i: Number(i) };
      }
      return null;
    },
    hover(target: LockerTarget | null) {
      const next = target?.kind === 'tag' ? `tag:${target.i}:${target.item}` : null;
      if (next && next !== hovered) {
        const tg = tags.find((x) => `tag:${x.i}:${x.item}` === next);
        if (tg) tg.swing.v += 1.2;
      }
      hovered = next;
    },
    /** Light the tag for an item (hovered in the list), or none. */
    highlight(item: string | null) {
      lit = item;
    },
    /** Open the locker an item is in, push in on it and swing its tag. Returns false if no tag has it. */
    show(item: string) {
      const tg = tags.find((x) => x.item === item);
      if (!tg) return false;
      setFocus(tg.i);
      lit = item;
      tg.swing.v += 2;
      return true;
    },
    lean(x: number, y: number) {
      lean.tx = MathUtils.clamp(x, -1, 1);
      lean.ty = MathUtils.clamp(y, -1, 1);
    },
    /** Push in on a locker, or back out (-1, or the same one again). The locked one only rattles. */
    focus(i: number) {
      setFocus(i === focus ? -1 : i);
    },
    get focused() {
      return focus;
    },
    async warm() {
      post.compile();
      await post.compileScene(scene, camera);
      await stage.settled();
      stage.add(piece);
    },
  };
}
