// Share cards (og:image), made at build time. src/pages/og-card/[slug].astro
// lays out a 1200×630 card in the site's own type, colour and pictures; once the
// build is done, this integration opens each card in headless Chromium (the
// Playwright install the CV print already uses), saves it as dist/og/<slug>.png
// and deletes the card pages, so they are never published. Without Chromium
// the build still succeeds, with a warning and no cards.
import { mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { serve } from './serve.mjs';

const CARD = 'og-card';

export function ogImages() {
  return {
    name: 'og-images',
    hooks: {
      'astro:build:done': async ({ dir, pages, logger }) => {
        const root = fileURLToPath(dir);
        const slugs = pages.map((p) => p.pathname.match(new RegExp(`^${CARD}/([^/]+)/?$`))?.[1]).filter(Boolean);
        if (!slugs.length) return;
        try {
          const { chromium } = await import('playwright');
          const server = await serve(root);
          const browser = await chromium.launch();
          try {
            const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
            await mkdir(join(root, 'og'), { recursive: true });
            for (const slug of slugs) {
              await page.goto(`${server.url}/${CARD}/${slug}/`, { waitUntil: 'networkidle' });
              await page.evaluate(() => document.fonts.ready);
              await page.screenshot({ path: join(root, 'og', `${slug}.png`), type: 'png' });
            }
            logger.info(`${slugs.length} share cards written to og/`);
          } finally {
            await browser.close();
            server.close();
          }
        } catch (e) {
          logger.warn(`Share cards skipped (${String(e).split('\n')[0]}). Run \`npx playwright install chromium\`.`);
        }
        await rm(join(root, CARD), { recursive: true, force: true });
      },
    },
  };
}
