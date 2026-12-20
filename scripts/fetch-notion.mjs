// Reads published content from Notion and writes it to src/data/content.json,
// downloading and optimising every image into public/media/.
//
// Runs before `astro build`. Needs the read-only NOTION_TOKEN (GitHub secret).
// With NOTION_FIXTURE=1 it reads local test data from fixtures/ instead of Notion.
//
// Safety rules (see the technical concept, section 13.2):
// - only entries with a published Progress are read;
// - a published entry that lacks an essential field is skipped and named in the build report;
// - a renamed or deleted Notion property stops the build, so the old website stays online.

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { createRequire } from 'node:module';
const MAP_NAMES = new Set(createRequire(import.meta.url)('world-atlas/countries-110m.json').objects.countries.geometries.map((g) => g.properties.name));
const MAP_ALIAS = { 'Türkiye': 'Turkey', 'United States': 'United States of America' };

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT_JSON = path.join(ROOT, 'src/data/content.json');
const MEDIA_DIR = path.join(ROOT, 'public/media');
const REPORT_JSON = path.join(ROOT, 'public/build-report.json');
const FIXTURE_DIR = path.join(ROOT, 'fixtures');

const FIXTURE = process.env.NOTION_FIXTURE === '1';
const TOKEN = process.env.NOTION_TOKEN;
const API = 'https://api.notion.com/v1';
const NOTION_VERSION = '2025-09-03';

const DATA_SOURCES = {
  concepts: 'bb5fed83-eaa1-4fbf-9302-adea98b131c1',
  hubs: '0a8f9e8e-0b51-465b-8aba-0c91338df2ec',
  contributors: '824cbcff-4fb4-4af6-a668-2fb95cfaef81',
};

// Concept statuses that mean "live on the website" (technical concept, 7a).
const CONCEPT_LIVE = ['Published', 'PDF Ready', 'Zenodo published'];

const report = {
  startedAt: new Date().toISOString(),
  source: FIXTURE ? 'fixture' : 'notion',
  counts: {},
  skipped: [],
  warnings: [],
  underReview: [],
  pdfSkipped: [],
};

const id = (s) => String(s || '').replace(/-/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Notion access ----------

async function api(method, route, body) {
  if (FIXTURE) return fixtureApi(method, route, body);
  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = await fetch(API + route, {
      method,
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        'Notion-Version': NOTION_VERSION,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(60_000), // a hanging request must not block the build
    });
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      const wait = Number(res.headers.get('retry-after') || 0) * 1000 || 1000 * attempt;
      await sleep(wait);
      continue;
    }
    let detail = '';
    try {
      const j = await res.json();
      detail = `${j.code}: ${j.message}`;
    } catch {}
    const hint =
      res.status === 401
        ? ' (the NOTION_TOKEN secret is wrong or expired)'
        : res.status === 404
          ? ' (the integration is not connected to "The Plant Nutrition Repository" page)'
          : '';
    throw new Error(`Notion ${method} ${route} failed with HTTP ${res.status}${hint}. ${detail}`);
  }
}

async function fixtureApi(method, route) {
  let file;
  let m;
  if ((m = route.match(/^\/data_sources\/([\w-]+)\/query$/))) file = `query-${id(m[1])}.json`;
  else if ((m = route.match(/^\/blocks\/([\w-]+)\/children/))) file = `blocks-${id(m[1])}.json`;
  else throw new Error(`No fixture for ${method} ${route}`);
  try {
    return JSON.parse(await fs.readFile(path.join(FIXTURE_DIR, 'notion', file), 'utf8'));
  } catch {
    return { results: [], has_more: false };
  }
}

