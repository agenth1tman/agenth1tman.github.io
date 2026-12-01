// Blurred stand-ins for screenshots: a 24px-wide WebP inlined as a data URI,
// so a plate has its colours the moment the HTML arrives and the real image
// fades in over them. Made at build time with sharp (which Astro already uses).
import sharp from 'sharp';
import type { ImageMetadata } from 'astro';

const made = new Map<string, Promise<string | undefined>>();

export function placeholder(image: ImageMetadata): Promise<string | undefined> {
  // Astro keeps the source path on imported images, unlisted.
  const path = (image as ImageMetadata & { fsPath?: string }).fsPath;
  if (!path) return Promise.resolve(undefined);
  let p = made.get(path);
  if (!p) {
    p = sharp(path)
      .resize(24)
      .webp({ quality: 40 })
      .toBuffer()
      .then((b) => `data:image/webp;base64,${b.toString('base64')}`)
      .catch(() => undefined);
    made.set(path, p);
  }
  return p;
}
