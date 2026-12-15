import content from '../data/content.json';

export const SITE_NAME = 'The Plant Nutrition Repository';
export const TAGLINE = 'How plants feed, explained by the scientists who worked it out.';
// Search engines stay out until launch day (technical concept, 14.1).
export const INDEXING = import.meta.env.INDEXING === 'true' || process.env.INDEXING === 'true';

// Footer year: set by hand, changed only after a major update of the site (SOP section 12).
export const FOOTER_YEAR = 2026;

export const YOUTUBE_CHANNEL = 'https://www.youtube.com/@ScientificPlantNutritionRep';

export const FORMS = {
  feedback: 'https://microcomms.notion.site/38d72ef449e04812a51e777fd0471d8e',
  contribute: 'https://microcomms.notion.site/434c6ab71576816f969de555ac778631',
  contact: 'https://microcomms.notion.site/434c6ab71576817ba5f2ccd0dca594b8',
};

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
/** Link inside the site, respecting the base path. */
export const u = (p = '') => {
  const clean = String(p).replace(/^\//, '');
  return `${BASE}/${clean}`;
};
export const abs = (p, site) => new URL(u(p), site).href;

export const concepts = content.concepts;
export const hubs = content.hubs;
export const contributors = content.contributors;
export const generatedAt = content.generatedAt;

export const hubById = Object.fromEntries(hubs.map((h) => [h.id, h]));
export const contributorById = Object.fromEntries(contributors.map((c) => [c.id, c]));

export const conceptUrl = (c) => u(`concepts/${c.slug}/`);
export const hubUrl = (h) => u(`hubs/${h.slug}/`);
export const contributorUrl = (c) => u(`contributors/${c.slug}/`);

export const conceptsInHub = (hubId) => concepts.filter((c) => c.hubs.includes(hubId));
export const conceptsBy = (personId) => concepts.filter((c) => c.contributor === personId);
export const childHubs = (hubId) => hubs.filter((h) => h.parent === hubId);

export const plain = (rich) => (rich || []).map((r) => r.text).join('').trim();

export const formatDate = (iso) =>
  iso
    ? new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

/** Concepts that share tags (or the primary hub) with this one. */
export function relatedConcepts(c, max = 3) {
  return concepts
    .filter((o) => o.id !== c.id)
    .map((o) => ({
      o,
      score: o.tags.filter((t) => c.tags.includes(t)).length * 2 + (o.hubs[0] === c.hubs[0] ? 1 : 0),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((x) => x.o);
}

/** Plain text of a Notion page body (for search). */
export function blocksText(blocks = []) {
  return blocks
    .map((b) => [plain(b.rich), plain(b.caption), b.children ? blocksText(b.children) : ''].filter(Boolean).join(' '))
    .filter(Boolean)
    .join(' ');
}

export const hubsOfPerson = (personId) => {
  const ids = [];
  for (const c of conceptsBy(personId)) for (const h of c.hubs) if (!ids.includes(h)) ids.push(h);
  return ids.map((id) => hubById[id]).filter(Boolean);
};

/** Parent chain of a hub, top first. */
export function hubAncestors(hub) {
  const chain = [];
  let cur = hub.parent ? hubById[hub.parent] : null;
  while (cur && !chain.includes(cur)) { chain.unshift(cur); cur = cur.parent ? hubById[cur.parent] : null; }
  return chain;
}

/**
 * The transcript lives in the Notion page body as a toggle (or toggle heading) whose
 * title starts with "Transcript". The concept layout shows it below the explainer.
 */
export function splitTranscript(blocks = []) {
  const i = blocks.findIndex(
    (b) => (b.type === 'toggle' || b.toggleable) && /^\s*transcript/i.test(plain(b.rich))
  );
  if (i === -1) return { body: blocks, transcript: null };
  return { body: blocks.filter((_, j) => j !== i), transcript: blocks[i] };
}
