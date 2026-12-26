// Prepares badge files from the design SOP (section 3, "Badge files") for the website:
//   node scripts/add-badge.mjs path/to/500_views.svg [more files]
// Canva puts two 2000 px pictures of the logo into every SVG (over 1 MB). This script shrinks
// only those pictures and saves the file under the same name in public/badges/.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const OUT = new URL('../public/badges/', import.meta.url).pathname;
const SIZE = 450; // sharp enough for a badge of 9rem on high-resolution screens

for (const file of process.argv.slice(2)) {
  let svg = await fs.readFile(file, 'utf8');
  if (/<script|\son\w+=|<foreignObject/i.test(svg)) throw new Error(`${file} contains scripts and was not added.`);
  for (const [whole, data] of svg.matchAll(/data:image\/(?:png|jpe?g);base64,([^"]+)/g)) {
    const small = await sharp(Buffer.from(data, 'base64')).resize({ width: SIZE, withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer();
    svg = svg.replace(whole, `data:image/webp;base64,${small.toString('base64')}`);
  }
  await fs.writeFile(path.join(OUT, path.basename(file)), svg);
  console.log(`${path.basename(file)}: ${Math.round(svg.length / 1024)} KB`);
}
