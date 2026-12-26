# Design rules: The Plant Nutrition Repository

Copy of the Notion SOP "Plant Nutrition Design and Branding" (20 December 2026).
The Notion page is the original; update this file after every change there.
Read this before any change to how the site looks or behaves. It records only what is
specific to this site: brand, page rules and where we deliberately differ from the design
skills Apple Design and Hallmark. Everything not mentioned here follows those skills.

## 1. Sources and order of priority

When two sources disagree, the higher one wins:

The Canva layouts are wireframes: they decide what goes where. The wording comes from the
Notion pages and this SOP; text in Canva can be out of date. Colours, fonts and sizes come
from this SOP.

1. Page layouts (what goes where): the Canva design "Page layouts v2" (a "Read me" page, then 13 layouts: home, concept, hub, all hubs,
   scientific contributor, all contributors, all concepts, contribute, contact, search
   results, page not found): https://canva.link/aaujvlzxeup9bad
2. This SOP.
3. The skills Apple Design and Hallmark, with the exceptions in sections 9 and 10.
4. The technical set-up in the Notion page "Technical concept of Plant Nutrition Repository".

## 2. Colours

| Colour | Hex | Token | Used for |
| --- | --- | --- | --- |
| Mint green | #daede4 | `--mint` | Header, footer, banners |
| Leaf green | #6bb554 | `--leaf` | Accents and outlines only, never text |
| Navy | #122846 | `--navy` | Headings and main text |
| Forest green | #1c5635 | `--forest` | Links, buttons |

Shades made from the brand colours: pale leaf `#e2f1d6` (call-to-action boxes, search and
filter fields), light outline `#bfe0aa` (outlined boxes), pale card `#f2f8f5` (cards),
page white `#fbfdfc`. Every colour is used through its token in `src/styles/global.css`,
never typed in directly.

## 3. Logos

- Full logo with the name: footer (`public/brand/logo.png`), Canva designs, social media.
- Logo mark (the plant without the name): header (`public/brand/logo-mark.png`).
- Favicon: `public/brand/favicon-32.png` and `apple-touch-icon.png`, made from the logo.
- Never stretch, recolour or put the logo on a dark or busy background.

## 4. Fonts and sizes

- Cinzel Decorative (bold) only for the names in banners. Lato (regular, italic, bold) for
  everything else. Both are stored with the site (no Google Fonts).

| Text | Font | Desktop | Phone | Line height |
| --- | --- | --- | --- | --- |
| Banner name | Cinzel Decorative, bold | 44 px | 28 px | 1.2 |
| Page title | Lato, regular | 40 px | 30 px | 1.2 |
| Section heading ("Key takeaways", "Explore more concepts in…") | Lato, bold | 26 px | 22 px | 1.3 |
| Card title, small heading | Lato, bold | 20 px | 19 px | 1.2 |
| Metadescription under the title | Lato, regular | 19 px | 18 px | 1.5 |
| Body text, lists, explainer, card details | Lato, regular | 17 px | 17 px | 1.65 |
| Header menu links | Lato | 17 px | 17 px (16 px on phones up to 400 px) | 1.2 |
| Buttons, search field | Lato | 16 px | 16 px | 1.2 |
| Small text (captions, notes, footer) | Lato, regular | 15 px | 15 px | 1.5 |

- Sizes change smoothly between phone and desktop and are set in rem (tokens `--fs-*`).
- Body text never below 16 px, small text never below 14 px.
- Headings of 32 px and larger get slightly tighter letter spacing; all other text normal.
- Bold for emphasis; no text in all capitals.

## 5. Page rules

- Header: mint bar attached to the top edge, rounded bottom corners, stays visible while
  scrolling and is slightly see-through (solid with reduced transparency). Logo mark left (54 px;
  header about 80 px tall on computers);
  Concepts, Hubs, Contributors, About, Contact and a search field right. On phones two lines:
  logo and search field; below all five links on one line.
- Footer: mint bar attached to the bottom edge, rounded top corners, as in Canva: logo left (130 px wide);
  right-aligned "The Plant Nutrition Repository is a project by Dr Sarah Wettstadt",
  About · Contact · Contribute, Legal notice · Privacy · AI Policy, YouTube,
  "Content licence: CC BY 4.0 · © 2026 Sarah Wettstadt".
