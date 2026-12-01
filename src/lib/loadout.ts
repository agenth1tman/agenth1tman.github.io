import { aliases, extras, primary, slotOf, slots, type Slot } from '../data/loadout';
import { getProjects, type Project } from './projects';

export type Item = { name: string; used: Project[] };

/** Every technology across all projects, grouped into slots, most-used first. */
export async function getLoadout() {
  const projects = await getProjects();
  const items = new Map<string, Project[]>();
  const add = (name: string, p?: Project) => {
    const key = aliases[name] ?? name;
    const list = items.get(key) ?? [];
    if (p && !list.includes(p)) list.push(p);
    items.set(key, list);
  };

  for (const p of projects) for (const tech of p.data.stack) add(tech, p);
  for (const x of extras) {
    if (x.used === 'all') projects.filter((p) => p.data.links.github).forEach((p) => add(x.name, p));
    else if (x.used.length === 0) add(x.name);
    else x.used.forEach((id) => add(x.name, projects.find((p) => p.id === id)));
  }

  const byUse = (a: Item, b: Item) => b.used.length - a.used.length || a.name.localeCompare(b.name);
  const all: Item[] = [...items].map(([name, used]) => ({ name, used }));
  const lead = Object.keys(primary)
    .map((name) => all.find((i) => i.name === name))
    .filter((i): i is Item => Boolean(i));
  const grouped = slots
    .map((slot) => ({
      slot,
      items: all.filter((i) => !(i.name in primary) && (slotOf[i.name] ?? 'Equipment') === (slot as Slot)).sort(byUse),
    }))
    .filter((g) => g.items.length > 0);

  return { lead, grouped, total: all.length, projectCount: projects.length };
}
