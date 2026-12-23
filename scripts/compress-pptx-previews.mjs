// Turns the JPEG pictures written by scripts/import-pptx-templates.ps1 into WebP (about 3× lighter, no visible loss)
// and removes the JPEGs: public/media/pptx-templates/<slug>/slide-NN.webp (≤ 1600 px on the long side) and thumb-NN.webp;
// the editing layers too: bg-NN.webp (the slide's motif, 1600 px) + bgthumb-NN.webp (320 px, for the motif gallery) and
// img-NN-KK.webp (pictures exported from the PNGs, transparency kept).
// Run by the import script; can also be run alone: node scripts/compress-pptx-previews.mjs
import { readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("../public/media/pptx-templates", import.meta.url));
let before = 0, after = 0, count = 0;
for (const slug of readdirSync(root)) {
  const dir = join(root, slug);
  if (!statSync(dir).isDirectory()) continue;
  for (const f of readdirSync(dir)) {
    const m = /^(slide|thumb|bg)-(\d+)\.jpe?g$/i.exec(f) ?? /^(img)-(\d+-\d+)\.png$/i.exec(f);
    if (!m) continue;
    const src = join(dir, f);
    const out = join(dir, `${m[1]}-${m[2]}.webp`);
    const thumb = m[1] === "thumb";
    const size = thumb ? 480 : 1600;
    await sharp(src)
      .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
      .webp({ quality: thumb ? 72 : 80, effort: 5, smartSubsample: true, ...(m[1] === "img" ? { alphaQuality: 90 } : {}) })
      .toFile(out);
    before += statSync(src).size; after += statSync(out).size; count++;
    if (m[1] === "bg") {
      const small = join(dir, `bgthumb-${m[2]}.webp`);
      await sharp(src).resize({ width: 320, height: 320, fit: "inside" }).webp({ quality: 70, effort: 5 }).toFile(small);
      after += statSync(small).size;
    }
    unlinkSync(src);
  }
}
const mb = (n) => (n / 1048576).toFixed(1);
console.log(count ? `${count} image(s) en WebP : ${mb(before)} Mo → ${mb(after)} Mo.` : "Aucune image JPEG à convertir.");
