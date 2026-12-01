// Motion checks for the home page: scroll it the way a visitor would and report
// frame times, flashes per second, console errors and viewport screenshots.
// Usage: node scripts/motion-check.mjs [url] [outDir] [--phone] [--reduce] [--throttle=4] [--shots]
//   --phone     375x812, touch, scrolled with synthesized touch flings
//   --throttle  CPU slowdown factor (4 ≈ a mid-range Android phone)
//   --shots     save a viewport screenshot at each section
//   --hide=sel  hide elements first (bisecting a slowdown)
//   --gpu       composite on the real GPU (Windows, D3D11) instead of SwiftShader
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}`));
const [url = 'http://localhost:3000/', out = '.playwright-mcp/motion'] = args.filter((a) => !a.startsWith('--'));
const phone = !!flag('phone');
const reduce = !!flag('reduce');
const throttle = Number(flag('throttle')?.split('=')[1] ?? 1);
const shots = !!flag('shots');
await mkdir(out, { recursive: true });

// Headless Chromium composites on SwiftShader (a software GPU) by default, which
// makes full-screen layers like the CRT grain look far costlier than they are.
const gpu = !!flag('gpu');
const browser = await chromium.launch(gpu ? { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] } : {});
const context = await browser.newContext({
  viewport: phone ? { width: 375, height: 812 } : { width: 1440, height: 900 },
  deviceScaleFactor: phone ? 3 : 1,
  isMobile: phone,
  hasTouch: phone,
  reducedMotion: reduce ? 'reduce' : 'no-preference',
});
await context.addInitScript(() => {
  // Skip the boot gate (phase 3) so the scroll test starts on the page.
  try {
    sessionStorage.setItem('file.booted', '1');
  } catch {}
  // Frame times and flashes, sampled every animation frame.
  const w = window;
  w.__frames = [];
  w.__flashes = [];
  let last = performance.now();
  let lit = false;
  const loop = (t) => {
    w.__frames.push(t - last);
    last = t;
    let max = 0;
    for (const f of document.querySelectorAll('.flick, .gate-flash')) max = Math.max(max, Number(getComputedStyle(f).opacity));
    if (max > 0.25 && !lit) w.__flashes.push(t);
    lit = max > 0.25;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});

const page = await context.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
const client = await context.newCDPSession(page);
if (throttle > 1) await client.send('Emulation.setCPUThrottlingRate', { rate: throttle });

await page.goto(url, { waitUntil: 'networkidle' });
// --hide=selector: switch an element off to find what a slowdown costs.
const hide = flag('hide')?.slice(7);
if (hide) await page.addStyleTag({ content: `${hide}{display:none!important}` });
await page.waitForTimeout(1500);
await page.evaluate(() => ((window.__frames = []), (window.__flashes = [])));

const height = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const sections = await page.evaluate(() =>
  [...document.querySelectorAll('main > section[id]')].map((s) => ({ id: s.id, top: s.getBoundingClientRect().top + scrollY })),
);
let shot = 0;
const t0 = Date.now();
if (phone) {
  // Touch flings, like a thumb reading down the page. (Input.synthesizeScrollGesture
  // does not scroll a headless mobile page; raw touch events do, with native fling.)
  const touch = (type, y) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 187, y }] });
  while ((await page.evaluate(() => scrollY)) < height - 10) {
    await touch('touchStart', 650);
    for (let s = 1; s <= 10; s++) {
      await touch('touchMove', 650 - s * 40);
      await page.waitForTimeout(16);
    }
    await touch('touchEnd');
    await page.waitForTimeout(350);
    if (shots && sections.length && (await page.evaluate(() => scrollY)) >= sections[0].top - 200) {
      const s = sections.shift();
      await page.waitForTimeout(700);
      await page.screenshot({ path: join(out, `${String(++shot).padStart(2, '0')}-${s.id}.png`) });
    }
    if (Date.now() - t0 > 120000) break;
  }
} else {
  await page.mouse.move(720, 450);
  while ((await page.evaluate(() => scrollY)) < height - 10) {
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(40);
    }
    if (shots && sections.length && (await page.evaluate(() => scrollY)) >= sections[0].top - 200) {
      const s = sections.shift();
      await page.waitForTimeout(900);
      await page.screenshot({ path: join(out, `${String(++shot).padStart(2, '0')}-${s.id}.png`) });
    }
    if (Date.now() - t0 > 120000) break;
  }
}
await page.waitForTimeout(800);

const report = await page.evaluate(() => {
  const f = window.__frames.slice(1).sort((a, b) => a - b);
  const q = (p) => f[Math.min(f.length - 1, Math.floor(f.length * p))]?.toFixed(1);
  // Most flashes inside any one-second window.
  const fl = window.__flashes;
  let worst = 0;
  for (let i = 0; i < fl.length; i++) worst = Math.max(worst, fl.filter((t) => t >= fl[i] && t < fl[i] + 1000).length);
  return {
    frames: f.length,
    p50: q(0.5),
    p95: q(0.95),
    p99: q(0.99),
    over33ms: f.filter((d) => d > 33.4).length,
    over50ms: f.filter((d) => d > 50).length,
    flashes: fl.length,
    maxFlashesPerSecond: worst,
  };
});
console.log(JSON.stringify({ url, phone, reduce, throttle, gpu, ...report, errors }, null, 1));
await browser.close();
