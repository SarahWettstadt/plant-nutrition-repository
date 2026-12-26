// Reads published content from Notion and writes it to src/data/content.json, with every
// image downloaded and optimised into public/media/. Runs before `astro build`; needs the
// read-only NOTION_TOKEN (GitHub secret). With NOTION_FIXTURE=1 it reads fixtures/ instead.
//
// This file holds the content rules; the plumbing lives in scripts/notion/ (API access,
// property readers, page bodies, images, build report).
//
// Safety rules (see the technical concept, section 13.2):
// - only entries with a live Progress are read;
// - a live entry that lacks an essential field is skipped and named in the build report;
// - a renamed or deleted required Notion property stops the build, so the old website stays online.

import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT, assertToken, notionId, queryAll, queryByStatus } from './notion/client.mjs';
import { reader, emptyOf } from './notion/properties.mjs';
import { readBody, hasText } from './notion/blocks.mjs';
import { resetMedia, saveImage, youtubeThumbnail } from './notion/media.mjs';
import { warn, skip, noteUnderReview, notePdfSkipped, writeReport, reportStopped } from './notion/report.mjs';
import { mapName } from '../src/lib/countries.js';

const OUT_JSON = path.join(ROOT, 'src/data/content.json');
const MAP_NAMES = new Set(createRequire(import.meta.url)('world-atlas/countries-110m.json')
  .objects.countries.geometries.map((g) => g.properties.name));

// Progress values. Concepts are live from Published on; PDF Ready and Zenodo published
// also ask for the PDF (technical concept, sections 4 and 7a).
const PUBLISHED = 'Published';
const PDF_READY = 'PDF Ready';
const CONCEPT_LIVE = [PUBLISHED, PDF_READY, 'Zenodo published'];

// Each database with the properties the website cannot work without.
const HUBS = {
  name: 'Hubs',
  source: '0a8f9e8e-0b51-465b-8aba-0c91338df2ec',
  required: ['Hub', 'slug', 'Metadescription', 'Progress'],
};
const CONTRIBUTORS = {
  name: 'Scientific contributors',
  source: '824cbcff-4fb4-4af6-a668-2fb95cfaef81',
  required: ['Scientific contributor name', 'slug', 'Position (w link)', 'Institution', 'Country',
    'Metadescription', 'Head shot', 'Headshot Alt text', 'Progress'],
};
const CONCEPTS = {
  name: 'Concept items',
  source: 'bb5fed83-eaa1-4fbf-9302-adea98b131c1',
  // "Approved by contributor" must exist: it decides visibility, not whether the page is built.
  required: ['Concept title', 'Slug', 'Progress', 'Metadescription', 'Level', 'Published', 'Learning objectives',
    'Key takeaway 1', 'Scientific reference 1', 'Hub', 'Scientific contributor', 'YouTube URL', 'Approved by contributor'],
};

// Earned badges, written by the report script (technical concept, section 13.3). Nothing is
// required here: without this database the website is built without these badges.
const BADGES = { name: 'Badges', source: '442c6ab7-1576-81df-95d4-000b51ada95a', required: [] };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validSlug = (s) => (SLUG.test(s) ? s : null);

function youtubeId(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
    if (u.hostname.endsWith('youtube.com') || u.hostname.endsWith('youtube-nocookie.com')) {
      return u.searchParams.get('v') || u.pathname.match(/\/(?:embed|shorts|live)\/([\w-]{6,})/)?.[1] || null;
    }
  } catch {}
  return null;
}
const doiOf = (raw) => raw.trim().match(/(10\.\d{4,9}\/\S+)$/)?.[1] || null;
const orcidOf = (raw) => {
  const m = raw?.match(/(\d{4}-\d{4}-\d{4}-\d{3}[\dX])/i);
  return m ? `https://orcid.org/${m[1].toUpperCase()}` : null;
};

// ---------- Hubs ----------

async function readHub(page) {
  const r = reader(page, HUBS);
  const h = {
    id: notionId(page.id),
    number: r.uniqueId('ID'),
    name: r.title('Hub'),
    slug: r.text('slug'),
    metadescription: r.text('Metadescription'),
    parent: r.relation('Parent Hub')[0] || null,
  };
  const missing = emptyOf([['Hub name', h.name], ['slug (lowercase-with-hyphens)', validSlug(h.slug)], ['Metadescription', h.metadescription]]);
  if (missing.length) return skip('Hub', h.name, h.id, missing);
  h.body = await readBody(page.id, `Hub "${h.name}"`);
  if (!hasText(h.body)) warn(`Hub "${h.name}": the page body (description) is empty.`);
  return h;
}

// ---------- Scientific contributors ----------

