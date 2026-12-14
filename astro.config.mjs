import { defineConfig } from 'astro/config';

// Until the domain is bought, the site runs at sarahwettstadt.github.io/plant-nutrition-repository.
// When the domain is connected: set SITE to the domain and BASE to '/'.
export default defineConfig({
  site: process.env.SITE || 'https://sarahwettstadt.github.io',
  base: process.env.BASE ?? '/plant-nutrition-repository',
  trailingSlash: 'always',
  build: { format: 'directory' },
});
