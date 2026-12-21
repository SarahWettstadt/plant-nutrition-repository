// Structured data (schema.org JSON-LD) for Google and AI tools. Pages pass the result to
// Layout, which leaves it out on hidden pages (technical concept, section 13.2).
import { SITE_NAME, u, plain, conceptUrl, hubUrl, contributorUrl } from './site.js';

const LICENCE = 'https://creativecommons.org/licenses/by/4.0/';
const node = (type, fields) => ({ '@context': 'https://schema.org', '@type': type, ...fields });

/** Builders for one page; `site` is Astro.site. */
export function structuredData(site) {
  const full = (href) => new URL(href, site).href;

  const breadcrumbs = (trail) => node('BreadcrumbList', {
    itemListElement: trail.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: full(href) })),
  });

  const person = (p) => {
    const sameAs = [p.orcid, p.links.scholar?.href, p.links.linkedin?.href, p.links.bluesky?.href].filter(Boolean);
    return {
      '@type': 'Person', name: p.name, url: full(contributorUrl(p)),
      jobTitle: plain(p.position), affiliation: { '@type': 'Organization', name: plain(p.institution) },
      image: full(u(p.headshot.src)),
      ...(sameAs.length ? { sameAs } : {}),
    };
  };

  return {
    organisation: () => [node('Organization', { name: SITE_NAME, url: full(u('')), logo: full(u('brand/logo.png')) })],

    person: (p) => [{ '@context': 'https://schema.org', ...person(p) }],

    hub: (h, ancestors) => [breadcrumbs([
      ['Home', u('')], ['Hubs', u('hubs/')], ...ancestors.map((a) => [a.name, hubUrl(a)]), [h.name, hubUrl(h)],
    ])],

    concept: (c, author, hubs) => {
      const primary = hubs[0];
      return [
        node('LearningResource', {
          name: c.title,
          description: c.metadescription,
          url: full(conceptUrl(c)),
          inLanguage: 'en',
          educationalLevel: c.level,
          teaches: plain(c.learningObjectives),
          datePublished: c.published,
          ...(c.reviewedOn ? { dateModified: c.reviewedOn } : {}),
          ...(c.version ? { version: String(c.version) } : {}),
          license: LICENCE,
          keywords: [...c.tags, ...hubs.map((h) => h.name)].join(', '),
          author: person(author),
          publisher: { '@type': 'Organization', name: SITE_NAME, url: full(u('')) },
          ...(c.doi ? { identifier: { '@type': 'PropertyValue', propertyID: 'DOI', value: c.doi } } : {}),
          ...(primary ? { isPartOf: { '@type': 'CreativeWorkSeries', name: primary.name, url: full(hubUrl(primary)) } } : {}),
          video: {
            '@type': 'VideoObject', name: c.title, description: c.metadescription, uploadDate: c.published,
            embedUrl: `https://www.youtube-nocookie.com/embed/${c.youtubeId}`,
            ...(c.thumbnail ? { thumbnailUrl: full(u(c.thumbnail.src)) } : {}),
          },
        }),
        breadcrumbs([['Home', u('')], ...(primary ? [[primary.name, hubUrl(primary)]] : []), [c.title, conceptUrl(c)]]),
        ...(c.faqs.length ? [node('FAQPage', {
          mainEntity: c.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: plain(f.a) } })),
        })] : []),
      ];
    },
  };
}