async function readContributor(page) {
  const r = reader(page, CONTRIBUTORS);
  const name = r.title('Scientific contributor name');
  const where = `Contributor "${name}"`;
  const c = {
    id: notionId(page.id),
    number: r.uniqueId('ID'),
    name,
    slug: r.text('slug'),
    position: r.rich('Position (w link)'),
    institution: r.rich('Institution'),
    countries: r.multi('Country'),
    metadescription: r.text('Metadescription'),
    headshotAlt: r.text('Headshot Alt text'),
    orcid: orcidOf(r.url('Orcid')),
    links: { scholar: r.link('Google Scholar'), linkedin: r.link('LinkedIn'), bluesky: r.link('Bluesky') },
  };
  const headshotUrl = r.file('Head shot');
  if (r.url('Orcid') && !c.orcid) warn(`${where}: ORCID "${r.url('Orcid')}" is not a valid ORCID iD and is not shown.`);
  for (const country of c.countries) {
    if (!MAP_NAMES.has(mapName(country))) warn(`${where}: the country "${country}" is not on the world map (check the spelling or tell Claude to add it).`);
  }
  const missing = emptyOf([
    ['Name', name], ['slug (lowercase-with-hyphens)', validSlug(c.slug)], ['Position (w link)', c.position],
    ['Institution', c.institution], ['Country', c.countries], ['Metadescription', c.metadescription],
    ['Head shot', headshotUrl], ['Headshot Alt text', c.headshotAlt],
  ]);
  if (missing.length) return skip('Contributor', name, c.id, missing);
  c.headshot = await saveImage(headshotUrl, where, { maxWidth: 800 });
  c.body = await readBody(page.id, where);
  if (!c.headshot) return skip('Contributor', name, c.id, ['Head shot could not be downloaded']);
  if (!hasText(c.body)) return skip('Contributor', name, c.id, ['bio in the page body']);
  return c;
}

// ---------- Concept items ----------

async function readConcept(page, { hubIds, contributorIds, slugs }) {
  const r = reader(page, CONCEPTS);
  const title = r.title('Concept title');
  const where = `Concept "${title}"`;
  const numbered = (base, n) => Array.from({ length: n }, (_, i) => r.rich(`${base} ${i + 1}`)).filter(Boolean);
  const c = {
    id: notionId(page.id),
    number: r.uniqueId('ID'),
    title,
    slug: r.text('Slug'),
    progress: r.status('Progress'),
    metadescription: r.text('Metadescription'),
    level: r.select('Level'),
    published: r.date('Published'),
    reviewedOn: r.date('Reviewed on'),
    version: r.number('Version No'),
    learningObjectives: r.rich('Learning objectives'),
    keyTakeaways: numbered('Key takeaway', 4),
    references: numbered('Scientific reference', 6),
    faqs: [1, 2].map((i) => ({ q: r.text(`FAQ question ${i}`), a: r.rich(`FAQ answer ${i}`) })).filter((f) => f.q && f.a),
    tags: r.multi('Tags'),
    hubs: r.relation('Hub'),
    contributor: r.relation('Scientific contributor')[0] || null,
    visualAlt: r.text('Scientific visual Alt text'),
    visualCaption: r.rich('Scientific visual caption'),
    youtubeUrl: r.url('YouTube URL'),
    approved: r.check('Approved by contributor'),
  };
  c.youtubeId = youtubeId(c.youtubeUrl);
  // A PDF exists only while Progress is PDF Ready: once the record is on Zenodo, the Zenodo
  // copy is the only one (technical concept, section 7a).
  const wantsPdf = c.progress === PDF_READY;

  // The DOI line appears only once the Zenodo record is published and the contributor has approved.
  c.doi = c.progress === 'Zenodo published' && c.approved ? doiOf(r.text('Zenodo')) : null;
  // The PDF prints the DOI reserved in the Zenodo draft, so it is read for the PDF even before
  // the record is published (technical concept, section 7a).
  const reservedDoi = doiOf(r.text('Zenodo'));
  if (c.progress === 'Zenodo published' && c.approved && !c.doi) {
    warn(`${where}: Progress is "Zenodo published" but the Zenodo field holds no valid DOI, so no DOI link is shown.`);
  }
  if (c.metadescription.length > 155) {
    warn(`${where}: Metadescription has ${c.metadescription.length} characters (limit 155); search engines will cut it.`);
  }

  const liveHubs = c.hubs.filter((h) => hubIds.has(h));
  const slugCheck = !validSlug(c.slug) ? ['Slug (lowercase-with-hyphens)', null]
    : slugs.has(c.slug) ? [`Slug "${c.slug}" is already used by another concept`, null] : ['Slug', c.slug];
  const missing = emptyOf([
    ['Concept title', title], slugCheck, ['Metadescription', c.metadescription],
    ['Level', c.level], ['Published date', c.published], ['Learning objectives', c.learningObjectives],
    ['Key takeaway 1', c.keyTakeaways], ['Scientific reference 1', c.references],
    ['YouTube URL (missing or not a YouTube link)', c.youtubeId],
    [c.hubs.length ? 'Hub (none of its hubs is Published)' : 'Hub', liveHubs],
    [c.contributor ? 'Scientific contributor (not Published or incomplete)' : 'Scientific contributor',
      contributorIds.has(c.contributor) ? c.contributor : null],
  ]);
  if (missing.length) return skip('Concept', title, c.id, missing);
  c.hubs = liveHubs; // the first hub is the primary hub (breadcrumbs, structured data)

  c.body = await readBody(page.id, where);
  if (!hasText(c.body)) return skip('Concept', title, c.id, ['explainer article in the page body']);

  const visualUrl = r.file('Scientific visual');
  if (visualUrl && !c.visualAlt) warn(`${where}: the visual has no Alt text, so it is not shown.`);
  else if (visualUrl) c.visual = await saveImage(visualUrl, where);
  c.thumbnail = (await saveImage(r.file('YouTube thumbnail'), where, { maxWidth: 1280 })) || (await youtubeThumbnail(c.youtubeId, where));

  // Not yet approved: live for the contributor's review, but hidden (technical concept, section 4).
  // PDF: only for approved concepts with PDF Ready or Zenodo published and a reserved DOI.
  c.pdfDoi = null;
  if (!c.approved) {
    noteUnderReview(title, c.slug, c.progress);
    if (wantsPdf) notePdfSkipped(title, c.progress, 'Tick "Approved by contributor" first.');
  } else if (wantsPdf && !reservedDoi) {
    notePdfSkipped(title, c.progress, 'Reserve the DOI in the Zenodo draft and paste it into the Zenodo field first.');
  } else if (wantsPdf) {
    c.pdfDoi = reservedDoi;
  }
  slugs.add(c.slug);
  return c;
}

