// Normalise source images before they enter the repo: apply EXIF rotation,
// drop all metadata (phone photos carry GPS), and cap the long edge.
// Usage: node scripts/prep-images.mjs <file> [maxEdge]
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';

const [file, max = '2400'] = process.argv.slice(2);
const input = await readFile(file);
const img = sharp(input).rotate().resize({ width: +max, height: +max, fit: 'inside', withoutEnlargement: true });
const out = file.endsWith('.png') ? await img.png({ compressionLevel: 9 }).toBuffer() : await img.jpeg({ quality: 88, mozjpeg: true }).toBuffer();
await writeFile(file, out);
const m = await sharp(out).metadata();
console.log(file, `${m.width}x${m.height}`, out.length, 'exif:', Boolean(m.exif));
