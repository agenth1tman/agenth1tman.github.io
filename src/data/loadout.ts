// Skills, grouped like a loadout. Each item points at the projects where it
// was used (project slugs from src/content/projects), never a percentage.
export type LoadoutItem = { name: string; readout: string; used: string[] };
export type LoadoutSlot = { slot: string; items: LoadoutItem[] };

export const loadout: LoadoutSlot[] = [
  {
    slot: 'Primary',
    items: [
      { name: 'C#', readout: 'Desktop apps on .NET, from one-exe tools to a cloud-backed library system.', used: ['sheaf', 'library-management-system', 'housekeeper'] },
      { name: 'Python', readout: 'Real-time servers, geospatial models and statistics.', used: ['stock-exchange-terminal', 'etosha-protection-simulator', 'is-education-the-way'] },
    ],
  },
  {
    slot: 'Secondary',
    items: [
      { name: 'Web', readout: 'HTML, CSS and JavaScript frontends that run on any phone.', used: ['stock-exchange-terminal'] },
      { name: 'FastAPI', readout: 'Async APIs and WebSockets for live data.', used: ['stock-exchange-terminal'] },
    ],
  },
  {
    slot: 'Equipment',
    items: [
      { name: 'Git', readout: 'Version control on every project; the public ones are linked here.', used: ['sheaf', 'stock-exchange-terminal', 'library-management-system'] },
      { name: 'Firestore', readout: 'A shared cloud database across library computers.', used: ['library-management-system'] },
      { name: 'Excel automation', readout: 'Reports exported straight to spreadsheets.', used: ['library-management-system'] },
    ],
  },
  {
    slot: 'Intel',
    items: [
      { name: 'Maths and modelling', readout: 'Optimisation, satellite data and hypothesis tests.', used: ['etosha-protection-simulator', 'is-education-the-way'] },
    ],
  },
];
