// Prints the built /cv page to PDF with Playwright.
// Writes dist/umer-shahid-cv.pdf (deployed) and public/umer-shahid-cv.pdf (so
// the dev server serves the same file). Run after `astro build`.
import { createServer } from 'node:http';
import { readFile, copyFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';

const root = 'dist';
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.avif': 'image/avif', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

const server = createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([\/])+/, '');
  if (!extname(path)) path = join(path, 'index.html');
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { port } = server.address();

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${port}/cv/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const out = join(root, 'umer-shahid-cv.pdf');
await page.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true });
await browser.close();
server.close();

await mkdir('public', { recursive: true });
await copyFile(out, join('public', 'umer-shahid-cv.pdf'));
const pages = ((await readFile(out)).toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
console.log(`CV printed to ${out} (${pages} page${pages === 1 ? '' : 's'})`);
if (pages > 1) console.warn('Warning: the CV no longer fits on one page. Tighten src/pages/cv.astro.');
