// The loadout is built from the `stack` of every project, so it grows when a
// project is added. This file only says where each item goes and how to name
// it; anything it doesn't know lands in Equipment, so a new tool never needs
// a change here (add it to `slotOf` only to file it somewhere better).

export const slots = ['Languages', 'Platforms and frameworks', 'Data and science', 'Equipment'] as const;
export type Slot = (typeof slots)[number];

/** Shown large, in this order, with a readout. */
export const primary: Record<string, string> = {
  'C#': 'Desktop apps on .NET, from one-exe tools to a cloud-backed library system.',
  Python: 'Real-time servers, geospatial models and statistics.',
  TypeScript: 'Websites on Astro, from a law firm’s pages to this 3D file.',
};

/** Stack names that should merge into one item. */
export const aliases: Record<string, string> = {
  '.NET 10': '.NET',
  '.NET 8': '.NET',
};

export const slotOf: Record<string, Slot> = {
  'C#': 'Languages',
  Python: 'Languages',
  JavaScript: 'Languages',
  Java: 'Languages',
  TypeScript: 'Languages',
  GLSL: 'Languages',
  '.NET': 'Platforms and frameworks',
  Windows: 'Platforms and frameworks',
  WinForms: 'Platforms and frameworks',
  FastAPI: 'Platforms and frameworks',
  WebSockets: 'Platforms and frameworks',
  Astro: 'Platforms and frameworks',
  'Cloudflare Pages': 'Platforms and frameworks',
  'Three.js': 'Platforms and frameworks',
  GSAP: 'Platforms and frameworks',
  Lenis: 'Platforms and frameworks',
  'Web Audio': 'Platforms and frameworks',
  SQLite: 'Data and science',
  Firestore: 'Data and science',
  pandas: 'Data and science',
  statsmodels: 'Data and science',
  seaborn: 'Data and science',
  NumPy: 'Data and science',
  GeoPandas: 'Data and science',
  Rasterio: 'Data and science',
  Matplotlib: 'Data and science',
  'Maths and modelling': 'Data and science',
};

/**
 * Skills that don't appear in any stack line. `used` lists project slugs;
 * 'all' means every project with a GitHub link.
 */
export const extras: { name: string; used: string[] | 'all' }[] = [
  { name: 'Git', used: 'all' },
  { name: 'Excel automation', used: ['library-management-system'] },
  { name: 'Maths and modelling', used: ['etosha-protection-simulator', 'is-education-the-way'] },
  { name: 'Java', used: [] },
];
