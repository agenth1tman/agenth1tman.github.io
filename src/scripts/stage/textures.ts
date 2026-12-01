// Procedural surface textures for the TV room, drawn at load: concrete, walnut,
// painted steel, speaker cloth, brushed aluminium and the blind's moonlight.
// Each surface is a colour map, a normal map and a packed roughness/metalness
// map (G and B, as MeshStandardMaterial reads them), all tileable. No image
// files. Plain pixel arrays and no Three.js, so it runs in a worker
// (textures.worker.ts) and keeps the main thread free while the gate is open.

type Rng = () => number;

export function rng(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** Tileable value noise with fractal octaves, sampled on a size×size grid. */
export function fbm(size: number, { period = 4, octaves = 5, seed = 1, sx = 1, sy = 1 } = {}) {
  const out = new Float32Array(size * size);
  let amp = 1;
  let total = 0;
  const r = rng(seed);
  for (let o = 0; o < octaves; o++) {
    const px = Math.max(1, Math.round(period * sx * 2 ** o));
    const py = Math.max(1, Math.round(period * sy * 2 ** o));
    const lattice = new Float32Array(px * py);
    for (let i = 0; i < lattice.length; i++) lattice[i] = r();
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * py;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy0 = ty * ty * (3 - 2 * ty);
      const r0 = (y0 % py) * px;
      const r1 = ((y0 + 1) % py) * px;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * px;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const sx0 = tx * tx * (3 - 2 * tx);
        const x1 = (x0 + 1) % px;
        const a = lattice[r0 + x0] + (lattice[r0 + x1] - lattice[r0 + x0]) * sx0;
        const b = lattice[r1 + x0] + (lattice[r1 + x1] - lattice[r1 + x0]) * sx0;
        out[y * size + x] += (a + (b - a) * sy0) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

/** Square RGBA8 pixels, rows bottom up (as a DataTexture reads them). */
export interface Pixels {
  size: number;
  data: Uint8Array;
}

function data(size: number, fill: (i: number, x: number, y: number, px: Uint8Array) => void): Pixels {
  const px = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) fill(y * size + x, x, y, px);
  return { size, data: px };
}

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Normal map from a height field (tangent space). */
function normals(size: number, h: Float32Array, strength: number) {
  return data(size, (i, x, y, px) => {
    const l = h[y * size + ((x - 1 + size) % size)];
    const r = h[y * size + ((x + 1) % size)];
    const u = h[((y - 1 + size) % size) * size + x];
    const d = h[((y + 1) % size) * size + x];
    const nx = (l - r) * strength;
    const ny = (d - u) * strength;
    const len = Math.hypot(nx, ny, 1);
    px[i * 4] = ((nx / len) * 0.5 + 0.5) * 255;
    px[i * 4 + 1] = ((ny / len) * 0.5 + 0.5) * 255;
    px[i * 4 + 2] = ((1 / len) * 0.5 + 0.5) * 255;
    px[i * 4 + 3] = 255;
  });
}

export interface Surface {
  map: Pixels;
  normalMap: Pixels;
  /** Roughness in G, metalness in B. */
  orm: Pixels;
}

function surface(
  size: number,
  height: Float32Array,
  normalStrength: number,
  shade: (i: number, x: number, y: number) => [r: number, g: number, b: number, rough: number, metal: number],
): Surface {
  const rough = new Float32Array(size * size);
  const metal = new Float32Array(size * size);
  const map = data(size, (i, x, y, px) => {
    const [r, g, b, ro, me] = shade(i, x, y);
    px[i * 4] = clamp(r);
    px[i * 4 + 1] = clamp(g);
    px[i * 4 + 2] = clamp(b);
    px[i * 4 + 3] = 255;
    rough[i] = ro;
    metal[i] = me;
  });
  const orm = data(size, (i, _x, _y, px) => {
    px[i * 4] = 255;
    px[i * 4 + 1] = clamp(rough[i] * 255);
    px[i * 4 + 2] = clamp(metal[i] * 255);
    px[i * 4 + 3] = 255;
  });
  return { map, normalMap: normals(size, height, normalStrength), orm };
}

/** Poured concrete: blotchy, pitted, with water stains and streaks running down. */
export function concrete(size: number, seed: number, { streaks = false, pitting = 1.5 } = {}): Surface {
  const big = fbm(size, { period: 3, octaves: 5, seed });
  const fine = fbm(size, { period: 32, octaves: 3, seed: seed + 1 });
  const stain = fbm(size, { period: 2, octaves: 4, seed: seed + 2 });
  const streak = streaks ? fbm(size, { period: 24, octaves: 3, seed: seed + 3, sy: 0.06 }) : null;
  const r = rng(seed + 9);
  const pits = new Float32Array(size * size);
  for (let n = 0; n < size * pitting; n++) {
    const cx = Math.floor(r() * size);
    const cy = Math.floor(r() * size);
    const rad = 1 + r() * 2.5;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy);
        if (d < rad) pits[((cy + dy + size) % size) * size + ((cx + dx + size) % size)] = 1 - d / rad;
      }
  }
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i++) height[i] = big[i] * 0.5 + fine[i] * 0.5 - pits[i] * 0.6;
  return surface(size, height, 6, (i) => {
    const s = Math.max(0, (stain[i] - 0.5) * 2.2);
    const st = streak ? Math.max(0, streak[i] - 0.55) * 2.5 : 0;
    let v = 92 + (big[i] - 0.5) * 70 + (fine[i] - 0.5) * 34 - pits[i] * 40 - s * 34 - st * 30;
    v = Math.max(28, v);
    return [v * 0.97, v, v * 0.98, 0.9 - s * 0.32 - st * 0.1, 0];
  });
}

