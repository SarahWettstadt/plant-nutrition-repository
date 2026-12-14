import { INDEXING } from '../lib/site.js';

// Before launch, keep all search engines out. On launch day set INDEXING=true.
export function GET({ site }) {
  const body = INDEXING
    ? `User-agent: *\nAllow: /\n`
    : `User-agent: *\nDisallow: /\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain' } });
}
