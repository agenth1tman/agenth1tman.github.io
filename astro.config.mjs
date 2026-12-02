// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { debriefSections } from './src/lib/debrief.mjs';
import { ogImages } from './scripts/og.mjs';

// Served at the root of the custom domain, umers.dev (GitHub Pages; the domain
// is set in the repo's Pages settings, since the Actions deploy ignores a CNAME
// file). agenth1tman.github.io redirects here.
export default defineConfig({
  site: 'https://umers.dev',
  base: '/',
  output: 'static',
  trailingSlash: 'ignore',
  server: { port: 3000 },
  image: { layout: 'constrained' },
  devToolbar: { enabled: false },
  // Pages are fetched on hover, so the cut between pages (motion/cut.ts) is
  // over before the next page is needed.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  markdown: { processor: satteri({ hastPlugins: [debriefSections] }) },
  integrations: [ogImages()],
});
