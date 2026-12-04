// The archive desk (/ops/): its drawers, in the order they are numbered. A
// project goes in a drawer through `drawer:` in its file, and a drawer with
// nothing filed in it stays locked. Spares have no name and a blank card
// until they are given one (`certifications` is a spare kept for them: give
// it a name when the first certificate is filed). The desk has nine drawers (stage/desk.ts and the
// cabinet on the page both lay out nine); a tenth needs a second cabinet.

export interface Drawer {
  id: string;
  /** On the drawer's card and its label. Unset: an unassigned spare. */
  name?: string;
  /** One line on the drawer's label: what is (or will be) filed in it. */
  about: string;
}

export const drawers = [
  { id: 'software', name: 'Desktop software', about: 'Programs that run on your own PC: one-exe tools and a school library system.' },
  { id: 'web', name: 'Web and real time', about: 'Built for the browser: a live trading floor, a law firm’s website and this site.' },
  { id: 'models', name: 'Models and data', about: 'Numbers with a question behind them: competition models and statistics.' },
  { id: 'certifications', about: 'Unassigned. Locked until there is something to file.' },
  { id: 'ai', name: 'AI', about: 'The next objective. Reserved for the first AI projects.' },
  { id: 'spare-6', about: 'Unassigned. Locked until there is something to file.' },
  { id: 'spare-7', about: 'Unassigned. Locked until there is something to file.' },
  { id: 'spare-8', about: 'Unassigned. Locked until there is something to file.' },
  { id: 'spare-9', about: 'Unassigned. Locked until there is something to file.' },
] as const satisfies readonly Drawer[];

export type DrawerId = (typeof drawers)[number]['id'];
export const drawerIds = drawers.map((d) => d.id) as [DrawerId, ...DrawerId[]];
