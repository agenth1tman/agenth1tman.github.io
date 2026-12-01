// Who the site is about and where to reach them. Read by the layout, the
// contact terminal and /cv.
export const site = {
  name: 'Umer Shahid',
  fullName: 'Chaudhry Muhammad Umer Shahid',
  codename: 'agenth1tman',
  title: 'Umer Shahid, student developer in Lahore',
  description:
    'Student developer in Lahore heading into CS and AI. Projects include Sheaf, an offline PDF workshop; a trading floor 80+ students competed on; and a gold-medal conservation model.',
  city: 'Lahore',
  readout: 'LHR 31.52N 74.35E',
  // Assembled in the browser so the plain address is not in the HTML.
  email: { user: 'umer.ch.5112', domain: 'gmail.com' },
  github: { handle: 'agenth1tman', url: 'https://github.com/agenth1tman' },
  linkedin: { handle: 'chumer', url: 'https://www.linkedin.com/in/chumer/' },
  cv: '/umer-shahid-cv.pdf',
};

// Home page sections in scroll order (the interlude is not counted). The HUD
// counter and nav read this.
export const sections = [
  { id: 'top', label: 'Signal' },
  { id: 'file', label: 'Subject file' },
  { id: 'operations', label: 'Operations' },
  { id: 'commendations', label: 'Commendations' },
  { id: 'service', label: 'Service record' },
  { id: 'loadout', label: 'Loadout' },
  { id: 'objective', label: 'Next objective' },
  { id: 'contact', label: 'Contact' },
] as const;

export const nav = [
  { href: '/#file', label: 'File' },
  { href: '/#operations', label: 'Ops' },
  { href: '/#loadout', label: 'Loadout' },
  { href: '/#contact', label: 'Contact' },
];

export function sectionIndex(id: (typeof sections)[number]['id']) {
  const i = sections.findIndex((s) => s.id === id);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(i + 1)} / ${pad(sections.length)}`;
}
