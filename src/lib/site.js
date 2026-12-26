import fs from 'node:fs';
import content from '../data/content.json';
import { conceptBadges, contributorBadges } from './badges.js';

export const SITE_NAME = 'The Plant Nutrition Repository';
export const TAGLINE = 'How plants feed, explained by the experts who worked it out.';
// Search engines stay out until launch day (technical concept, 13.4).
export const INDEXING = import.meta.env.INDEXING === 'true' || process.env.INDEXING === 'true';

// Footer year: set by hand, changed only after a major update of the site (SOP section 12).
export const FOOTER_YEAR = 2026;

export const YOUTUBE_CHANNEL = 'https://www.youtube.com/@ScientificPlantNutritionRep';

export const FORMS = {
  feedback: 'https://microcomms.notion.site/43cc6ab71576807e8359e8b34a1908bf',
  contribute: 'https://microcomms.notion.site/434c6ab71576816f969de555ac778631',
  contact: 'https://microcomms.notion.site/43cc6ab71576808298f1da82fa8846c6',
};

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
/** Link inside the site, respecting the base path. */
export const u = (p = '') => {
  const clean = String(p).replace(/^\//, '');
  return `${BASE}/${clean}`;
};
export const abs = (p, site) => new URL(u(p), site).href;

// Every live concept gets a page. Concepts not yet approved by their contributor are
// "under review": reachable only by their address, never listed, searched, counted or
// shown to crawlers (technical concept, section 4).
/** @type {import('./types').Concept[]} */
export const allConcepts = content.concepts;
export const concepts = allConcepts.filter((c) => c.approved);
export const isUnderReview = (c) => !c.approved;

// A hub or contributor whose concepts are all under review is hidden the same way.
// One without any concept stays visible.
const onlyUnderReview = (belongs) => allConcepts.some(belongs) && !concepts.some(belongs);

/** @type {import('./types').Hub[]} */
export const allHubs = content.hubs;
export const isHubHidden = (h) => onlyUnderReview((c) => c.hubs.includes(h.id));
export const hubs = allHubs.filter((h) => !isHubHidden(h));

/** @type {import('./types').Contributor[]} */
export const allContributors = content.contributors;
export const isContributorHidden = (p) => onlyUnderReview((c) => c.contributor === p.id);
export const contributors = allContributors.filter((p) => !isContributorHidden(p));

export const hubById = Object.fromEntries(allHubs.map((h) => [h.id, h]));
export const contributorById = Object.fromEntries(allContributors.map((c) => [c.id, c]));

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

// Badges (src/lib/badges.js holds the rules). Sarah's designs are the files in public/badges/.
const badgeFiles = fs.readdirSync('public/badges').filter((f) => f.endsWith('.svg'));
const today = new Date().toISOString().slice(0, 10);
export const badgesOfConcept = (c) => conceptBadges(c, content.badges, badgeFiles, today);
export const badgesOfPerson = (p) => contributorBadges(p, conceptsBy(p.id), hubs, content.badges, badgeFiles);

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