/** Lacquered walnut veneer, grain running along U. */
export function walnut(size: number, seed: number): Surface {
  const warp = fbm(size, { period: 2, octaves: 4, seed, sx: 0.5 });
  const fibre = fbm(size, { period: 64, octaves: 2, seed: seed + 1, sx: 0.04 });
  const wear = fbm(size, { period: 6, octaves: 4, seed: seed + 2 });
  const height = new Float32Array(size * size);
  const grain = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const g = Math.sin(((y / size) * 26 + warp[i] * 9) * Math.PI * 2) * 0.5 + 0.5;
      grain[i] = Math.pow(g, 3) * 0.7 + fibre[i] * 0.3;
      height[i] = grain[i];
    }
  return surface(size, height, 1.6, (i) => {
    const g = grain[i];
    const k = 1 - g * 0.55;
    return [92 * k + 8, 56 * k + 4, 34 * k + 3, 0.34 + wear[i] * 0.22, 0];
  });
}

/** Painted steel (olive drab gone grey), chipped and scratched to bare metal. */
export function paintedSteel(size: number, seed: number): Surface {
  const mottle = fbm(size, { period: 4, octaves: 4, seed });
  const chips = fbm(size, { period: 10, octaves: 4, seed: seed + 1 });
  const scratch = new Float32Array(size * size);
  const r = rng(seed + 5);
  for (let n = 0; n < 90; n++) {
    let x = r() * size;
    let y = r() * size;
    const a = r() * Math.PI;
    const len = 10 + r() * 60;
    for (let t = 0; t < len; t++) {
      x += Math.cos(a);
      y += Math.sin(a);
      scratch[((Math.floor(y) % size) + size) % size * size + (((Math.floor(x) % size) + size) % size)] = 0.6 + r() * 0.4;
    }
  }
  const height = new Float32Array(size * size);
  const bare = new Float32Array(size * size);
  for (let i = 0; i < height.length; i++) {
    bare[i] = Math.max(scratch[i], chips[i] > 0.7 ? 1 : 0);
    height[i] = mottle[i] * 0.2 - bare[i] * 0.5;
  }
  return surface(size, height, 3, (i) => {
    const m = (mottle[i] - 0.5) * 18;
    if (bare[i] > 0) return [118, 116, 110, 0.42, 0.9];
    return [58 + m, 62 + m, 54 + m, 0.62 + (mottle[i] - 0.5) * 0.2, 0];
  });
}

