// Builds local test data in the Notion API format, mirroring the three test entries
// in Notion (14 December 2026). Used by `npm run build:fixture` to test without a token.
import fs from 'node:fs/promises';
import sharp from 'sharp';
const dir = new URL('.', import.meta.url).pathname;
const t = (content, link, ann = {}) => ({ type: 'text', text: { content, link: link ? { url: link } : null }, annotations: { bold: false, italic: false, strikethrough: false, underline: false, code: false, color: 'default', ...ann }, plain_text: content, href: link || null });
const rt = (...parts) => ({ type: 'rich_text', rich_text: parts.map((p) => (typeof p === 'string' ? t(p) : p)) });
const title = (s) => ({ type: 'title', title: [t(s)] });
const status = (s) => ({ type: 'status', status: { name: s } });
const rel = (...ids) => ({ type: 'relation', relation: ids.map((id) => ({ id })), has_more: false });
const files = (name) => ({ type: 'files', files: name ? [{ name, type: 'file', file: { url: `fixture://${name}` } }] : [] });
const page = (id, properties) => ({ object: 'page', id, properties });
const para = (...parts) => ({ type: 'paragraph', has_children: false, paragraph: rt(...parts) });
const h2 = (s) => ({ type: 'heading_2', has_children: false, heading_2: rt(s) });
const li = (s) => ({ type: 'bulleted_list_item', has_children: false, bulleted_list_item: rt(s) });

const CONCEPT = '416c6ab7-1576-8065-a251-f126ffb0a805';
const HUB = '3cdc6ab7-1576-80d0-a04b-f06d40e6be0d';
const PERSON = '3cdc6ab7-1576-8086-a45e-f2a021ad61de';
const ref = rt(t('Issue Brief “'), t('Genetic Approaches for Improving Nutrient Use Efficiency in Crops', 'https://sprpn.org/issue-brief/genetic-approaches-for-improving-nutrient-use-efficiency-in-crops/', { bold: true }), t('”. SPRPN. 2026'));
const empty = rt();

