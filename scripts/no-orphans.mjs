// After `astro build`, two small typography fixes on the finished HTML in dist/ (design SOP,
// section 5 "Phones and tablets"):
// 1. No heading ends on a single word: the last two words of a heading with three or more words
//    are kept together. Headings still fill the first line as far as possible. Headings inside
//    cards are left alone, because cards are narrow.
// 2. Words and names never break across lines: hyphenated words ("Nebraska-Lincoln",
//    "marker-assisted", "2000-2007") are kept together. Web addresses are left breakable, so a
//    long link can never push the page sideways.
// Working on dist/ also covers text that comes from Notion.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const HEADING = /(<h[1-6]\b[^>]*>)([\s\S]*?)(<\/h[1-6]>)/g;
const CARD = /<article class="card[\s\S]*?<\/article>/g;
const HYPHENATED = /[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)+/gu;
const SKIP_INSIDE = new Set(['script', 'style', 'svg', 'title', 'textarea']);

function glueLastTwoWords(inner) {
  const words = inner.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length < 3) return inner; // a two-word heading would become one unbreakable unit
  const parts = inner.split(/(<[^>]+>)/); // text and tags alternate
  for (let i = parts.length - 1; i >= 0; i--) {
    if (parts[i].startsWith('<')) continue;
    const m = parts[i].match(/^([\s\S]*\S) +(\S[\s\S]*)$/);
    if (m) { parts[i] = `${m[1]}&nbsp;${m[2]}`; return parts.join(''); }
    if (/\S/.test(parts[i])) return inner; // only one word left in this text run
  }
  return inner;
}

// Part of a web address or email: something like "/", "." or "@" right before or after it.
function inAddress(text, start, end) {
  const before = text.slice(Math.max(0, start - 1), start);
  const after = text.slice(end, end + 2);
  return /[/.@:]/.test(before) || /^[/@]/.test(after) || /^\.\w/.test(after);
}

// Wrap hyphenated words in body text in <span class="nowrap">; never inside tags or scripts.
function keepHyphenatedWords(html) {
  const bodyStart = html.indexOf('<body');
  if (bodyStart < 0) return html;
  const parts = html.slice(bodyStart).split(/(<[^>]+>)/);
  const open = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part.startsWith('<')) {
      const m = part.match(/^<(\/?)([a-zA-Z0-9]+)/);
      if (m && SKIP_INSIDE.has(m[2].toLowerCase()) && !part.endsWith('/>')) {
        if (m[1]) open.pop(); else open.push(m[2]);
      }
      continue;
    }
    if (open.length || !part.includes('-')) continue;
    parts[i] = part.replace(HYPHENATED, (word, offset, text) =>
      inAddress(text, offset, offset + word.length) ? word : `<span class="nowrap">${word}</span>`);
  }
  return html.slice(0, bodyStart) + parts.join('');
}

async function* htmlFiles(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* htmlFiles(path);
    else if (entry.name.endsWith('.html')) yield path;
  }
}

let changed = 0;
for await (const file of htmlFiles(DIST)) {
  const html = await readFile(file, 'utf8');
  const cards = [...html.matchAll(CARD)].map((m) => [m.index, m.index + m[0].length]);
  const inCard = (i) => cards.some(([a, b]) => i >= a && i < b);
  let out = html.replace(HEADING, (all, open, inner, close, offset) =>
    inCard(offset) ? all : open + glueLastTwoWords(inner) + close);
  out = keepHyphenatedWords(out);
  if (out !== html) { await writeFile(file, out); changed++; }
}
console.log(`no-orphans: headings and hyphenated words checked, ${changed} pages updated.`);
