// Read-only access to the Notion API: paging, retries and a 60-second timeout per request.
// With NOTION_FIXTURE=1 the same calls read the test data in fixtures/notion/ instead.
import fs from 'node:fs/promises';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
export const FIXTURE = process.env.NOTION_FIXTURE === '1';
export const FIXTURE_DIR = path.join(ROOT, 'fixtures');

const TOKEN = process.env.NOTION_TOKEN;
const API = 'https://api.notion.com/v1';
const NOTION_VERSION = '2025-09-03';

/** Notion ids without dashes, the form used everywhere in content.json. */
export const notionId = (s) => String(s || '').replace(/-/g, '');

export function assertToken() {
  if (!FIXTURE && !TOKEN) {
    throw new Error('NOTION_TOKEN is not set. Add it as a GitHub secret (see the technical concept, section 13.1).');
  }
}

const HINTS = {
  401: ' (the NOTION_TOKEN secret is wrong or expired)',
  404: ' (the integration is not connected to "The Plant Nutrition Repository" page)',
};

async function api(method, route, body) {
  if (FIXTURE) return fixture(route);
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(API + route, {
      method,
      headers: { Authorization: `Bearer ${TOKEN}`, 'Notion-Version': NOTION_VERSION, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(60_000), // a hanging request must not block the build
    });
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      await new Promise((r) => setTimeout(r, Number(res.headers.get('retry-after') || 0) * 1000 || 1000 * attempt));
      continue;
    }
    const detail = await res.json().then((j) => `${j.code}: ${j.message}`, () => '');
    throw new Error(`Notion ${method} ${route} failed with HTTP ${res.status}${HINTS[res.status] || ''}. ${detail}`);
  }
}

async function fixture(route) {
  const m = route.match(/^\/data_sources\/([\w-]+)\/query$/) || route.match(/^\/blocks\/([\w-]+)\/children/);
  if (!m) throw new Error(`No fixture for ${route}`);
  const file = `${route.startsWith('/blocks') ? 'blocks' : 'query'}-${notionId(m[1])}.json`;
  return fs.readFile(path.join(FIXTURE_DIR, 'notion', file), 'utf8').then(JSON.parse).catch(() => ({ results: [], has_more: false }));
}

async function allPages(fetchPage) {
  const results = [];
  let cursor;
  do {
    const page = await fetchPage(cursor);
    results.push(...page.results);
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return results;
}

/** Every entry of a data source whose Progress is one of `statuses`. */
export const queryByStatus = (dataSourceId, statuses) =>
  allPages((cursor) => api('POST', `/data_sources/${dataSourceId}/query`, {
    filter: { or: statuses.map((s) => ({ property: 'Progress', status: { equals: s } })) },
    page_size: 100,
    ...(cursor ? { start_cursor: cursor } : {}),
  }));

/** Every entry of a data source, whatever its status. */
export const queryAll = (dataSourceId) =>
  allPages((cursor) => api('POST', `/data_sources/${dataSourceId}/query`, {
    page_size: 100,
    ...(cursor ? { start_cursor: cursor } : {}),
  }));

/** The blocks of a page body, with nested children (up to five levels, never sub-pages). */
export async function listChildren(blockId, depth = 0) {
  const blocks = await allPages((cursor) =>
    api('GET', `/blocks/${blockId}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`));
  for (const b of blocks) {
    if (b.has_children && !b.children && depth < 4 && !['child_page', 'child_database'].includes(b.type)) {
      b.children = await listChildren(b.id, depth + 1);
    }
  }
  return blocks;
}
