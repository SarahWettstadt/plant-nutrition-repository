// Shared by the print page (src/pages/print/[slug].astro) and scripts/pdf.mjs.
// Plain JavaScript without Astro imports, so the Node script can use it too.

export const LICENCE = {
  name: 'Creative Commons Attribution 4.0 International (CC BY 4.0)',
  url: 'https://creativecommons.org/licenses/by/4.0/',
};

/**
 * "[Contributor] ([Year]). [Concept title] (Version [No]). The Plant Nutrition Repository. Zenodo. https://doi.org/[DOI]"
 * The version is left out when Version No is empty.
 */
export function citation(concept, person) {
  const year = concept.published.slice(0, 4);
  const version = concept.version ? ` (Version ${concept.version})` : '';
  return `${person.name} (${year}). ${concept.title}${version}. The Plant Nutrition Repository. Zenodo. https://doi.org/${concept.pdfDoi}`;
}
