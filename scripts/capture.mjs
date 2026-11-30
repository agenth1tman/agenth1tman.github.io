// Full-page screenshots for review, with lazy images loaded first.
// Usage: node scripts/capture.mjs <url> <outDir> [1440x900,375x812] [--reduce]
// Writes <outDir>/<w>.png plus <outDir>/<w>-<n>.png slices (1800px tall) to read.
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const [url, out = '.impeccable/review', sizes = '1440x900,375x812'] = process.argv.slice(2);
const reduce = process.argv.includes('--reduce');
await mkdir(out, { recursive: true });
const browser = await chromium.launch();

for (const size of sizes.split(',')) {
  const [width, height] = size.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    document.querySelectorAll('img[loading=lazy]').forEach((i) => (i.loading = 'eager'));
    await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r)))));
    await Promise.all([...document.images].map((i) => i.decode().catch(() => null)));
    await document.fonts.ready;
  });
  const file = join(out, `${width}.png`);
  await page.screenshot({ path: file, fullPage: true });
  const meta = await sharp(file).metadata();
  const slice = 1800;
  for (let i = 0; i * slice < meta.height; i++) {
    await sharp(file)
      .extract({ left: 0, top: i * slice, width: meta.width, height: Math.min(slice, meta.height - i * slice) })
      .resize({ width: Math.min(meta.width, 900) })
      .toFile(join(out, `${width}-${i}.png`));
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(`${file} ${meta.width}x${meta.height} slices=${Math.ceil(meta.height / slice)} overflowX=${overflow}`);
  await page.close();
}
await browser.close();
