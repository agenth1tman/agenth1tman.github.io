// @ts-check
import { defineConfig } from 'astro/config';

// Served from the root of agenth1tman.github.io. When the custom domain lands,
// change `site` and add public/CNAME (see context/build-log.md).
export default defineConfig({
  site: 'https://agenth1tman.github.io',
  base: '/',
  output: 'static',
  trailingSlash: 'ignore',
  server: { port: 3000 },
  image: { layout: 'constrained' },
  devToolbar: { enabled: false },
});
