// Concept PDFs for Zenodo (technical concept, section 7a). Runs after `astro build`:
// prints every page in dist/print/ to dist/pdf/[slug].pdf with a headless browser (A4, running
// citation header, "Page x of y" footer, tagged PDF so the alt text is kept), sets the PDF
// metadata, then deletes dist/print/ so the print pages are never published.
// A failed PDF never stops the website: it is named in the build report and the build goes on.
import fs from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { citation } from '../src/lib/pdf.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const BASE = (process.env.BASE ?? '/plant-nutrition-repository').replace(/\/$/, '');
const SITE = (process.env.SITE || 'https://sarahwettstadt.github.io') + BASE;

const content = JSON.parse(readFileSync(path.join(ROOT, 'src/data/content.json'), 'utf8'));
const people = Object.fromEntries(content.contributors.map((p) => [p.id, p]));
const hubs = Object.fromEntries(content.hubs.map((h) => [h.id, h]));
const wanted = content.concepts.filter((c) => c.pdfDoi);

const built = [];
const failed = [];

// Running header and footer, drawn in Lato onto every page after printing (the browser's own
// header and footer cannot use the page's fonts). Sizes in points; A4 is 595 x 842 pt.
const MM = 72 / 25.4;
const EDGE = { left: 20 * MM, right: 20 * MM, header: 842 - 11 * MM, footer: 10 * MM, size: 7.5, lead: 9.5 };
const NAVY = [0x12 / 255, 0x28 / 255, 0x46 / 255];
const fontFile = (subset) => readFileSync(path.join(ROOT, `node_modules/@fontsource/lato/files/lato-${subset}-400-normal.woff`));

/** Serves dist/ under the base path, so the print pages load their fonts, logo and images. */
function serve() {
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
  const server = http.createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!p.startsWith(BASE + '/')) { res.writeHead(404).end(); return; }
    p = path.join(DIST, p.slice(BASE.length));
    if (!p.startsWith(DIST)) { res.writeHead(403).end(); return; }
    if (p.endsWith('/')) p += 'index.html';
    try {
      const body = await fs.readFile(p);
      res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/** Draws text in Lato, switching to Lato's extended-Latin file for letters such as ł or ő. */
function drawRuns(page, text, x, y, fonts) {
  const runs = [];
  for (const ch of text) {
    const font = fonts.find((f) => f.fk.hasGlyphForCodePoint(ch.codePointAt(0))) || fonts[0];
    if (runs.at(-1)?.font === font) runs.at(-1).text += ch; else runs.push({ font, text: ch });
  }
  for (const r of runs) {
    page.drawText(r.text, { x, y, size: EDGE.size, font: r.font.pdf, color: rgbNavy });
    x += r.font.pdf.widthOfTextAtSize(r.text, EDGE.size);
  }
}
const widthOf = (text, fonts) => [...text].reduce((w, ch) =>
  w + (fonts.find((f) => f.fk.hasGlyphForCodePoint(ch.codePointAt(0))) || fonts[0]).pdf.widthOfTextAtSize(ch, EDGE.size), 0);
let rgbNavy;

/** Adds the running header (citation) and footer (page x of y), then the PDF metadata. */
async function finish(file, c, person) {
  const { PDFDocument, rgb } = await import('pdf-lib');
  const fontkit = (await import('@pdf-lib/fontkit')).default;
  rgbNavy = rgb(...NAVY);
  const doc = await PDFDocument.load(await fs.readFile(file), { updateMetadata: false });
  doc.registerFontkit(fontkit);
  const fonts = [];
  for (const subset of ['latin', 'latin-ext']) {
    const bytes = fontFile(subset);
    fonts.push({ fk: fontkit.create(bytes), pdf: await doc.embedFont(bytes, { subset: true }) });
  }
  // Wrap the citation to the text width.
  const maxWidth = 595 - EDGE.left - EDGE.right;
  const lines = [''];
  for (const word of citation(c, person).split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (widthOf(next, fonts) > maxWidth && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next;
  }
  const pages = doc.getPages();
  pages.forEach((page, i) => {
    lines.forEach((line, j) => drawRuns(page, line, EDGE.left, EDGE.header - j * EDGE.lead, fonts));
    const label = `Page ${i + 1} of ${pages.length}`;
    drawRuns(page, label, page.getWidth() - EDGE.right - widthOf(label, fonts), EDGE.footer, fonts);
  });
  doc.setTitle(c.title, { showInWindowTitleBar: true });
  doc.setAuthor(person.name);
  doc.setSubject(c.metadescription);
  doc.setKeywords([...c.hubs.map((id) => hubs[id]?.name).filter(Boolean), ...c.tags]);
  doc.setCreator('The Plant Nutrition Repository');
  doc.setProducer('The Plant Nutrition Repository website build');
  doc.setLanguage('en-GB');
  await fs.writeFile(file, await doc.save());
}

async function main() {
  if (!wanted.length) return;
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch (e) {
    wanted.forEach((c) => failed.push([c.title, `the PDF tool is not installed (${e.message})`]));
    return;
  }
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch();
    await fs.mkdir(path.join(DIST, 'pdf'), { recursive: true });
    for (const c of wanted) {
      const person = people[c.contributor];
      const file = path.join(DIST, 'pdf', `${c.slug}.pdf`);
      try {
        const page = await browser.newPage();
        const res = await page.goto(`${origin}${BASE}/print/${c.slug}/`, { waitUntil: 'networkidle', timeout: 60_000 });
        if (!res || !res.ok()) throw new Error(`print page not found (${res?.status()})`);
        await page.evaluate(() => document.fonts.ready);
        await page.pdf({
          path: file,
          format: 'A4',
          preferCSSPageSize: true,
          printBackground: true,
          tagged: true,
          outline: true,
          timeout: 60_000,
        });
        await page.close();
        await finish(file, c, person);
        built.push(c);
      } catch (e) {
        await fs.rm(file, { force: true });
        failed.push([c.title, e.message.split('\n')[0]]);
      }
    }
  } catch (e) {
    wanted.filter((c) => !built.includes(c)).forEach((c) => failed.push([c.title, e.message.split('\n')[0]]));
  } finally {
    await browser?.close();
    server.close();
  }
}

try {
  await main();
} catch (e) {
  wanted.filter((c) => !built.includes(c)).forEach((c) => failed.push([c.title, e.message.split('\n')[0]]));
}
await fs.rm(path.join(DIST, 'print'), { recursive: true, force: true });

if (wanted.length) {
  const lines = ['### Concept PDFs', ''];
  for (const c of built) lines.push(`- **${c.title}**: ${SITE}/pdf/${c.slug}.pdf`);
  for (const [title, why] of failed) lines.push(`- **${title}**: PDF failed (${why}). The concept page is online as usual; rebuild to try again.`);
  const text = lines.join('\n') + '\n';
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, text);
}
