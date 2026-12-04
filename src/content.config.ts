import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { drawerIds } from './data/drawers';

// "YYYY-MM" or "YYYY". Kept as strings so YAML never turns them into dates.
const month = z.string().regex(/^\d{4}(-\d{2})?$/);

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      // A short name for the browser tab ("Etosha"); defaults to the title.
      short: z.string().optional(),
      code: z.string().regex(/^OP-\d{2}$/),
      order: z.number(),
      // One of the top files on the home page (and the CV). Every project is in the archive (/ops/).
      featured: z.boolean().default(false),
      // Generate an /ops/<slug> case study. Defaults to true.
      page: z.boolean().optional(),
      // The archive drawer it is filed in (src/data/drawers.ts).
      drawer: z.enum(drawerIds),
      date: month.optional(),
      dateEnd: z.union([month, z.literal('present')]).optional(),
      status: z.enum(['DEPLOYED', 'ACTIVE', 'CONCLUDED']),
      classification: z.string(),
      team: z.string().optional(),
      stack: z.array(z.string()),
      summary: z.string(),
      outcome: z.string(),
      // One line for the archive, the CV and the page's description.
      line: z.string(),
      links: z
        .object({
          github: z.url().optional(),
          download: z.url().optional(),
          demo: z.url().optional(),
          // A live website (the project is the site).
          site: z.url().optional(),
        })
        .default({}),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      coverKind: z.enum(['screen', 'figure', 'map']).default('screen'),
      media: z
        .array(z.object({ src: image(), alt: z.string(), kind: z.enum(['screen', 'figure', 'map']).default('screen') }))
        .default([]),
    }),
});

const awards = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/awards' }),
  schema: z.object({
    title: z.string(),
    placement: z.string(),
    date: month.optional(),
    issuer: z.string(),
    detail: z.string(),
    figure: z.object({ value: z.number(), prefix: z.string().optional(), suffix: z.string().optional(), label: z.string() }).optional(),
    project: reference('projects').optional(),
    link: z.url().optional(),
    order: z.number(),
    tier: z.enum(['gold', 'silver', 'citation']),
  }),
});

const roles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/roles' }),
  schema: z.object({
    title: z.string(),
    org: z.string(),
    dates: z.string().optional(),
    scale: z.object({ value: z.number(), suffix: z.string().optional(), label: z.string() }).optional(),
    summary: z.string().optional(),
    order: z.number(),
    kind: z.enum(['main', 'minor', 'volunteer']),
  }),
});

export const collections = { projects, awards, roles };
