// The case studies' Markdown is written as plain "## Brief / ## Execution /
// ## Outcome" sections. This hast plugin (for Astro's Sätteri Markdown
// processor) wraps each h2 and what follows it in its own <section>, the text
// in a .dsec__body, so the debrief can lay each one out as a file section (a
// sticky numbered label beside the text) and the HUD can count them. Markdown
// without h2s is left alone. Plain .mjs so astro.config can import it.

/** The id a debrief section gets from its heading ("Brief" → "brief"). */
export const sectionSlug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const textOf = (node) => (node.type === 'text' ? node.value : (node.children ?? []).map(textOf).join(''));
const isH2 = (n) => n.type === 'element' && n.tagName === 'h2';

/** Regroup a document's top-level nodes into sections, one per h2. */
export function sectionize(children) {
  if (!children.some(isH2)) return null;
  const out = [];
  let body = null;
  let index = 0;
  for (const node of children) {
    if (!isH2(node)) {
      (body ? body.children : out).push(node);
      continue;
    }
    index += 1;
    const slug = sectionSlug(textOf(node));
    // The name gets its own span, so the label's grid (number over name) holds
    // when the name is split into glyphs to decrypt.
    const heading = {
      ...node,
      properties: { ...node.properties, id: `${slug}-title`, className: ['dsec__title'], dataIndex: String(index).padStart(2, '0') },
      children: [{ type: 'element', tagName: 'span', properties: { className: ['dsec__name'] }, children: node.children }],
    };
    body = { type: 'element', tagName: 'div', properties: { className: ['dsec__body'] }, children: [] };
    out.push({
      type: 'element',
      tagName: 'section',
      properties: { id: slug, className: ['dsec', `dsec--${slug}`], ariaLabelledBy: `${slug}-title` },
      children: [heading, body],
    });
  }
  return out;
}

export const debriefSections = {
  name: 'debrief-sections',
  after(root, ctx) {
    const children = sectionize(root.children);
    if (children) ctx.setField(root, 'children', children);
  },
};
