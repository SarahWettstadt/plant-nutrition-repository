import { INDEXING } from '../lib/site.js';

// Before launch, keep all search engines out. On launch day set INDEXING=true.
export function GET() {
  return new Response(`User-agent: *\n${INDEXING ? 'Allow' : 'Disallow'}: /\n`, { headers: { 'Content-Type': 'text/plain' } });
}