const concept = page(CONCEPT, {
  'Concept title': title('From gene discovery to the field'),
  Slug: rt('from-gene-discovery-to-field'),
  Progress: status('Published'),
  Metadescription: rt('These four indicators give breeders concrete, measurable targets rather than a vague aspiration.'),
  Level: { type: 'select', select: { name: 'Intermediate' } },
  Published: { type: 'date', date: { start: '2026-11-12' } },
  'Reviewed on': { type: 'date', date: { start: '2026-11-12' } },
  'Version No': { type: 'number', number: 1 },
  'Learning objectives': rt('Learn about genetic improvement about plants.'),
  'Key takeaway 1': rt('Researchers screen genetic resources, such as gene banks, breeding lines, and wild relatives, to identify genes or alleles associated with better nutrient uptake or utilization'),
  'Key takeaway 2': rt('They then introduce these genes into high-performing elite cultivars, either through marker-assisted selection or genetic engineering methods such as gene editing'),
  'Key takeaway 3': rt('Candidate lines undergo rigorous, multi-season, multi-location field testing to confirm the gains hold up under real growing conditions'),
  'Key takeaway 4': rt('Test Run 1'),
  'Scientific reference 1': ref, 'Scientific reference 2': ref, 'Scientific reference 3': ref,
  'Scientific reference 4': empty, 'Scientific reference 5': empty, 'Scientific reference 6': empty,
  'FAQ question 1': rt('Is this a test run 1?'), 'FAQ answer 1': rt('Yes! 1'),
  'FAQ question 2': rt('Is this a test run 2?'), 'FAQ answer 2': rt('Yes! 2'),
  Tags: { type: 'multi_select', multi_select: [{ name: 'Phosphorus' }, { name: 'Nitrogen' }] },
  Hub: rel(HUB),
  'Scientific contributor': rel(PERSON),
  'Scientific visual': files('visual.png'),
  'Scientific visual Alt text': rt('This is the Alt text for the visual'),
  'Scientific visual caption': rt('This infographic was created by Sarah Wettstadt using Canva.'),
  'YouTube URL': { type: 'url', url: 'https://youtu.be/8S4PEgSuBTA?si=o7GdIeqYLSR6kgcB' },
  'YouTube thumbnail': files('thumb.png'),
  'Approved by contributor': { type: 'checkbox', checkbox: true },
  Zenodo: empty,
  'Zenodo PDF': files(null),
  ID: { type: 'unique_id', unique_id: { prefix: 'CI', number: 1 } },
});
const hub = page(HUB, {
  Hub: title('Nutrient use efficiency'),
  slug: rt('nutrient-use-efficiency'),
  Metadescription: rt('Nutrient use efficiency is the that can happen to plants.'),
  Progress: status('Published'),
  'Parent Hub': rel(),
  ID: { type: 'unique_id', unique_id: { prefix: 'HUB', number: 1 } },
});
const person = page(PERSON, {
  'Scientific contributor name': title('Achim Dobermann'),
  slug: rt('achim-dobermann'),
  'Position (w link)': rt(t('Chief Scientist', 'http://www.sprpn.org')),
  Institution: rt(t('International Fertilizer Association', 'https://www.fertilizer.org/')),
  Country: { type: 'multi_select', multi_select: [{ name: 'Germany' }] },
  Metadescription: rt('This is the metadescription of Achim Dobermann'),
  'Head shot': files('headshot.png'),
  'Headshot Alt text': rt('Alt text for Achim Dobermann'),
  Orcid: { type: 'url', url: 'https://orcid.org/0000-0001-5728-5594' },
  'Google Scholar': empty,
  LinkedIn: rt(t('Achim Dobermann', 'https://www.linkedin.com/in/achim-dobermann-2549a36b/')),
  Bluesky: empty,
  Progress: status('Published'),
  ID: { type: 'unique_id', unique_id: { prefix: 'SC', number: 1 } },
});
// Test cases for contributor approval (hand-off of 15 December 2026)
const HUB2 = '3cdc6ab7-1576-80d0-a04b-000000000002';
const PERSON2 = '3cdc6ab7-1576-8086-a45e-000000000002';
const C_REVIEW = '416c6ab7-1576-8065-a251-000000000002';
const C_PDF = '416c6ab7-1576-8065-a251-000000000003';
const C_ZEN = '416c6ab7-1576-8065-a251-000000000004';
let nextNumber = 2; // CI-2, CI-3, ... in the order below
const variant = (id, props) => page(id, { ...concept.properties, ...props, ID: { type: 'unique_id', unique_id: { prefix: 'CI', number: nextNumber++ } } });
const conceptReview = variant(C_REVIEW, {
  'Concept title': title('Under review: root uptake of phosphorus'),
  Slug: rt('root-uptake-of-phosphorus'),
  'Approved by contributor': { type: 'checkbox', checkbox: false },
  Hub: rel(HUB2), 'Scientific contributor': rel(PERSON2),
  Tags: { type: 'multi_select', multi_select: [{ name: 'Phosphorus' }] },
});
const conceptPdf = variant(C_PDF, {
  'Concept title': title('PDF Ready but not approved'),
  Slug: rt('pdf-ready-not-approved'), Progress: status('PDF Ready'),
  'Approved by contributor': { type: 'checkbox', checkbox: false },
});
const conceptZen = variant(C_ZEN, {
  'Concept title': title('Zenodo published but not approved'),
  Slug: rt('zenodo-published-not-approved'), Progress: status('Zenodo published'),
  Zenodo: rt('10.5281/zenodo.1234567'),
  'Approved by contributor': { type: 'checkbox', checkbox: false },
});
// Approved with a reserved DOI: a PDF is built. Approved without a DOI: named in the report.
const C_PDFOK = '416c6ab7-1576-8065-a251-000000000005';
const C_NODOI = '416c6ab7-1576-8065-a251-000000000006';
const conceptPdfOk = variant(C_PDFOK, {
  'Concept title': title('Breeding for nutrient use efficiency'),
  Slug: rt('breeding-for-nutrient-use-efficiency'), Progress: status('PDF Ready'),
  Zenodo: rt('https://doi.org/10.5281/zenodo.7654321'), 'Version No': { type: 'number', number: 2 },
});
const conceptNoDoi = variant(C_NODOI, {
  'Concept title': title('PDF Ready without a DOI'),
  Slug: rt('pdf-ready-without-doi'), Progress: status('PDF Ready'),
});
const hub2 = page(HUB2, { ...hub.properties, Hub: title('Hub with only unapproved concepts'), slug: rt('hub-only-unapproved'), ID: { type: 'unique_id', unique_id: { prefix: 'HUB', number: 2 } } });
const person2 = page(PERSON2, { ...person.properties, 'Scientific contributor name': title('Contributor Under Review'), slug: rt('contributor-under-review'), Country: { type: 'multi_select', multi_select: [{ name: 'Kenya' }] }, ID: { type: 'unique_id', unique_id: { prefix: 'SC', number: 2 } } });

