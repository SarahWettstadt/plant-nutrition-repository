// Reading Notion properties by name. A required property that is missing (renamed or deleted
// in Notion) stops the build, so the previous website stays online; a missing optional one
// only gives one warning per database.
import { notionId } from './client.mjs';
import { richOf, plainOf } from './blocks.mjs';
import { warn } from './report.mjs';

const warned = new Set();

/** Property readers for one Notion page of database `db` ({ name, required }). */
export function reader(page, db) {
  const get = (name) => {
    const p = page.properties?.[name];
    if (p) return p;
    if (db.required.includes(name)) {
      throw new Error(`Property "${name}" not found in ${db.name}. Was it renamed or deleted in Notion? ` +
        'The website was not updated; the previous version stays online.');
    }
    if (!warned.has(`${db.name}/${name}`)) {
      warned.add(`${db.name}/${name}`);
      warn(`Optional property "${name}" no longer exists in ${db.name}; the website ignores it.`);
    }
    return null;
  };
  const rich = (n) => richOf(get(n)?.rich_text);
  return {
    title: (n) => plainOf(richOf(get(n)?.title)),
    text: (n) => plainOf(rich(n)),
    rich: (n) => (plainOf(rich(n)) ? rich(n) : null),
    /** A link from a text property: its first link, or the text itself if it is a web address. */
    link: (n) => {
      const r = rich(n);
      const href = r.find((t) => t.href)?.href || (plainOf(r).startsWith('http') ? plainOf(r) : null);
      return href ? { href, label: plainOf(r) } : null;
    },
    status: (n) => get(n)?.status?.name ?? null,
    select: (n) => get(n)?.select?.name ?? null,
    multi: (n) => (get(n)?.multi_select || []).map((o) => o.name),
    date: (n) => get(n)?.date?.start ?? null,
    check: (n) => !!get(n)?.checkbox,
    number: (n) => get(n)?.number ?? null,
    /** The number of a unique ID property, for example 12 for CI-12. */
    uniqueId: (n) => get(n)?.unique_id?.number ?? null,
    url: (n) => get(n)?.url || null,
    relation: (n) => (get(n)?.relation || []).map((r) => notionId(r.id)),
    file: (n) => {
      const f = get(n)?.files?.[0];
      return f ? (f.type === 'external' ? f.external?.url : f.file?.url) : null;
    },
  };
}

/** Labels of the required values that are empty. */
export const emptyOf = (checks) =>
  checks.filter(([, value]) => value == null || value === '' || (Array.isArray(value) && !value.length)).map(([label]) => label);