- Banners (hub and contributor pages): drawn by the site; a mint box without an outline;
  name in Cinzel Decorative; metadescription; on contributor pages "Field of expertise"
  with the hub names. No links in the banner. On contributor pages the round headshot is
  larger than the banner: its top three quarters overlap the right end of the banner, the
  bottom quarter extends into the white space below (centred below the banner on phones).
- Hub page: a narrow breadcrumb column (with parent and child hubs) left and a wide
  description box right (about 1 : 2); then "All concepts in [hub]" (three cards per row) and
  a wide column "Scientific contributors in [hub]" (about 24rem, two per row) on the right.
- Contributor page: bio in a box left; right (about 22rem wide), under the headshot, a list without bullets with
  labels "Position:" (links to their professional website), "Institution:", "ORCID:",
  "Google Scholar:", "LinkedIn:", "Bluesky:", "Field of expertise:"; empty lines left out.
  Then "Concepts led by [name]" (three per row), then "See where [name] is based" with the world
  map (their country shaded), both centred at two thirds of the page width (full width on phones).
- Home page: title, tagline in bold, "About the repository", intro; "Watch our latest videos"
  (eight, with hub and level); "Explore our plant nutrition hubs" (four); "Get to know our
  scientific contributors" (four); each of these three sections has a one-line introduction
  under its heading; "Where our scientific contributors come from" with the world map; the
  "Contribute a concept" box, whose button leads to the Contribute page. Wording: Notion page
  "Homepage".
- World map: sea pale leaf, land white, borders navy (light borders in dark mode). Countries
  shaded by number of contributors: 1 leaf green, 2 to 3 forest green, 4 or more navy, with a
  legend. Hovering over or tabbing to a shaded country shows a label "Country: names";
  clicking or tapping it shows that country's contributors (with links) below the map.
  Without JavaScript the full list is shown.
- World map: drawn when the site is built from open map data, no map service.
- Cards: concept (thumbnail 16:9 and title; hub and level on the home page and "Explore all concepts"), hub
  (name, one-line description), contributor (round headshot, name,
  position and institution; hubs on the all-contributors page). Rounded 16 px, pale card
  background, no shadows, never a card inside a card. Every card (also the small contributor
  cards on hub pages) has the same title style: card title size, navy, not underlined; on hover
  forest green and underlined.
- Concept page order: title; metadescription as plain text; box "Learning objectives";
  video; two columns (left: box "Key takeaways", explainer in a box; right: share buttons,
  info text, badges, "Learn more about [title]" with the references one per line, no bullets or numbers, styled
  like the info text); visual with caption;
  "Frequently asked questions" with each FAQ and the transcript as toggles; "[title] was
  led, evaluated and reviewed by [contributor], an expert in [hub]" next to "Watch more
  videos by [contributor]"; "Explore more concepts in [hub]"; "Learn more about [tags]";
  feedback (no box): heading, "Tell us what you would like to know, or what was unclear.",
  button "Give feedback", then the form note (below).
- Info text, each item on its own line, no middle dots: "Video by [contributor]", "Text drafted
  from the transcript with AI assistance, edited by Sarah Wettstadt and approved by
  [contributor]", "Hub: …" ("Hubs:" when there are several), "Level: …", "Published on: …", "Reviewed on: …", "Version …" and,
  once published on Zenodo and approved by the contributor, "Cite this concept: [DOI link]".
- Badges (`Badges.astro`, rules in `src/lib/badges.js`): heading "Badges" in the section heading
  style, badges side by side below it (9rem wide), moving to a new line when there is no space.
  Concept page: right column between the info text and "Learn more about [title]"; Watched, Global
  reach, Cited, and either Recently reviewed (up to one month after "Reviewed on") or Up to date
  (after that, up to 12 months). Contributor page: right column below the details list; Founding
  hub contributor, Concepts published, and the highest Watched, Global reach and Cited of their
  concepts. Only earned badges, only approved concepts, one level per badge: the highest that has
  a design. Without any badge the heading is left out too. Each badge sits on a Light paper disc,
  so its dark text stays legible in dark mode.