/** Woven speaker cloth. */
export function cloth(size: number, seed: number): Surface {
  const n = fbm(size, { period: 16, octaves: 3, seed });
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const w = Math.sin((x / size) * 96 * Math.PI * 2) * Math.sin((y / size) * 96 * Math.PI * 2);
      height[y * size + x] = w * 0.5 + n[y * size + x] * 0.3;
    }
  return surface(size, height, 2.4, (i) => {
    const v = 46 + height[i] * 14 + (n[i] - 0.5) * 16;
    return [v * 1.05, v, v * 0.9, 0.95, 0];
  });
}

/** Brushed aluminium, streaks running along U. */
export function brushed(size: number, seed: number): Surface {
  const s = fbm(size, { period: 96, octaves: 3, seed, sx: 0.02 });
  const smudge = fbm(size, { period: 3, octaves: 4, seed: seed + 1 });
  return surface(size, s, 0.8, (i) => {
    const v = 150 + (s[i] - 0.5) * 60;
    return [v, v * 1.01, v * 1.03, 0.3 + (s[i] - 0.5) * 0.18 + smudge[i] * 0.16, 1];
  });
}

/**
 * Moonlight through a slatted blind, as a light map for the back wall: a
 * slanted window of soft bars, cold, falling off toward its far corner.
 * `rect` is the window's patch in the wall's UV space: [u0, v0, u1, v1].
 */
export function blindLight(size: number, rect: [number, number, number, number], slats = 9): Pixels {
  const [u0, v0, u1, v1] = rect;
  let f = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size; // DataTexture rows run bottom up
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const a = (u - u0) / (u1 - u0);
      // The window is sheared: light comes in at an angle.
      const b = (v - v0) / (v1 - v0) + (a - 0.5) * 0.45;
      if (a < 0 || a > 1 || b < 0 || b > 1) continue;
      const bar = (b * slats) % 1 < 0.58 ? 1 : 0;
      const fall = 0.35 + 0.65 * Math.min(1, (1 - a) * 0.6 + b * 0.7);
      f[y * size + x] = bar * fall;
    }
  }
  // Soften: two box-blur passes each way, so the bars look out of focus.
  const blur = (src: Float32Array, dx: number, dy: number, r: number) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let sum = 0;
        let n = 0;
        for (let k = -r; k <= r; k++) {
          const xx = x + k * dx;
          const yy = y + k * dy;
          if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue;
          sum += src[yy * size + xx];
          n++;
        }
        out[y * size + x] = sum / n;
      }
    return out;
  };
  const r = Math.max(1, Math.round(size / 160));
  for (let i = 0; i < 2; i++) f = blur(blur(f, 1, 0, r), 0, 1, r);
  return data(size, (i, _x, _y, px) => {
    const l = f[i];
    px[i * 4] = clamp(l * 190);
    px[i * 4 + 1] = clamp(l * 214);
    px[i * 4 + 2] = clamp(l * 235);
    px[i * 4 + 3] = 255;
  });
}

export interface RoomTextures {
  walnut: Surface;
  floor: Surface;
  wall: Surface;
  steel: Surface;
  cloth: Surface;
  alu: Surface;
  blinds: Pixels;
}

/** Every texture the room needs. Phones get half the resolution. */
export function roomTextures(phone: boolean): RoomTextures {
  const size = phone ? 256 : 512;
  return {
    walnut: walnut(size, 11),
    floor: concrete(size, 3, { pitting: 0.4 }),
    wall: concrete(size, 21, { streaks: true, pitting: 0.25 }),
    steel: paintedSteel(size, 5),
    cloth: cloth(256, 8),
    alu: brushed(256, 13),
    blinds: blindLight(size, [0.14, 0.04, 0.5, 0.46], 13),
  };
}
