// Search index for the browser-side search (no external service).
import { concepts, hubById, contributorById, plain, blocksText, conceptUrl, u } from '../lib/site.js';

export function GET() {
  const items = concepts.map((c) => ({
    t: c.title,
    u: conceptUrl(c),
    h: hubById[c.hubs[0]]?.name || '',
    th: c.thumbnail ? u(c.thumbnail.src) : null,
    m: c.metadescription,
    x: [
      contributorById[c.contributor]?.name,
      c.tags.join(' '),
      c.hubs.map((id) => hubById[id]?.name).join(' '),
      plain(c.learningObjectives),
      c.keyTakeaways.map(plain).join(' '),
      c.faqs.map((f) => `${f.q} ${plain(f.a)}`).join(' '),
      blocksText(c.body),
    ].join(' '),
  }));
  return new Response(JSON.stringify(items), { headers: { 'Content-Type': 'application/json' } });
}
