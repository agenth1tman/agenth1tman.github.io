import { getImage } from 'astro:assets';
import { drawers } from '../data/drawers';
import { getProjects, type Project } from './projects';
import { formatRange, pad } from './format';

/** The desk lays out nine drawers: four in each pedestal and one over the knee hole. */
export const DESK_DRAWERS = 9;

/**
 * Where drawer `i` (0-based) sits on the desk: pedestal column 1 (left) or 3
 * (right) and row 1–4 from the top, alternating so the first drawers are the
 * top ones; the ninth is the centre drawer (column 2). The 3D desk uses the
 * same order (stage/desk.ts).
 */
export function slotOf(i: number) {
  return i < 8 ? { col: i % 2 ? 3 : 1, row: Math.floor(i / 2) + 1 } : { col: 2, row: 1 };
}

/** When a file was last worked on, for sorting newest first ("present" sorts first). */
const latest = (p: Project) => (p.data.dateEnd === 'present' ? '9999' : (p.data.dateEnd ?? p.data.date ?? '0000'));

export async function getArchive() {
  if (drawers.length > DESK_DRAWERS) throw new Error(`src/data/drawers.ts lists ${drawers.length} drawers; the desk has ${DESK_DRAWERS}.`);
  const projects = await getProjects();
  const filed = drawers.map((d, i) => ({
    ...d,
    no: pad(i + 1),
    slot: slotOf(i),
    files: projects.filter((p) => p.data.drawer === d.id),
  }));
  const newest = [...projects].sort((a, b) => latest(b).localeCompare(latest(a)) || a.data.order - b.data.order);
  return { drawers: filed, projects, newest, inUse: filed.filter((d) => d.files.length).length };
}

/** What the 3D desk needs (archive.ts → stage/desk.ts), as JSON on the page. */
export async function deskData(archive: Awaited<ReturnType<typeof getArchive>>) {
  return Promise.all(
    archive.drawers.map(async (d) => ({
      no: d.no,
      name: d.name ?? '',
      about: d.about,
      files: await Promise.all(
        d.files.map(async (p) => ({
          slug: p.id,
          code: p.data.code,
          title: p.data.title,
          date: dateOf(p),
          line: p.data.line,
          cover: p.data.cover ? (await getImage({ src: p.data.cover, width: Math.min(720, p.data.cover.width), format: 'webp', quality: 72 })).src : '',
          w: p.data.cover?.width ?? 4,
          h: p.data.cover?.height ?? 3,
        })),
      ),
    })),
  );
}

export const dateOf = (p: Project) => formatRange(p.data.date, p.data.dateEnd);