- Page body: only the article and the transcript toggle are shown. The template heading
  "Article", toggles whose title starts with "YouTube" and meeting notes are left out; content
  inside Notion columns is shown without the columns.
- Share previews (LinkedIn, WhatsApp…): the YouTube thumbnail; on hub and contributor pages
  the thumbnail of their latest concept.
- Case studies are listed with the scientific references.
- Transcript: in the Notion page body as a toggle (or toggle heading) whose title starts with
  "Transcript"; shown as a collapsed toggle after the FAQ questions.
- Under review note: while "Approved by contributor" is not ticked, a note sits above the
  title: "This concept is currently under review and may still change." Centred box (max
  about 34rem) in pale leaf with a light outline border, 16 px corners, small text, bold,
  navy; dark mode uses the dark shades of the same tokens. No new colours. While the note
  shows, the info text leaves out "and approved by [contributor]".
- The three "more concepts" sections only appear when there is something to show.
- White space: generous space between sections; concept title area and video narrower than
  the page and centred; one page width, centred.
- Buttons: one style everywhere (also share buttons and "About the repository"): forest
  green, white bold text, fully rounded, at least 44 px high; navy on hover; slight press
  effect. Links in text forest green and underlined.
- Form note, the same on every page, under every button that opens a Notion form (Give
  feedback, Apply to contribute, Propose your concept, Send us a message): "Clicking this button will open a Notion form in a
  new tab. We use the personal data you share only to handle your request and to contact you. Read
  how we handle your data in our Privacy policy." ("Privacy policy" linked to `/privacy/`;
  component `FormNote.astro`).
- Contribute and Contact pages: title centred, the Notion text in one centred column (about
  44rem), then the green box with the form button and the form note. The Contribute page also
  has "Apply to contribute", with the form note, after its first paragraph.
- Home section headings: title left, "See all…" right on the same line, the one-line introduction
  below on one line; on phones the title, the introduction, the cards, then "See all…" right-aligned below. Headings that need two lines fill the first
  line and never leave a single word on the last line. Words and names never break across lines,
  hyphenated ones included (only long web addresses may break). Both are applied after the
  build by `scripts/typography.mjs`; headings inside cards are left as they are.
- Phones and tablets: phone up to 760 px, tablet up to 1024 px. Every page works at 390, 768
  and 1280 px without sideways scrolling. Below 1024 px: concept page in one centred column
  (about 44rem) with the explainer without its box; contributor page in one centred column
  (about 42rem) with the details first, then the badges and the bio below without its box.
  No swipe or drag gestures; if a sideways-scrolling row is ever added, use CSS scroll snap.
- Concept PDF (for Zenodo; Canva "Page layouts v2", page 15): A4, one column, one left edge.
  Lato for text, Cinzel Decorative only for the banner name; navy text, forest-green links, mint
  banner. Order: banner (logo mark and name); title; author block ("Video by [contributor]",
  position and institution, ORCID, DOI); metadescription; video and website links printed in
  full; AI-use statement with hub(s), level, dates and version; "Learning objectives"; "Key
  takeaways" (one per line, no bullets); the explainer under the concept title; visual with
  caption (alt text embedded, not printed); "Frequently asked questions"; "References" (one per
  line, no bullets); "How to cite this concept" with the citation and the licence line. Every
  page: the citation at the top, "Page x of y" bottom right. No transcript.

## 6. Images

- YouTube thumbnail 16:9 (1280 × 720). Headshot square, at least 600 × 600, face centred.
  Scientific visual at least 1200 px wide, always with alt text and caption (with credit).
  Credit wording, after what the visual shows: "Illustration: [name]." (illustrator);
  "Figure: [contributor]." plus "Adapted from [reference]." if taken from a publication;
  "Illustration created with [AI tool] and edited by Sarah Wettstadt." (AI).
- Only real material: no stock photos, invented figures, logos or quotes.

- Badges: SVG files in `public/badges/`, stored with the website. A level is shown only once its
  file is there. Add a new design from SOP section 3 with `node scripts/add-badge.mjs [file]`,
  which shrinks the logo pictures inside the file. File names: `500_views.svg`,
  `25_countries.svg`, `5_citations.svg`, `5_concepts_published.svg` and so on.

