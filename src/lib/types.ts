// The shape of src/data/content.json, written by scripts/fetch-notion.mjs.

export interface RichText { text: string; href: string | null; b: boolean; i: boolean; c: boolean; s: boolean; u: boolean }
export type Rich = RichText[];

/** An image stored in public/media/ (width and height are null for SVG). */
export interface Image { src: string; width: number | null; height: number | null }

export interface Link { href: string; label: string }

/** One block of a Notion page body. */
export interface Block {
  type: string;
  rich?: Rich;
  caption?: Rich;
  image?: Image;
  icon?: string | null;
  checked?: boolean;
  language?: string | null;
  toggleable?: boolean;
  children?: Block[];
}

export interface Hub { id: string; number: number | null; name: string; slug: string; metadescription: string; parent: string | null; body: Block[] }

export interface Contributor {
  id: string; number: number | null; name: string; slug: string;
  position: Rich; institution: Rich; countries: string[];
  metadescription: string; headshot: Image; headshotAlt: string;
  orcid: string | null;
  links: { scholar: Link | null; linkedin: Link | null; bluesky: Link | null };
  body: Block[];
}

/** One earned badge (Badges database). concept, contributor and hub are ids of entries on the website. */
export interface BadgeRow {
  badge: string | null; level: number | null; shownOn: string | null;
  concept: string | null; contributor: string | null; hub: string | null;
}

export interface Concept {
  id: string; number: number | null; title: string; slug: string; progress: string;
  metadescription: string; level: string; published: string; reviewedOn: string | null; version: number | null;
  learningObjectives: Rich; keyTakeaways: Rich[]; references: Rich[];
  faqs: { q: string; a: Rich }[];
  tags: string[];
  /** Live hubs only; the first is the primary hub. */
  hubs: string[];
  contributor: string;
  visual?: Image | null; visualAlt: string; visualCaption: Rich | null;
  youtubeUrl: string; youtubeId: string; thumbnail: Image | null;
  /** Shown only when Progress is Zenodo published and the contributor has approved. */
  doi: string | null;
  /** Set only when a PDF is built: approved, PDF Ready or Zenodo published, DOI reserved. */
  pdfDoi: string | null;
  approved: boolean;
  body: Block[];
}
