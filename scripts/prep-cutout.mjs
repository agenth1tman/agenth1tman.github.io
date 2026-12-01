// Cuts the subject out of the white-background portrait for the manifesto
// (context/assets-inbox/my-photos/Photo_WhiteBG.png, kept out of the repo):
// the white is flooded in from the edges (so whites inside the figure, like
// the eyes, stay), the edge is softened, and the picture is graded to a cold,
// contrasty monochrome. Metadata is not carried over. Writes
// src/assets/photos/umer-cutout.png. Run: node scripts/prep-cutout.mjs
import sharp from 'sharp';

const SRC = 'context/assets-inbox/my-photos/Photo_WhiteBG.png';
const OUT = 'src/assets/photos/umer-cutout.png';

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
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(OUT);
console.log(OUT, W, H);
