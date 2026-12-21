// Notion rich text and page bodies, turned into the small shapes the website renders.
import { listChildren } from './client.mjs';
import { saveImage } from './media.mjs';
import { warn } from './report.mjs';

export const richOf = (arr = []) =>
  arr.map((t) => ({
    text: t.plain_text ?? t.text?.content ?? '',
    href: t.href || t.text?.link?.url || null,
    b: !!t.annotations?.bold,
    i: !!t.annotations?.italic,
    c: !!t.annotations?.code,
    s: !!t.annotations?.strikethrough,
    u: !!t.annotations?.underline,
  }));
export const plainOf = (rich) => rich.map((r) => r.text).join('').trim();

const SHOWN = new Set([
  'paragraph', 'heading_1', 'heading_2', 'heading_3', 'bulleted_list_item',
  'numbered_list_item', 'quote', 'callout', 'divider', 'image', 'toggle', 'code', 'to_do',
]);
const isHeading = (b) => b.type.startsWith('heading_');
const titleOf = (b) => plainOf(richOf(b[b.type]?.rich_text));

// Blocks that are working material in Notion and never appear on the website.
function leftOut(b, where) {
  if ((b.type === 'toggle' || (isHeading(b) && b[b.type]?.is_toggleable)) && /^\s*youtube/i.test(titleOf(b))) return true; // captions, description
  if (isHeading(b) && /^\s*article\s*$/i.test(titleOf(b))) return true; // the template's marker heading
  if (b.type === 'meeting_notes' || b.type === 'transcription') {
    warn(`${where}: a meeting-notes block in the page body was left out; it belongs on the task page.`);
    return true;
  }
  if (!SHOWN.has(b.type)) {
    warn(`${where}: a "${b.type}" block in the page body is not shown on the website yet.`);
    return true;
  }
  return false;
}

async function normalise(blocks, where) {
  const out = [];
  for (const b of blocks) {
    if (b.type === 'column_list' || b.type === 'column') { // keep the content, drop the column layout
      out.push(...(await normalise(b.children || [], where)));
      continue;
    }
    if (leftOut(b, where)) continue;
    const data = b[b.type] || {};
    const node = { type: b.type };
    if (b.type === 'image') {
      node.image = await saveImage(data.type === 'external' ? data.external?.url : data.file?.url, where);
      node.caption = richOf(data.caption);
      if (!node.image) continue;
    } else if (b.type !== 'divider') {
      node.rich = richOf(data.rich_text);
      if (b.type === 'callout') node.icon = data.icon?.emoji || null;
      if (b.type === 'to_do') node.checked = !!data.checked;
      if (b.type === 'code') node.language = data.language || null;
      if (isHeading(b) && data.is_toggleable) node.toggleable = true;
    }
    if (b.children?.length) node.children = await normalise(b.children, where);
    out.push(node);
  }
  return out;
}

/** The page body of a Notion page, ready for the website. */
export const readBody = async (pageId, where) => normalise(await listChildren(pageId), where);

export const hasText = (nodes) =>
  nodes.some((n) => (n.rich && plainOf(n.rich)) || n.image || (n.children && hasText(n.children)));
