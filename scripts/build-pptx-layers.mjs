// Turns the layers exported by scripts/import-pptx-templates.ps1 (public/media/pptx-templates/<slug>/layers.raw.json,
// in PowerPoint points) into what the site reads:
//   - <slug>/layers.json: the deck as a TechNova Design document (pixels of the Créativité format: 1280 × 720 for
//     16:9, 794 × 1123 for A4), one page per slide = its motif picture (bg-NN.webp) + pictures + text boxes with
//     their font, weight, size, colour, alignment, spacing and vertical anchor, plus the fonts to load;
//   - src/lib/pptx-slots.json: for the chat's AI, every slide's texts in order (a sample and its length), slides that
//     only explain how to use the template marked skip.
//   - layers: true on the deck in src/lib/pptx-templates.json.
// Run by the import script; can also be run alone: node scripts/build-pptx-layers.mjs
import { existsSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../public/media/pptx-templates", import.meta.url));
const slotsFile = fileURLToPath(new URL("../src/lib/pptx-slots.json", import.meta.url));
const manifestFile = fileURLToPath(new URL("../src/lib/pptx-templates.json", import.meta.url));
const manifest = JSON.parse(readFileSync(manifestFile, "utf8").replace(/^\uFEFF/, ""));

const WEIGHTS = { thin: 100, hairline: 100, extralight: 200, ultralight: 200, light: 300, regular: 400, normal: 400, book: 400, medium: 500, semibold: 600, demibold: 600, bold: 700, extrabold: 800, ultrabold: 800, black: 900, heavy: 900 };
/** "Montserrat ExtraBold" → Montserrat 800; "Nunito Sans ExtraLight" → Nunito Sans 200; "Arial" → Arial. */
function splitFont(name, bold) {
  const parts = String(name || "Arial").trim().split(/\s+/);
  let weight = null;
  while (parts.length > 1) {
    const w = WEIGHTS[parts[parts.length - 1].toLowerCase()];
    if (!w) break;
    weight = weight ?? w; parts.pop();
  }
  const w = weight ?? 400;
  return { family: parts.join(" "), weight: bold && w < 600 ? 700 : w };
}
const r1 = (n) => Math.round(n * 10) / 10;
const ALIGN = { 1: "left", 2: "center", 3: "right", 4: "justify" };
const SKIP = /google slides|canva\b|slidesgo|freepik|slidescarnival|flaticon|storyset|wepik|how to use this|instructions for use|attribution|icon pack|alternative resources|thanks for downloading|this presentation template/i;

const slots = [];
for (const t of manifest) {
  const dir = join(root, t.slug);
  const rawFile = join(dir, "layers.raw.json");
  if (!existsSync(rawFile)) {
    // Already built (no new export): keep the existing layers and slots.
    const built = join(dir, "layers.json");
    if (existsSync(built)) slots.push(JSON.parse(readFileSync(built, "utf8")).slots);
    continue;
  }
  const raw = JSON.parse(readFileSync(rawFile, "utf8").replace(/^\uFEFF/, ""));
  const ratio = raw.w / raw.h;
  const [W, H] = Math.abs(ratio - 16 / 9) < 0.03 ? [1280, 720] : Math.abs(ratio - 210 / 297) < 0.02 ? [794, 1123] : [1280, Math.round(1280 * raw.h / raw.w)];
  const k = W / raw.w;
  const fonts = new Map();
  const deckSlots = { slug: t.slug, slides: [] };
  const pages = [];
  for (const slide of raw.slides) {
    const num = String(slide.n).padStart(2, "0");
    const els = [];
    const texts = [];
    for (const e of [].concat(slide.els ?? [])) {
      if (!e) continue;
      if (e.t === "image") {
        const src = String(e.file).replace(/\.png$/i, ".webp");
        if (!existsSync(join(dir, src))) continue;
        els.push({ type: "image", x: Math.round(e.l * k), y: Math.round(e.tp * k), w: Math.max(4, Math.round(e.w * k)), h: Math.max(4, Math.round(e.h * k)), src, radius: 0, fit: "fill" });
        continue;
      }
      const text = String(e.text ?? "").replace(/\n+$/, "");
      if (!text.trim()) continue;
      const { family, weight } = splitFont(e.font, e.bold);
      const set = fonts.get(family) ?? new Set(); set.add(weight); if (e.italic) set.add(`i${weight}`); fonts.set(family, set);
      const align = ALIGN[e.align] ?? "left";
      let x = (e.l + e.ml) * k, w = (e.w - e.ml - e.mr) * k;
      // Browsers set text a little wider than PowerPoint: some slack (all of it, for boxes that never wrap) so lines
      // break where they did; the extra room goes where the alignment keeps the text in place.
      const want = e.wrap ? w * 1.02 + 2 : Math.max(w, e.bw * k * 1.08 + 6);
      const grow = want - w;
      if (align === "center" || align === "justify") x -= grow / 2; else if (align === "right") x -= grow;
      w = want;
      const size = r1(e.size * k);
      els.push({
        type: "text", x: Math.round(x), y: Math.round((e.tp + e.mt) * k), w: Math.max(12, Math.round(w)), h: Math.max(8, Math.round((e.h - e.mt - e.mb) * k)),
        ...(e.rot ? { rot: Math.round(e.rot) } : {}), text,
        font: family, weight, size, bold: weight >= 600, italic: !!e.italic, underline: !!e.underline, color: e.color || "#000000", highlight: "", align,
        lineHeight: Math.round(Math.min(3, Math.max(0.8, e.rule ? e.within * 1.2 : e.within / e.size)) * 100) / 100, spacing: r1((e.spacing || 0) * k), upper: !!e.caps,
        list: e.bullet ? (e.btype === 2 ? "number" : "bullet") : "none", ...(e.anchor === 3 ? { valign: "middle" } : e.anchor === 4 ? { valign: "bottom" } : {}),
      });
      const lines = text.split(/\n/).length;
      texts.push({ s: text.replace(/\s+/g, " ").slice(0, 90), n: text.length, ...(lines > 1 ? { l: lines } : {}) });
    }
    pages.push({ bg: `bg-${num}.webp`, els });
    const all = texts.map((x) => x.s).join(" ");
    deckSlots.slides.push({ texts, ...(SKIP.test(all) || !texts.length ? { skip: true } : {}) });
  }
  const fontList = [...fonts].map(([family, set]) => ({ family, weights: [...set].sort() }));
  writeFileSync(join(dir, "layers.json"), JSON.stringify({ w: W, h: H, fonts: fontList, pages, slots: deckSlots }));
  unlinkSync(rawFile);
  slots.push(deckSlots);
  console.log(`${t.slug} : ${pages.length} diapositives, ${pages.reduce((n, p) => n + p.els.length, 0)} éléments modifiables`);
}
// The catalogue says which decks open in the editor (« Modifier ce modèle », motif gallery).
for (const t of manifest) { if (existsSync(join(root, t.slug, "layers.json"))) t.layers = true; else delete t.layers; }
writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + "\n");
// Folders of decks no longer in the manifest are ignored (the import script removes them).
writeFileSync(slotsFile, JSON.stringify(slots.filter(Boolean)) + "\n");
const kb = (statSync(slotsFile).size / 1024).toFixed(0);
console.log(`${slots.length} modèle(s) dans src/lib/pptx-slots.json (${kb} Ko). Calques prêts.`);
for (const d of readdirSync(root)) if (statSync(join(root, d)).isDirectory() && !manifest.some((t) => t.slug === d)) console.log(`(dossier hors catalogue ignoré : ${d})`);
