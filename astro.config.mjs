// @ts-check
import { defineConfig } from 'astro/config';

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
});
