import { INDEXING } from '../lib/site.js';

// Before launch, keep all search engines out. On launch day set INDEXING=true.
// Concept PDFs are never for search engines: the Zenodo record is the copy to find.
export function GET() {
  const pdf = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}pdf/`;
  const rules = INDEXING ? `Disallow: ${pdf}\nAllow: /` : 'Disallow: /';
  return new Response(`User-agent: *\n${rules}\n`, { headers: { 'Content-Type': 'text/plain' } });
}