## 7. Accessibility

| Text on background | Contrast | Use |
| --- | --- | --- |
| Navy on white | 14.8:1 | Yes |
| Navy on mint | 12.1:1 | Yes |
| Forest on white | 8.6:1 | Yes |
| Forest on mint | 7.1:1 | Yes |
| White on forest | 8.6:1 | Yes (buttons) |
| White on navy | 14.8:1 | Yes (buttons on hover) |
| Navy on leaf green | 5.9:1 | Bold text only |
| White on leaf green | 2.5:1 | No |
| Leaf green on white | 2.5:1 | No |

- Keyboard focus: navy outline on every link, button and field.
- Form fields have a forest-green edge (contrast at least 3:1).
- Device settings respected: reduce motion, reduce transparency, more contrast.
- Alt text on every image (empty for decorative ones); badges say what they stand for, for
  example "Watched more than 100 times"; logical heading order; text can be
  enlarged to 200 %.

Dark mode follows the visitor's device setting. Page background `#0f1d2b`, text `#e4efe9`
(14.5:1), links and buttons `#8fd07a` (9.3:1; dark text on buttons), cards `#172a3b`.
Header, footer and banners keep their mint background and navy text in both modes.

## 8. Privacy and speed

No cookies. Nothing loads from other websites when a page opens: fonts and images are
stored with the site, YouTube loads after a click, Notion forms only when opened, search
runs in the browser.

## 9. Where we differ from Apple Design

| Apple Design says | On this website |
| --- | --- |
| System font | Lato and Cinzel Decorative |
| Drag, swipe, springs, momentum | Not used (no gesture-driven elements) |
| Sound and haptics | Not used |
| Translucent toolbars and sheets | Only the header |

Followed: instant press feedback, size-specific letter spacing and line height, reduced
motion, reduced transparency, more contrast, clear wayfinding.

## 10. Where we differ from Hallmark

Hallmark is used only in audit mode (its rules and its checker), never its themes or layouts.

| Hallmark rule | On this website |
| --- | --- |
| Theme, layout and hero from its library | Not used; Canva and this SOP decide |
| 63: no middle-dot joined text | Kept in the footer, "Hub · Level" on concept cards and the page-not-found links |
| 42: standard header and footer named in the stamp | Named; they follow the Canva layout |
| 78: section headings at least 40 px | Not applied; section headings are 26 px (section 4) |
| 25: text lines of 45 to 75 characters | Applied to the FAQ (about 70 characters a line); not applied to the explainer, the heart of each concept, which keeps its wider column (about 85 characters) |
| 49b: links and labels must not wrap | Not applied; long institution names wrap at tablet width, never shortened |
| 58, 44c, 79: hero and words-per-screen rules | Not applied; Canva sets the page structure |
| 77: thin sections (text narrower than three quarters of the page) | Not applied: text columns stay narrow on purpose so lines are easy to read |
| Placeholder photos | Not used |

The stamp at the top of `src/styles/global.css` records these exceptions so the checker
accepts them. Run the checker before publishing design changes:

```
node <hallmark>/skills/hallmark/scripts/sloplint.mjs src/styles/global.css --genre editorial \
  --url http://localhost:4321/plant-nutrition-repository/ (one --url per page type)
```

Expected result: no findings except rule 58 (accepted above).

## 11. How to change the design

1. Change the Canva layout (layout) or the Notion SOP (rules, colours, fonts) first.
2. Update the website, pointing to the changed page or section.
3. Check on a phone and a computer; record any new exception in section 9 or 10.
4. Update this file.

Other agents do not edit the SOP or this file: they leave requests in the agent inbox of the
technical concept (section 99), and Claude works them in.

## 12. Footer year

Shows © 2026, the year the site was set up (`FOOTER_YEAR` in `src/lib/site.js`). Changed by
hand only after a major update, never automatically.

## 13. Writing on the website

British English everywhere (pages declare `en-GB`); "Dr" without a full stop; no Oxford comma; labels and buttons in sentence case; headings never end in a colon (labels in front of a value, such as "Position:", keep theirs); the site
name is always "The Plant Nutrition Repository".
