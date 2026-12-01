// Cuts the subject out of the white-background portrait for the manifesto,
// and makes a solid black silhouette of the same cut, cropped where the
// shoulders meet the photo's edges so it is a whole bust with a flat base
// (context/assets-inbox/my-photos/Photo_WhiteBG.png, kept out of the repo):
// the white is flooded in from the edges (so whites inside the figure, like
// the eyes, stay), the edge is softened, and the picture is graded to a cold,
// contrasty monochrome. Metadata is not carried over. Writes
// src/assets/photos/umer-cutout.png. Run: node scripts/prep-cutout.mjs
import sharp from 'sharp';

const SRC = 'context/assets-inbox/my-photos/Photo_WhiteBG.png';
const OUT = 'src/assets/photos/umer-cutout.png';
const SIL = 'src/assets/photos/umer-silhouette.png';

const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
// How much each pixel looks like the white backdrop: bright and colourless.
const bg = new Float32Array(W * H);
for (let i = 0; i < W * H; i++) {
  const r = data[i * 3];
  const g = data[i * 3 + 1];
  const b = data[i * 3 + 2];
  const lo = Math.min(r, g, b);
  const sat = (Math.max(r, g, b) - lo) / 255;
  bg[i] = Math.max(0, Math.min(1, (lo - 232) / 16)) * Math.max(0, 1 - sat * 8);
}
// Flood from the border through backdrop-like pixels.
const seen = new Uint8Array(W * H);
const stack = [];
for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
while (stack.length) {
  const i = stack.pop();
  if (seen[i] || bg[i] < 0.35) continue;
  seen[i] = 1;
  const x = i % W;
  if (x > 0) stack.push(i - 1);
  if (x < W - 1) stack.push(i + 1);
  if (i >= W) stack.push(i - W);
  if (i < W * (H - 1)) stack.push(i + W);
}
// Alpha: the flooded backdrop goes; its soft edge fades by how white it is.
const alpha = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) alpha[i] = Math.round(255 * (seen[i] ? 1 - bg[i] : 1));
// The backdrop also shows through the gaps between the curls, cut off from the
// border. Above the brow (so the whites of the eyes stay), anything pale and
// colourless goes too, by how pale it is.
const BROW = Math.round(H * 0.29);
for (let y = 0; y < BROW; y++) {
  const fade = Math.min(1, (BROW - y) / 24);
  for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const lo = Math.min(r, g, b);
    const sat = (Math.max(r, g, b) - lo) / 255;
    const pale = Math.max(0, Math.min(1, (lo - 150) / 60)) * Math.max(0, 1 - sat * 6) * fade;
    alpha[i] = Math.min(alpha[i], Math.round(255 * (1 - pale)));
  }
}
// Lower down, the same for pale pixels close to the backdrop only (the curls
// over the ears); the eyes are far from it.
const NEAR = 28;
const close = await sharp(Buffer.from(seen.map((v) => v * 255)), { raw: { width: W, height: H, channels: 1 } })
  .blur(NEAR / 2)
  .extractChannel(0)
  .raw()
  .toBuffer();
for (let i = BROW * W; i < W * H; i++) {
  if (close[i] < 8) continue;
  const r = data[i * 3];
  const g = data[i * 3 + 1];
  const b = data[i * 3 + 2];
  const lo = Math.min(r, g, b);
  const sat = (Math.max(r, g, b) - lo) / 255;
  const pale = Math.max(0, Math.min(1, (lo - 170) / 50)) * Math.max(0, 1 - sat * 7);
  alpha[i] = Math.min(alpha[i], Math.round(255 * (1 - pale)));
}
const softAlpha = await sharp(alpha, { raw: { width: W, height: H, channels: 1 } }).blur(0.8).extractChannel(0).raw().toBuffer();

// The grade: monochrome, contrast up, the shadows a little cold.
const grey = await sharp(SRC).removeAlpha().grayscale().linear(1.28, -28).raw().toBuffer();
const out = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  const v = grey[i];
  const cold = Math.max(0, 1 - v / 140) * 10;
  out[i * 4] = Math.max(0, v - cold);
  out[i * 4 + 1] = Math.max(0, v - cold * 0.4);
  out[i * 4 + 2] = Math.min(255, v + cold * 0.3);
  // Choke the edge a little, so no white fringe from the backdrop glows on dark grounds.
  out[i * 4 + 3] = Math.max(0, Math.min(255, ((softAlpha[i] - 105) / 150) * 255));
}
// The backdrop's white still tints the edge (the hair glows on a dark ground):
// within a few pixels of the cut, take each pixel's darkest neighbour instead.
const R = 4;
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (out[i * 4 + 3] === 0) continue;
    let near = false;
    let min = 255;
    for (let dy = -R; dy <= R; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= H) continue;
      for (let dx = -R; dx <= R; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= W) continue;
        const j = yy * W + xx;
        if (out[j * 4 + 3] < 128) near = true;
        else if (grey[j] < min) min = grey[j];
      }
    }
    if (!near || grey[i] <= min) continue;
    const t = 0.85;
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(out[i * 4 + c] * (1 - t) + Math.min(out[i * 4 + c], min) * t);
  }
}
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(OUT);
// The silhouette: the cut's alpha, crisp, in black, down to the first row
// where the figure reaches both edges of the photo.
let base = H;
for (let y = 0; y < H; y++) {
  if (out[(y * W) * 4 + 3] > 128 && out[(y * W + W - 1) * 4 + 3] > 128) {
    base = y + 1;
    break;
  }
}
const sil = Buffer.alloc(W * base * 4);
for (let i = 0; i < W * base; i++) {
  const a = out[i * 4 + 3];
  // Steepen the soft edge to about a pixel, so it reads as a cut-paper shape.
  sil[i * 4 + 3] = Math.max(0, Math.min(255, (a - 128) * 3 + 128));
}
await sharp(sil, { raw: { width: W, height: base, channels: 4 } }).png({ compressionLevel: 9 }).toFile(SIL);
console.log(OUT, W, H, SIL, W, base);