async function queryAll(dataSourceId, filter) {
  const results = [];
  let cursor;
  do {
    const page = await api('POST', `/data_sources/${dataSourceId}/query`, {
      filter,
      page_size: 100,
      ...(cursor ? { start_cursor: cursor } : {}),
    });
    results.push(...page.results);
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return results;
}

async function listChildren(blockId, depth = 0) {
  const blocks = [];
  let cursor;
  do {
    const qs = `?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`;
    const page = await api('GET', `/blocks/${blockId}/children${qs}`);
    blocks.push(...page.results);
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  for (const b of blocks) {
    if (b.has_children && !b.children && depth < 4 && !['child_page', 'child_database'].includes(b.type)) {
      b.children = await listChildren(b.id, depth + 1);
    }
  }
  return blocks;
}

// ---------- Property readers ----------
// A missing property means it was renamed or deleted in Notion: stop the build.

// Properties the website cannot work without. If one of these is missing (renamed or
// deleted in Notion), the build stops. Any other missing property only gives a warning.
const REQUIRED = {
  'Concept items': ['Concept title', 'Slug', 'Progress', 'Metadescription', 'Level', 'Published',
    'Learning objectives', 'Key takeaway 1', 'Scientific reference 1', 'Hub', 'Scientific contributor',
    'YouTube URL', 'Approved by contributor'], // the checkbox must exist; it controls visibility, not whether the page is built
  Hubs: ['Hub', 'slug', 'Metadescription', 'Progress'],
  'Scientific contributors': ['Scientific contributor name', 'slug', 'Position (w link)', 'Institution',
    'Country', 'Metadescription', 'Head shot', 'Headshot Alt text', 'Progress'],
};
const warnedMissing = new Set();

function prop(page, name, dbName) {
  const p = page.properties?.[name];
  if (p) return p;
  if (REQUIRED[dbName]?.includes(name)) {
    throw new Error(
      `Property "${name}" not found in ${dbName}. Was it renamed or deleted in Notion? ` +
        `The website was not updated; the previous version stays online.`
    );
  }
  const key = `${dbName}/${name}`;
  if (!warnedMissing.has(key)) {
    warnedMissing.add(key);
    report.warnings.push(`Optional property "${name}" no longer exists in ${dbName}; the website ignores it.`);
  }
  return null;
}

const richOf = (arr = []) =>
  arr.map((t) => ({
    text: t.plain_text ?? t.text?.content ?? '',
    href: t.href || t.text?.link?.url || null,
    b: !!t.annotations?.bold,
    i: !!t.annotations?.italic,
    c: !!t.annotations?.code,
    s: !!t.annotations?.strikethrough,
    u: !!t.annotations?.underline,
  }));
const plainOf = (rich) => rich.map((r) => r.text).join('').trim();

function reader(page, dbName) {
  const get = (name) => prop(page, name, dbName);
  return {
    title: (n) => plainOf(richOf(get(n)?.title)),
    rich: (n) => {
      const r = richOf(get(n)?.rich_text);
      return plainOf(r) ? r : null;
    },
    text: (n) => plainOf(richOf(get(n)?.rich_text)),
    status: (n) => get(n)?.status?.name ?? null,
    select: (n) => get(n)?.select?.name ?? null,
    multi: (n) => (get(n)?.multi_select || []).map((o) => o.name),
    date: (n) => get(n)?.date?.start ?? null,
    check: (n) => !!get(n)?.checkbox,
    number: (n) => get(n)?.number ?? null,
    url: (n) => get(n)?.url || null,
    relation: (n) => (get(n)?.relation || []).map((r) => id(r.id)),
    files: (n) =>
      (get(n)?.files || []).map((f) => ({
        name: f.name,
        url: f.type === 'external' ? f.external?.url : f.file?.url,
      })),
  };
}

// ---------- Images ----------

const mediaCache = new Map();

async function saveImage(url, { maxWidth = 1600 } = {}) {
  if (!url) return null;
  const key = url.split('?')[0];
  if (mediaCache.has(key)) return mediaCache.get(key);
  let buf;
  if (url.startsWith('fixture://')) {
    buf = await fs.readFile(path.join(FIXTURE_DIR, 'files', url.slice('fixture://'.length)));
  } else {
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`Image download failed (HTTP ${res.status})`);
    buf = Buffer.from(await res.arrayBuffer());
  }
  const hash = crypto.createHash('sha1').update(key).digest('hex').slice(0, 16);
  let result;
  if (/\.svg$/i.test(key)) {
    const file = `${hash}.svg`;
    await fs.writeFile(path.join(MEDIA_DIR, file), buf);
    result = { src: `media/${file}`, width: null, height: null };
  } else {
    const file = `${hash}.webp`;
    const img = sharp(buf).rotate().resize({ width: maxWidth, withoutEnlargement: true });
    const { data, info } = await img.webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    await fs.writeFile(path.join(MEDIA_DIR, file), data);
    result = { src: `media/${file}`, width: info.width, height: info.height };
  }
  mediaCache.set(key, result);
  return result;
}

async function trySaveImage(url, where, opts) {
  try {
    return await saveImage(url, opts);
  } catch (e) {
    report.warnings.push(`${where}: image could not be saved (${e.message}).`);
    return null;
  }
}

// ---------- Page body (blocks) ----------

const SUPPORTED = new Set([
  'paragraph', 'heading_1', 'heading_2', 'heading_3', 'bulleted_list_item',
  'numbered_list_item', 'quote', 'callout', 'divider', 'image', 'toggle', 'code', 'to_do',
]);

async function normaliseBlocks(blocks, where) {
  const out = [];
  for (const b of blocks) {
    // Columns: keep their content, ignore the column layout
    if (b.type === 'column_list' || b.type === 'column') {
      if (b.children?.length) out.push(...(await normaliseBlocks(b.children, where)));
      continue;
    }
    // Toggles for YouTube (captions, description) are working material, never shown on the website
    if ((b.type === 'toggle' || (b.type.startsWith('heading_') && b[b.type]?.is_toggleable)) &&
        /^\s*youtube/i.test(plainOf(richOf(b[b.type]?.rich_text)))) continue;
    // Meeting notes (raw transcripts) belong on the private task page, never on the website
    if (b.type === 'meeting_notes' || b.type === 'transcription') {
      report.warnings.push(`${where}: a meeting-notes block in the page body was left out; it belongs on the task page.`);
      continue;
    }
    // The template's heading "Article" only marks where the article starts
    if (b.type.startsWith('heading_') && /^\s*article\s*$/i.test(plainOf(richOf(b[b.type]?.rich_text)))) continue;
    if (!SUPPORTED.has(b.type)) {
      report.warnings.push(`${where}: a "${b.type}" block in the page body is not shown on the website yet.`);
      continue;
    }
    const data = b[b.type] || {};
    const node = { type: b.type };
    if (b.type === 'image') {
      const url = data.type === 'external' ? data.external?.url : data.file?.url;
      node.image = await trySaveImage(url, where);
      node.caption = richOf(data.caption);
      if (!node.image) continue;
    } else if (b.type !== 'divider') {
      node.rich = richOf(data.rich_text);
      if (b.type === 'callout') node.icon = data.icon?.emoji || null;
      if (b.type === 'to_do') node.checked = !!data.checked;
      if (b.type === 'code') node.language = data.language || null;
      if (b.type.startsWith('heading_') && data.is_toggleable) node.toggleable = true;
    }
    if (b.children?.length) node.children = await normaliseBlocks(b.children, where);
    out.push(node);
  }
  return out;
}

const bodyHasText = (nodes) =>
  nodes.some((n) => (n.rich && plainOf(n.rich)) || n.image || (n.children && bodyHasText(n.children)));

// ---------- Helpers ----------

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function youtubeId(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
    if (u.hostname.endsWith('youtube.com') || u.hostname.endsWith('youtube-nocookie.com')) {
      if (u.searchParams.get('v')) return u.searchParams.get('v');
      const m = u.pathname.match(/\/(?:embed|shorts|live)\/([\w-]{6,})/);
      if (m) return m[1];
    }
  } catch {}
  return null;
}

