// Renders the TV poster stills (src/assets/tv/poster-*.png) from the live 3D
// scene, so the fallback always matches the set. Run with the dev server up:
//   npm run dev   (in another terminal)
//   node scripts/render-poster.mjs [http://localhost:3000/]
// Uses the real GPU on Windows (D3D11); the chrome over the canvas is hidden.
// Both stills are captured before either file is written: writing an asset
// makes the dev server re-encode it, which would stall the next capture.
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base = process.argv[2] ?? 'http://localhost:3000/';
const out = (name) => fileURLToPath(new URL(`../src/assets/tv/${name}`, import.meta.url));

// Landscape at desktop size; extra-wide for short laptop windows (where the
// 1.6:1 still would crop the lamp and the cart); portrait at a phone's capped
// pixel ratio (1.5). ONLY=poster-ultrawide.png renders just that one.
const shots = [
  { file: 'poster-wide.png', viewport: { width: 1600, height: 1000 }, scale: 1, mobile: false },
  { file: 'poster-ultrawide.png', viewport: { width: 2000, height: 900 }, scale: 1, mobile: false },
  { file: 'poster-tall.png', viewport: { width: 430, height: 932 }, scale: 1.5, mobile: true },
].filter((s) => !process.env.ONLY || s.file === process.env.ONLY);

const captured = [];
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const s of shots) {
  const ctx = await browser.newContext({ viewport: s.viewport, deviceScaleFactor: s.scale, isMobile: s.mobile, hasTouch: s.mobile });
  await ctx.addInitScript(() => {
    sessionStorage.setItem('file.booted', '1');
    globalThis.__fileStill = true; // no lens grain in the still (post.ts)
  });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() !== 'debug' && console.log(' ', m.type(), m.text().slice(0, 200)));
  await page.goto(`${base}?stage=3d`, { waitUntil: 'load', timeout: 60000 });
  await page.addStyleTag({ content: '.site-header, .hudbar, .crt, .dive__cue, .skip-link { display: none !important; }' });
  await page.waitForFunction(() => document.querySelector('canvas.stage')?.style.opacity === '1', null, { timeout: 30000, polling: 250 });
  await page.waitForTimeout(1500);
  captured.push([s.file, await page.screenshot()]);
  await ctx.close();
}
await browser.close();
for (const [file, png] of captured) {
  await writeFile(out(file), png);
  console.log('wrote', file);
}
