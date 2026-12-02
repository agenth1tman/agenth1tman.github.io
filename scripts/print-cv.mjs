// Prints the built /cv page to PDF with Playwright.
// Writes dist/umer-shahid-cv.pdf (deployed) and public/umer-shahid-cv.pdf (so
// the dev server serves the same file). Run after `astro build`.
import { readFile, copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const root = 'dist';
const server = await serve(root);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${server.url}/cv/`, { waitUntil: 'networkidle' });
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
