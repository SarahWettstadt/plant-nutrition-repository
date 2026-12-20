# The Plant Nutrition Repository

Website for The Plant Nutrition Repository. Content is written in Notion; this repository
only holds the code that turns it into a static website (Astro), built and published by
GitHub Actions on GitHub Pages.

The full plan is in the Notion page "Technical concept of Plant Nutrition Repository"
(section 14 has the exact facts for building agents; section 15 is the inbox where other
agents leave change requests). Design rules: read `DESIGN.md` before changing how the site looks.

## How it works

1. `scripts/fetch-notion.mjs` reads every published concept, hub and contributor from Notion
   (read-only key in the `NOTION_TOKEN` secret), downloads and optimises the images and writes
   `src/data/content.json`. Incomplete entries are left out and listed in the build report.
2. `astro build` turns that data into the website in `dist/`; `scripts/no-orphans.mjs` then keeps
   the last two words of longer headings together and keeps hyphenated words whole.
3. `.github/workflows/deploy.yml` publishes `dist/` to GitHub Pages. It runs on every code
   change, every night and on "Run workflow" (Actions tab). It also listens for a
   `repository_dispatch` event, but instant publishing from Notion is not used
   (technical concept, section 4).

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
- Contributor approval: concepts with Progress Published, PDF Ready or Zenodo published are
  built even without "Approved by contributor", but stay hidden until it is ticked
  (`noindex, nofollow`, no structured data or citation tags, no DOI line, a review note,
  not in any list, count, map or the search index). Use `concepts` from `src/lib/site.js`
  for anything listed or indexed, and `allConcepts` only for building pages. Hubs and
  contributors whose concepts are all unapproved are hidden the same way (`hubs` /
  `contributors` vs `allHubs` / `allContributors`). Any future sitemap, RSS, llms.txt or
  plain-text copy must use the listed sets. The PDF is only built for approved concepts;
  the build report names live-but-unapproved concepts and skipped PDFs.
- Page body: toggles and toggle headings whose title starts with "YouTube" (any case) are
  skipped with their contents, meeting-notes blocks are skipped with a warning, and the
  "Transcript" toggle is shown after the FAQs.
- The Notion `ID` property is ignored. There are no SEO keyword or SEO title properties:
  the page title is the Concept title.
- Tests: `fixtures/make-fixtures.mjs` writes the test data (approved and unapproved concepts,
  a hidden hub and contributor). Run `node fixtures/make-fixtures.mjs` after changing it,
  then `npm run build:fixture`.