const w = (f, d) => fs.writeFile(`${dir}notion/${f}`, JSON.stringify(d, null, 1));
await w('query-bb5fed83eaa14fbf9302adea98b131c1.json', { results: [concept, conceptReview, conceptPdf, conceptZen, conceptPdfOk, conceptNoDoi], has_more: false });
await w('query-0a8f9e8e0b51465b8aba0c91338df2ec.json', { results: [hub, hub2], has_more: false });
await w('query-824cbcff4fb44af6a6682fb95cfaef81.json', { results: [person, person2], has_more: false });
// Badges: earned ones, a level without a design (500 views shows 100), one unticked, and rows for
// an unapproved concept and a contributor under review, which must never appear.
const num = (n) => ({ type: 'number', number: n });
const badge = (name, on, { level = null, ci = null, sc = null, hub = null, show = true }) => page(`badge-${name}-${on}-${level}-${ci}-${sc}`, {
  Name: title(name), Badge: { type: 'select', select: { name } }, 'Shown on': { type: 'select', select: { name: on } },
  Level: num(level), 'Concept ID': num(ci), 'Contributor ID': num(sc), 'Hub ID': num(hub), 'Show on website': { type: 'checkbox', checkbox: show },
});
await w('query-442c6ab7157681df95d4000b51ada95a.json', { has_more: false, results: [
  badge('Watched', 'Concept', { level: 100, ci: 1 }), badge('Watched', 'Concept', { level: 500, ci: 1 }),
  badge('Cited', 'Concept', { level: 1, ci: 1, show: false }),
  badge('Global reach', 'Concept', { level: 10, ci: 2 }),
  badge('Cited', 'Concept', { level: 1, ci: 5 }),
  badge('Concepts published', 'Contributor', { level: 3, sc: 1 }),
  badge('Founding hub contributor', 'Contributor', { sc: 1, hub: 1 }),
  badge('Founding hub contributor', 'Contributor', { sc: 2, hub: 2 }),
] });
const mainBody = { has_more: false, results: [
  para('Every growing season, farmers apply fertilizer to feed their crops. And every season, much of it never makes it into the harvest. Rice, wheat, and maize typically take up only 40–60% of the nitrogen (N), 10–20% of the phosphorus (P), and 40–80% of the potassium (K) applied as fertilizer. The rest is lost to the environment, tied up in the soil, or simply unused.'),
  para('As global food demand keeps rising, closing this gap has become one of agriculture’s most pressing challenges. This Issue Brief looks at one part of the solution: breeding crops that contain the genetic setup to potentially take up and use nutrients more efficiently.'),
  h2('Why nutrient use efficiency matters'),
  para('Fertilizer has been essential to feeding a growing world, but overuse comes with real costs: higher production expenses, nitrous oxide and ammonia emissions, nitrate leaching, and nutrient pollution of waterways. Getting more crop output per unit of nutrient applied is the foundation of nutrient use efficiency (NUE).'),
  para('For plant breeders, “nutrient use efficiency” isn’t one number; it’s several, each capturing a different part of the plant’s relationship with nutrients.'),
  li('Partial factor productivity (PFP) measures grain produced per unit of fertilizer applied'),
  li('Recovery efficiency (RE) measures how much of the applied nutrient the plant actually takes up.'),
  li('Internal efficiency (IE) measures how well the plant converts what it has taken up into yield.'),
  li('Nutrient harvest index (NHI) measures how much of that nutrient ends up in the harvested grain rather than in leaves and stems.'),
  para('These four indicators give breeders concrete, measurable targets rather than a vague aspiration.'),
  { type: 'toggle', has_children: true, toggle: rt('Transcript'), children: [para('Hello, I am Achim Dobermann. In this video I explain how breeders find genes that help crops use nutrients more efficiently…')] },
] };
for (const id of [CONCEPT, C_PDFOK]) await w(`blocks-${id.replace(/-/g, '')}.json`, mainBody);
const tog = (t, ...kids) => ({ type: 'toggle', has_children: true, toggle: rt(t), children: kids });
await w(`blocks-${C_REVIEW.replace(/-/g, '')}.json`, { has_more: false, results: [
  { type: 'heading_1', has_children: false, heading_1: rt('Article') },
  para('Phosphorus moves slowly in soil, so roots must grow towards it.'),
  tog('YouTube captions', para('CAPTIONS-MUST-NOT-APPEAR')),
  tog('YouTube description', para('DESCRIPTION-MUST-NOT-APPEAR')),
  { type: 'heading_3', has_children: true, heading_3: { ...rt('youtube notes'), is_toggleable: true }, children: [para('TOGGLE-HEADING-MUST-NOT-APPEAR')] },
  { type: 'meeting_notes', has_children: false, meeting_notes: {} },
  tog('Transcript', para('TRANSCRIPT-SHOULD-APPEAR')),
] });
for (const id of [C_PDF, C_ZEN, C_NODOI]) await w(`blocks-${id.replace(/-/g, '')}.json`, { has_more: false, results: [para('Test body.')] });
await w(`blocks-${HUB2.replace(/-/g, '')}.json`, { has_more: false, results: [para('Hub test body.')] });
await w(`blocks-${PERSON2.replace(/-/g, '')}.json`, { has_more: false, results: [para('Bio test body.')] });
await w(`blocks-${HUB.replace(/-/g, '')}.json`, { has_more: false, results: [para('Nutrient use efficiency is…')] });
await w(`blocks-${PERSON.replace(/-/g, '')}.json`, { has_more: false, results: [
  para('As Chief Scientist, Achim provides strategic scientific advice to IFA and its members on promoting responsible plant nutrition and enhancing nutrient stewardship worldwide.'),
  para('He served as Director & CEO of Rothamsted Research in the UK (2014-2019), Deputy Director General of the International Rice Research Institute (IRRI, 2008-2014), Professor of Soil Science and Nutrient Management at the University of Nebraska-Lincoln, USA (2000-2007), and as Soil Nutrient Specialist at IRRI (1992-2000).'),
] });
const ph = (w, h, label, bg) => sharp({ create: { width: w, height: h, channels: 3, background: bg } })
  .composite([{ input: Buffer.from(`<svg width="${w}" height="${h}"><text x="50%" y="50%" font-size="${Math.round(h / 10)}" text-anchor="middle" fill="#122846" font-family="sans-serif">${label}</text></svg>`) }]).png();
await ph(1200, 1500, 'Test visual', '#daede4').toFile(`${dir}files/visual.png`);
await ph(1280, 720, 'Video thumbnail', '#6bb554').toFile(`${dir}files/thumb.png`);
await ph(600, 600, 'Headshot', '#c9d6e3').toFile(`${dir}files/headshot.png`);
console.log('fixtures written');
