// Which badges a concept or contributor page shows (design SOP, section 5, Badges; technical
// concept, section 13.3). Pure functions, tested in fixtures/badges.test.mjs.

/** Badges with levels: the ending of their file names and the alt text for a level. */
const LEVELS = {
  Watched: { file: /^(\d+)_views\.svg$/i, alt: (n) => `Watched more than ${n} times` },
  'Global reach': { file: /^(\d+)_countr(?:y|ies)\.svg$/i, alt: (n) => `Viewed in at least ${n} countries` },
  Cited: { file: /^(\d+)_citations?\.svg$/i, alt: (n) => (n === '1' ? 'Cited at least once' : `Cited at least ${n} times`) },
  'Concepts published': { file: /^(\d+)_concepts_published\.svg$/i, alt: (n) => `At least ${n} concepts published` },
};
const FOUNDING = 'Founding hub contributor';
const CONCEPT_BADGES = ['Watched', 'Global reach', 'Cited'];

const named = (files, name) => files.find((f) => f.toLowerCase() === `${name}.svg`);
const andList = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0]);

/** The highest level that is both earned and designed (a level has a design if its file exists). */
function levelBadge(badge, rows, files) {
  const earned = Math.max(0, ...rows.filter((r) => r.badge === badge).map((r) => r.level || 0));
  const { file, alt } = LEVELS[badge];
  const best = files.map((f) => ({ f, level: Number(f.match(file)?.[1]) }))
    .filter((d) => d.level && d.level <= earned)
    .sort((a, b) => b.level - a.level)[0];
  return best ? { file: best.f, alt: alt(best.level.toLocaleString('en-GB')) } : null;
}

/** A date plus some months, never running into the following month (31 January + 1 = 28 February). */
function addMonths(iso, months) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

/** "Recently reviewed" for one month, then "Up to date" until 12 months after the review. */
function reviewBadge(reviewedOn, today, files) {
  if (!reviewedOn || reviewedOn.slice(0, 10) > today) return null;
  if (today <= addMonths(reviewedOn, 1)) {
    const file = named(files, 'recently_reviewed');
    return file ? { file, alt: 'Reviewed within the last month' } : null;
  }
  const file = named(files, 'up_to_date');
  return file && today <= addMonths(reviewedOn, 12) ? { file, alt: 'Up to date: reviewed within the last 12 months' } : null;
}

/** Badges of one concept. Concepts that are not approved never show any. */
export function conceptBadges(concept, rows, files, today) {
  if (!concept.approved) return [];
  const own = rows.filter((r) => r.shownOn === 'Concept' && r.concept === concept.id);
  return [...CONCEPT_BADGES.map((b) => levelBadge(b, own, files)), reviewBadge(concept.reviewedOn, today, files)].filter(Boolean);
}

/**
 * Badges of one contributor. `concepts` are their approved concepts and `hubs` the listed hubs.
 * Someone who founded several hubs gets one badge whose alt text names them all.
 */
export function contributorBadges(person, concepts, hubs, rows, files) {
  if (!concepts.length) return [];
  const own = rows.filter((r) => r.shownOn === 'Contributor' && r.contributor === person.id);
  const ids = new Set(concepts.map((c) => c.id));
  const ofConcepts = rows.filter((r) => r.shownOn === 'Concept' && ids.has(r.concept));
  const founded = hubs.filter((h) => own.some((r) => r.badge === FOUNDING && r.hub === h.id)).map((h) => h.name);
  const foundingFile = named(files, 'founding_hub_contributor');
  const founding = founded.length && foundingFile
    ? { file: foundingFile, alt: `Founding contributor of the ${founded.length > 1 ? 'hubs' : 'hub'} ${andList(founded)}` } : null;
  return [founding, levelBadge('Concepts published', own, files),
    ...CONCEPT_BADGES.map((b) => levelBadge(b, ofConcepts, files))].filter(Boolean);
}