// ---------- Badges ----------

/**
 * Rows with "Show on website" ticked, linked to the entries on the website by the number of
 * their ID. Any problem is a warning in the build report, never a stopped build.
 */
async function readBadges({ concepts, hubs, contributors }) {
  const idOf = (entries, number) => (number == null ? null : entries.find((e) => e.number === number)?.id ?? null);
  try {
    return (await queryAll(BADGES.source)).map((page) => reader(page, BADGES)).filter((r) => r.check('Show on website')).map((r) => ({
      badge: r.select('Badge'),
      level: r.number('Level'),
      shownOn: r.select('Shown on'),
      concept: idOf(concepts, r.number('Concept ID')),
      contributor: idOf(contributors, r.number('Contributor ID')),
      hub: idOf(hubs, r.number('Hub ID')),
    }));
  } catch (e) {
    warn(/HTTP 404/.test(e.message)
      ? 'Badges: the website key has no access to the Badges database, so only the review badges are shown. In Notion, open the Badges database (not the page Repository data), then ••• → Connections, and add the website\'s integration.'
      : `Badges: the database could not be read, so only the review badges are shown (${e.message}).`);
    return [];
  }
}

// ---------- Build ----------

/** Reads the pages one after another, keeping the ones that pass (order matters for the report). */
async function readAll(pages, read, context) {
  const out = [];
  for (const page of pages) {
    const entry = await read(page, context);
    if (entry) out.push(entry);
  }
  return out;
}

async function main() {
  assertToken();
  await resetMedia();
  await fs.mkdir(path.dirname(OUT_JSON), { recursive: true });

  const [conceptPages, hubPages, contributorPages] = await Promise.all([
    queryByStatus(CONCEPTS.source, CONCEPT_LIVE),
    queryByStatus(HUBS.source, [PUBLISHED]),
    queryByStatus(CONTRIBUTORS.source, [PUBLISHED]),
  ]);
  const hubs = await readAll(hubPages, readHub);
  const contributors = await readAll(contributorPages, readContributor);
  const concepts = await readAll(conceptPages, readConcept, {
    hubIds: new Set(hubs.map((h) => h.id)),
    contributorIds: new Set(contributors.map((c) => c.id)),
    slugs: new Set(),
  });

  const badges = await readBadges({ concepts, hubs, contributors });

  concepts.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
  hubs.sort((a, b) => a.name.localeCompare(b.name));
  contributors.sort((a, b) => a.name.localeCompare(b.name));

  await fs.writeFile(OUT_JSON, JSON.stringify({ concepts, hubs, contributors, badges }, null, 1));
  await writeReport({ concepts, hubs, contributors });
}

main().catch(async (e) => {
  await reportStopped(e);
  process.exit(1);
});
