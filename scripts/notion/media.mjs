// Images: Notion file links expire after about an hour, so every image is downloaded once,
// resized, converted to WebP (SVG stays SVG) and stored in public/media/.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { ROOT, FIXTURE, FIXTURE_DIR } from './client.mjs';
import { warn } from './report.mjs';

const MEDIA_DIR = path.join(ROOT, 'public/media');
const saved = new Map(); // one download per file, also when it is used twice

export async function resetMedia() {
  await fs.rm(MEDIA_DIR, { recursive: true, force: true });
  await fs.mkdir(MEDIA_DIR, { recursive: true });
}

async function download(url) {
  if (url.startsWith('fixture://')) return fs.readFile(path.join(FIXTURE_DIR, 'files', url.slice('fixture://'.length)));
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`Image download failed (HTTP ${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

async function save(url, maxWidth) {
  const key = url.split('?')[0];
  if (saved.has(key)) return saved.get(key);
  const buf = await download(url);
  const hash = crypto.createHash('sha1').update(key).digest('hex').slice(0, 16);
  let image;
  if (/\.svg$/i.test(key)) {
    await fs.writeFile(path.join(MEDIA_DIR, `${hash}.svg`), buf);
    image = { src: `media/${hash}.svg`, width: null, height: null };
  } else {
    const { data, info } = await sharp(buf).rotate().resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    await fs.writeFile(path.join(MEDIA_DIR, `${hash}.webp`), data);
    image = { src: `media/${hash}.webp`, width: info.width, height: info.height };
  }
  saved.set(key, image);
  return image;
}

/** Saves an image; a failure is a warning in the build report, never a stopped build. */
export async function saveImage(url, where, { maxWidth = 1600 } = {}) {
  if (!url) return null;
  try {
    return await save(url, maxWidth);
  } catch (e) {
    warn(`${where}: image could not be saved (${e.message}).`);
    return null;
  }
}

/** The video's own thumbnail from YouTube, for concepts without an uploaded one. */
export async function youtubeThumbnail(youtubeId, where) {
  if (FIXTURE) return null; // tests run without network
  for (const size of ['maxresdefault', 'hqdefault']) {
    const image = await save(`https://i.ytimg.com/vi/${youtubeId}/${size}.jpg`, 1280).catch(() => null);
    if (image) return image;
  }
  warn(`${where}: no YouTube thumbnail could be downloaded.`);
  return null;
}
