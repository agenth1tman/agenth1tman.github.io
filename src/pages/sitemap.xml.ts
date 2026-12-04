import type { APIRoute } from 'astro';
import { getPaged } from '../lib/projects';

// Every public page: home, each case study, the web CV. The 404 stays out.
export const GET: APIRoute = async ({ site }) => {
  const paths = ['/', '/ops/', ...(await getPaged()).map((p) => `/ops/${p.id}/`), '/cv/'];
  const urls = paths.map((p) => `  <url><loc>${new URL(p, site)}</loc></url>`).join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
};
