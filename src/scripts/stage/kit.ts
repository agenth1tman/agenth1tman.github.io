// Shared by the set pieces: the "TV-shaped" outline, the chrome's reflections
// and the materials made from the room's procedural textures (surfaces.ts).
import { CubeTexture, MeshStandardMaterial, MeshPhongMaterial, MixOperation, SRGBColorSpace, Vector2, type Path } from 'three';
import type { roomSurfaces } from './surfaces';

/** A "TV-shaped" outline: a rounded rectangle whose sides bow out slightly. */
export function tvPath<T extends Path>(path: T, cx: number, cy: number, w: number, h: number, r: number, bow = 0): T {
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

/**
 * Reflections for the chrome: a tiny hand-drawn cube of the room (the lamp
 * above, the window to the right, the dark floor). Phong reads a cube map
 * directly, so this needs none of the PMREM pre-filtering that would otherwise
 * stall the main thread for half a second while the gate is open.
 */
export function reflections() {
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

export function materials(t: Awaited<ReturnType<typeof roomSurfaces>>) {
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

export type Mats = ReturnType<typeof materials>;
