import { getCollection, type CollectionEntry } from 'astro:content';

export type Project = CollectionEntry<'projects'>;

export const hasPage = (p: Project) => p.data.page ?? p.data.featured;

export async function getProjects() {
  const all = await getCollection('projects');
  return all.sort((a, b) => a.data.order - b.data.order);
}

export async function getFeatured() {
  return (await getProjects()).filter((p) => p.data.featured);
}

export async function getArchive() {
  return (await getProjects()).filter((p) => !p.data.featured);
}

/** Projects with a case-study page, in order. NEXT OPERATION walks this list. */
export async function getPaged() {
  return (await getProjects()).filter(hasPage);
}