function normaliseDoi(raw) {
  if (!raw) return null;
  const m = raw.trim().match(/(10\.\d{4,9}\/\S+)$/);
  return m ? m[1] : null;
}

function normaliseOrcid(raw) {
  if (!raw) return null;
  const m = raw.match(/(\d{4}-\d{4}-\d{4}-\d{3}[\dX])/i);
  return m ? `https://orcid.org/${m[1].toUpperCase()}` : null;
}

function skip(kind, title, notionId, reasons) {
  report.skipped.push({ kind, title: title || '(untitled)', notionId, reasons });
}

// ---------- Main ----------

async function main() {
  if (!FIXTURE && !TOKEN) {
    throw new Error('NOTION_TOKEN is not set. Add it as a GitHub secret (see the technical concept, section 13.1).');
  }
  await fs.rm(MEDIA_DIR, { recursive: true, force: true });
  await fs.mkdir(MEDIA_DIR, { recursive: true });
  await fs.mkdir(path.dirname(OUT_JSON), { recursive: true });

  const statusFilter = (names) => ({
    or: names.map((n) => ({ property: 'Progress', status: { equals: n } })),
  });

  const [rawConcepts, rawHubs, rawContributors] = await Promise.all([
    queryAll(DATA_SOURCES.concepts, statusFilter(CONCEPT_LIVE)),
    queryAll(DATA_SOURCES.hubs, statusFilter(['Published'])),
    queryAll(DATA_SOURCES.contributors, statusFilter(['Published'])),
  ]);

  // Hubs
  const hubs = [];
  for (const page of rawHubs) {
    const r = reader(page, 'Hubs');
    const h = {
      id: id(page.id),
      name: r.title('Hub'),
      slug: r.text('slug'),
      metadescription: r.text('Metadescription'),
      parent: r.relation('Parent Hub')[0] || null,
    };
    const missing = [];
    if (!h.name) missing.push('Hub name');
    if (!SLUG_RE.test(h.slug)) missing.push('slug (lowercase-with-hyphens)');
    if (!h.metadescription) missing.push('Metadescription');
    if (missing.length) { skip('Hub', h.name, h.id, missing); continue; }
    h.body = await normaliseBlocks(await listChildren(page.id), `Hub "${h.name}"`);
    if (!bodyHasText(h.body)) report.warnings.push(`Hub "${h.name}": the page body (description) is empty.`);
    hubs.push(h);
  }

  // Contributors
  const contributors = [];
  for (const page of rawContributors) {
    const r = reader(page, 'Scientific contributors');
    const name = r.title('Scientific contributor name');
    const c = {
      id: id(page.id),
      name,
      slug: r.text('slug'),
      position: r.rich('Position (w link)'),
      institution: r.rich('Institution'),
      countries: r.multi('Country'),
      metadescription: r.text('Metadescription'),
      headshotAlt: r.text('Headshot Alt text'),
      orcid: normaliseOrcid(r.url('Orcid')),
      googleScholar: r.rich('Google Scholar'),
      linkedin: r.rich('LinkedIn'),
      bluesky: r.rich('Bluesky'),
    };
    const headshotFile = r.files('Head shot')[0];
    const missing = [];
    if (!name) missing.push('Name');
    if (!SLUG_RE.test(c.slug)) missing.push('slug (lowercase-with-hyphens)');
    if (!c.position) missing.push('Position (w link)');
    if (!c.institution) missing.push('Institution');
    if (!c.countries.length) missing.push('Country');
    if (!c.metadescription) missing.push('Metadescription');
    if (!headshotFile) missing.push('Head shot');
    if (!c.headshotAlt) missing.push('Headshot Alt text');
    if (r.url('Orcid') && !c.orcid) report.warnings.push(`Contributor "${name}": ORCID "${r.url('Orcid')}" is not a valid ORCID iD and is not shown.`);
    for (const country of c.countries) {
      if (!MAP_NAMES.has(MAP_ALIAS[country] || country)) report.warnings.push(`Contributor "${name}": the country "${country}" is not on the world map (check the spelling or tell Claude to add it).`);
    }
    if (missing.length) { skip('Contributor', name, c.id, missing); continue; }
    c.headshot = await trySaveImage(headshotFile.url, `Contributor "${name}"`, { maxWidth: 800 });
    c.body = await normaliseBlocks(await listChildren(page.id), `Contributor "${name}"`);
    if (!c.headshot) { skip('Contributor', name, c.id, ['Head shot could not be downloaded']); continue; }
    if (!bodyHasText(c.body)) { skip('Contributor', name, c.id, ['bio in the page body']); continue; }
    contributors.push(c);
  }

  const hubIds = new Set(hubs.map((h) => h.id));
  const contributorIds = new Set(contributors.map((c) => c.id));

  // Concepts
  const concepts = [];
  const seenSlugs = new Set();
  for (const page of rawConcepts) {
    const r = reader(page, 'Concept items');
    const title = r.title('Concept title');
    const progress = r.status('Progress');
    const nums = (base, n) => Array.from({ length: n }, (_, i) => r.rich(`${base} ${i + 1}`)).filter(Boolean);
    const c = {
      id: id(page.id),
      title,
      slug: r.text('Slug'),
      progress,
      metadescription: r.text('Metadescription'),
      level: r.select('Level'),
      published: r.date('Published'),
      reviewedOn: r.date('Reviewed on'),
      version: r.number('Version No'),
      learningObjectives: r.rich('Learning objectives'),
      keyTakeaways: nums('Key takeaway', 4),
      references: nums('Scientific reference', 6),
      faqs: [1, 2]
        .map((i) => ({ q: r.text(`FAQ question ${i}`), a: r.rich(`FAQ answer ${i}`) }))
        .filter((f) => f.q && f.a),
      tags: r.multi('Tags'),
      hubs: r.relation('Hub'),
      contributor: r.relation('Scientific contributor')[0] || null,
      visualAlt: r.text('Scientific visual Alt text'),
      visualCaption: r.rich('Scientific visual caption'),
      youtubeUrl: r.url('YouTube URL'),
      approved: r.check('Approved by contributor'),
    };
    c.youtubeId = youtubeId(c.youtubeUrl);
    const rawDoi = r.text('Zenodo');
    c.doi = progress === 'Zenodo published' && c.approved ? normaliseDoi(rawDoi) : null;
    if (progress === 'Zenodo published' && c.approved && !c.doi) {
      report.warnings.push(`Concept "${title}": Progress is "Zenodo published" but the Zenodo field holds no valid DOI, so no DOI link is shown.`);
    }

    const missing = [];
    if (!title) missing.push('Concept title');
    if (!SLUG_RE.test(c.slug)) missing.push('Slug (lowercase-with-hyphens)');
    else if (seenSlugs.has(c.slug)) missing.push(`Slug "${c.slug}" is already used by another concept`);
    if (!c.metadescription) missing.push('Metadescription');
    if (!c.level) missing.push('Level');
    if (!c.published) missing.push('Published date');
    if (!c.learningObjectives) missing.push('Learning objectives');
    if (!c.keyTakeaways.length) missing.push('Key takeaway 1');
    if (!c.references.length) missing.push('Scientific reference 1');
    if (!c.youtubeId) missing.push('YouTube URL (missing or not a YouTube link)');
    const liveHubs = c.hubs.filter((h) => hubIds.has(h));
    if (!c.hubs.length) missing.push('Hub');
    else if (!liveHubs.length) missing.push('Hub (none of its hubs is Published)');
    if (!c.contributor) missing.push('Scientific contributor');
    else if (!contributorIds.has(c.contributor)) missing.push('Scientific contributor (not Published or incomplete)');
    if (c.metadescription.length > 155) report.warnings.push(`Concept "${title}": Metadescription has ${c.metadescription.length} characters (limit 155); search engines will cut it.`);
    if (missing.length) { skip('Concept', title, c.id, missing); continue; }
    c.hubs = liveHubs; // first hub = primary hub (breadcrumbs, structured data)

    const where = `Concept "${title}"`;
    c.body = await normaliseBlocks(await listChildren(page.id), where);
    if (!bodyHasText(c.body)) { skip('Concept', title, c.id, ['explainer article in the page body']); continue; }

    const visualFile = r.files('Scientific visual')[0];
    if (visualFile && !c.visualAlt) {
      report.warnings.push(`${where}: the visual has no Alt text, so it is not shown.`);
    } else if (visualFile) {
      c.visual = await trySaveImage(visualFile.url, where);
    }
    const thumbFile = r.files('YouTube thumbnail')[0];
    if (thumbFile) c.thumbnail = await trySaveImage(thumbFile.url, where, { maxWidth: 1280 });
    if (!c.thumbnail && !FIXTURE) {
      for (const size of ['maxresdefault', 'hqdefault']) {
        c.thumbnail = await saveImage(`https://i.ytimg.com/vi/${c.youtubeId}/${size}.jpg`, { maxWidth: 1280 }).catch(() => null);
        if (c.thumbnail) break;
      }
      if (!c.thumbnail) report.warnings.push(`${where}: no YouTube thumbnail could be downloaded.`);
    }
    if (!c.approved) {
      // Live but under review: built, but hidden from lists, search, structured data and crawlers
      report.underReview.push({ title, slug: c.slug, progress });
      if (progress === 'PDF Ready' || progress === 'Zenodo published') {
        report.pdfSkipped.push({ title, progress });
      }
    } else if (progress === 'PDF Ready' || progress === 'Zenodo published') {
      report.warnings.push(`${where}: Progress is "${progress}", but the PDF export is not built yet (later build step).`);
    }
    seenSlugs.add(c.slug);
    concepts.push(c);
  }

  concepts.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
  hubs.sort((a, b) => a.name.localeCompare(b.name));
  contributors.sort((a, b) => a.name.localeCompare(b.name));

  report.counts = {
    concepts: concepts.length,
    hubs: hubs.length,
    contributors: contributors.length,
    underReview: report.underReview.length,
    skipped: report.skipped.length,
    warnings: report.warnings.length,
  };
  report.finishedAt = new Date().toISOString();

  await fs.writeFile(
    OUT_JSON,
    JSON.stringify({ generatedAt: report.finishedAt, concepts, hubs, contributors }, null, 1)
  );
  const { underReview, pdfSkipped, ...publicReport } = report;
  await fs.writeFile(REPORT_JSON, JSON.stringify(publicReport, null, 2));
  await writeSummary();
}

