# The Plant Nutrition Repository

Website for The Plant Nutrition Repository. Content is written in Notion; this repository
only holds the code that turns it into a static website (Astro), built and published by
GitHub Actions on GitHub Pages.

The full plan is in the Notion page "Technical concept of Plant Nutrition Repository". Design rules: read `DESIGN.md` before changing how the site looks.

## How it works

1. `scripts/fetch-notion.mjs` reads every published concept, hub and contributor from Notion
   (read-only key in the `NOTION_TOKEN` secret), downloads and optimises the images and writes
   `src/data/content.json`. Incomplete entries are left out and listed in the build report.
2. `astro build` turns that data into the website in `dist/`.
3. `.github/workflows/deploy.yml` publishes `dist/` to GitHub Pages. It runs on every code
   change, every night, on "Run workflow" (Actions tab) and on a Notion webhook.

## Working locally

```
npm ci
npm run build:fixture   # builds with the test data in fixtures/ (no Notion key needed)
npm run preview
```

With a key: `NOTION_TOKEN=... npm run build`.

## Rules

- Do not rename Notion properties without updating `scripts/fetch-notion.mjs`; a missing
  property stops the build on purpose, so the old website stays online.
- Never change a published slug.
- Search engines stay blocked until `INDEXING=true` is set at launch.
