import { defineConfig } from 'astro/config';

// Until the domain is bought, the site runs at sarahwettstadt.github.io/plant-nutrition-repository.
// When the domain is connected: set SITE to the domain and BASE to '/'.
const base = process.env.BASE ?? '/plant-nutrition-repository';

export default defineConfig({
  site: process.env.SITE || 'https://sarahwettstadt.github.io',
  base,
  trailingSlash: 'always',
  build: { format: 'directory' },
  // "AI Policy & Privacy" became two pages on 24 December 2026; old links lead to Privacy.
  redirects: { '/ai-policy-privacy': `${base.replace(/\/$/, '')}/privacy/` },
});