async function writeSummary() {
  const lines = [
    '## Build report',
    '',
    `Published: ${report.counts.concepts} concepts (${report.counts.underReview} under review), ${report.counts.hubs} hubs, ${report.counts.contributors} contributors.`,
    '',
  ];
  if (report.underReview.length) {
    lines.push('### Live but under review (not approved by the contributor yet)', '');
    lines.push('Reachable only by their address, hidden from lists, search and search engines.', '');
    for (const c of report.underReview) lines.push(`- **${c.title}**: /concepts/${c.slug}/ (Progress: ${c.progress})`);
    lines.push('');
  }
  if (report.pdfSkipped.length) {
    lines.push('### PDF not built: Progress set, but not approved by the contributor', '');
    for (const c of report.pdfSkipped) lines.push(`- **${c.title}** (Progress: ${c.progress}). Tick "Approved by contributor" first.`);
    lines.push('');
  }
  if (report.skipped.length) {
    lines.push('### Left out (fix in Notion, then rebuild)', '');
    for (const s of report.skipped) lines.push(`- **${s.kind} "${s.title}"**: missing or invalid: ${s.reasons.join('; ')}`);
    lines.push('');
  }
  if (report.warnings.length) {
    lines.push('### Warnings', '');
    for (const w of report.warnings) lines.push(`- ${w}`);
    lines.push('');
  }
  const text = lines.join('\n');
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, text + '\n');
}

main().catch(async (e) => {
  console.error(`\nBUILD STOPPED: ${e.message}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    await fs.appendFile(
      process.env.GITHUB_STEP_SUMMARY,
      `## Build stopped\n\n${e.message}\n\nThe previous version of the website stays online.\n`
    );
  }
  process.exit(1);
});
