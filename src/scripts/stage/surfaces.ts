// The room's textures as Three.js textures: drawn in a worker when possible
// (textures.worker.ts), on the main thread if not. Also the manila case-folder
// card, which needs a 2D canvas and is small.
import { CanvasTexture, DataTexture, RepeatWrapping, SRGBColorSpace, RGBAFormat, UnsignedByteType, LinearMipmapLinearFilter, LinearFilter, type Texture } from 'three';
import { rng, roomTextures, type Pixels, type RoomTextures, type Surface } from './textures';

function texture({ size, data }: Pixels, srgb: boolean): Texture {
  const t = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const surface = (s: Surface) => ({ map: texture(s.map, true), normalMap: texture(s.normalMap, false), orm: texture(s.orm, false) });

async function draw(phone: boolean): Promise<RoomTextures> {
  try {
    const worker = new Worker(new URL('./textures.worker.ts', import.meta.url), { type: 'module' });
    return await new Promise<RoomTextures>((resolve, reject) => {
      worker.onmessage = (e) => {
        resolve(e.data);
        worker.terminate();
      };
      worker.onerror = reject;
      worker.postMessage({ phone });
    });
  } catch {
    return roomTextures(phone);
  }
}

let drawn: ReturnType<typeof make> | null = null;

/** Drawn once per visit; every set piece shares them (and their GPU uploads). */
export function roomSurfaces(phone: boolean) {
  return (drawn ??= make(phone));
}

async function make(phone: boolean) {
  const t = await draw(phone);
  return {
    walnut: surface(t.walnut),
    floor: surface(t.floor),
    wall: surface(t.wall),
    steel: surface(t.steel),
    cloth: surface(t.cloth),
    alu: surface(t.alu),
    blinds: texture(t.blinds, false),
  };
}

/** Manila card for the case folders, with a typed tab label and a red stamp. */
export function folderCard(label: string, stamp: boolean) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const g = c.getContext('2d')!;
  g.fillStyle = '#b79c6b';
  g.fillRect(0, 0, 512, 384);
  const r = rng(label.length * 31 + 7);
  for (let i = 0; i < 3500; i++) {
    g.fillStyle = `rgba(${r() > 0.5 ? '80,60,30' : '230,215,180'},${r() * 0.08})`;
    g.fillRect(r() * 512, r() * 384, 1 + r() * 3, 1 + r() * 3);
  }
  // A coffee ring, because every real file has one.
  g.strokeStyle = 'rgba(90,60,30,0.18)';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(360, 250, 52, 0.3, Math.PI * 1.85);
  g.stroke();
  g.fillStyle = '#e8e2cf';
  g.fillRect(40, 40, 230, 54);
  g.fillStyle = '#1b1a16';
  g.font = '30px "Departure Mono", monospace';
  g.fillText(label, 54, 78);
  if (stamp) {
    g.save();
    g.translate(150, 230);
    g.rotate(-0.12);
    g.strokeStyle = 'rgba(225,37,27,0.82)';
    g.fillStyle = 'rgba(225,37,27,0.82)';
    g.lineWidth = 7;
    g.strokeRect(-110, -36, 260, 72);
    g.font = 'bold 40px "Archivo Variable", Arial Narrow, sans-serif';
    g.fillText('CLASSIFIED', -92, 14);
    g.restore();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

