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
});
const hub = page(HUB, {
  Hub: title('Nutrient use efficiency'),
  slug: rt('nutrient-use-efficiency'),
  Metadescription: rt('Nutrient use efficiency is the that can happen to plants.'),
  Progress: status('Published'),
  'Parent Hub': rel(),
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
  Orcid: { type: 'url', url: 'https://orcid.org/0000-0002-3510-2385' },
  'Google Scholar': empty,
  LinkedIn: rt(t('Achim Dobermann', 'https://www.linkedin.com/in/achim-dobermann-2549a36b/')),
  Bluesky: empty,
  Progress: status('Published'),
});
const w = (f, d) => fs.writeFile(`${dir}notion/${f}`, JSON.stringify(d, null, 1));
await w('query-bb5fed83eaa14fbf9302adea98b131c1.json', { results: [concept], has_more: false });
await w('query-0a8f9e8e0b51465b8aba0c91338df2ec.json', { results: [hub], has_more: false });
await w('query-824cbcff4fb44af6a6682fb95cfaef81.json', { results: [person], has_more: false });
await w(`blocks-${CONCEPT.replace(/-/g, '')}.json`, { has_more: false, results: [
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
] });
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
