// Draws the room's textures off the main thread (see textures.ts).
import { roomTextures, type RoomTextures } from './textures';

self.onmessage = (e: MessageEvent<{ phone: boolean }>) => {
  const out = roomTextures(e.data.phone);
  const buffers: ArrayBuffer[] = [];
  for (const v of Object.values(out) as RoomTextures[keyof RoomTextures][]) {
    if ('data' in v) buffers.push(v.data.buffer as ArrayBuffer);
    else for (const p of Object.values(v)) buffers.push(p.data.buffer as ArrayBuffer);
  }
  (self as unknown as Worker).postMessage(out, buffers);
};
