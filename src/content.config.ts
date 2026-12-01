import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// "YYYY-MM" or "YYYY". Kept as strings so YAML never turns them into dates.
const month = z.string().regex(/^\d{4}(-\d{2})?$/);

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      code: z.string().regex(/^OP-\d{2}$/),
      order: z.number(),
      featured: z.boolean().default(false),
      // Generate an /ops/<slug> case study. Defaults to `featured`.
      page: z.boolean().optional(),
      date: month.optional(),
      dateEnd: z.union([month, z.literal('present')]).optional(),
      status: z.enum(['DEPLOYED', 'ACTIVE', 'CONCLUDED']),
      classification: z.string(),
      team: z.string().optional(),
      stack: z.array(z.string()),
      summary: z.string(),
      outcome: z.string(),
      // One line for the archive list and the CV.
      line: z.string(),
      links: z
        .object({
          github: z.url().optional(),
          download: z.url().optional(),
          demo: z.url().optional(),
        })
        .default({}),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      coverKind: z.enum(['screen', 'figure', 'map']).default('screen'),
      // 'night' recolours light-themed screenshots into the page's ink and red.
      grade: z.enum(['none', 'night']).default('none'),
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
