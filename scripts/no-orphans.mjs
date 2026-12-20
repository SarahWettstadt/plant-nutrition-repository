// After `astro build`: keep the last two words of every heading together, so no heading ends
// on a single word (design SOP, section 5 "Phones and tablets"). Headings still fill the first
// line as far as possible. Works on the finished HTML in dist/, so it also covers headings
// that come from the Notion page body.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const HEADING = /(<h[1-6]\b[^>]*>)([\s\S]*?)(<\/h[1-6]>)/g;

// Replace the last ordinary space that sits in text (not inside a tag) and has a word after it.
function glueLastTwoWords(inner) {
  const parts = inner.split(/(<[^>]+>)/); // text and tags alternate
  for (let i = parts.length - 1; i >= 0; i--) {
    if (parts[i].startsWith('<')) continue;
    const text = parts[i];
    const m = text.match(/^([\s\S]*\S) +(\S[\s\S]*)$/);
    if (m) { parts[i] = `${m[1]}&nbsp;${m[2]}`; return parts.join(''); }
    if (/\S/.test(text)) return inner; // only one word left in this text run: leave the heading as it is
  }
  return inner;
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
  const out = html.replace(HEADING, (_, open, inner, close) => open + glueLastTwoWords(inner) + close);
  if (out !== html) { await writeFile(file, out); changed++; }
}
console.log(`no-orphans: headings checked, ${changed} pages updated.`);
