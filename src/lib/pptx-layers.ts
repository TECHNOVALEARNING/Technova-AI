// Imported PowerPoint templates as editable TechNova Design documents. scripts/import-pptx-templates.ps1 has PowerPoint
// split every slide into its « motif » (background, patterns, shapes and decoration, one picture: bg-NN.webp), its
// pictures (img-NN-KK.webp) and its text boxes; scripts/build-pptx-layers.mjs writes them to
// public/media/pptx-templates/<slug>/layers.json in Créativité pixels. Here they become a DesignDoc: the motif is a
// locked picture under everything (changed from the editor's « Motif » panel), texts and pictures are free elements.
import { FONT_STANDINS, uid, type DesignDoc, type DesignEl, type DesignPageDoc } from "@/components/design/doc";
import { DESIGN_FONTS } from "@/lib/design-fonts";
import { PPTX_TEMPLATES } from "@/lib/pptx-templates";

type LayerEl = DesignEl extends infer T ? (T extends DesignEl ? Omit<T, "id"> : never) : never;
export type LayersFile = { w: number; h: number; fonts: { family: string; weights: (number | string)[] }[]; pages: { bg: string; els: LayerEl[] }[] };

export const layersBase = (slug: string) => `/media/pptx-templates/${slug}/`;
const pad = (n: number) => String(n).padStart(2, "0");
/** Motif picture of one slide (1-based) and its small version for the motif gallery. */
export const motifSrc = (slug: string, n: number) => `${layersBase(slug)}bg-${pad(n)}.webp`;
export const motifThumb = (slug: string, n: number) => `${layersBase(slug)}bgthumb-${pad(n)}.webp`;

const cache = new Map<string, Promise<LayersFile | null>>();
/** The deck's layers, or null when the template was imported before layers existed (run the import again). */
export function loadLayers(slug: string) {
  let p = cache.get(slug);
  if (!p) {
    p = fetch(`${layersBase(slug)}layers.json`).then((r) => (r.ok ? (r.json() as Promise<LayersFile>) : null)).catch(() => null);
    p.then((v) => { if (!v) cache.delete(slug); }).catch(() => {});
    cache.set(slug, p);
  }
  return p;
}

/** Fonts that are not on Google Fonts (Office and system fonts): never requested. */
const NOT_GOOGLE = new Set(["arial", "arial black", "arial narrow", "calibri", "calibri light", "cambria", "candara", "consolas", "constantia", "corbel", "courier new", "georgia", "gill sans mt", "gill sans", "goudy old style", "felix titling",
  "impact", "proxima nova", "bahnschrift", "century gothic", "segoe ui", "tahoma", "verdana", "trebuchet ms", "times new roman", "helvetica", "helvetica neue", "garamond", "book antiqua", "franklin gothic", "palatino linotype", "lucida sans", "avenir", "futura", "gotham"]);

/** Loads every font a deck uses from Google Fonts (one stylesheet per family, so one unknown name breaks nothing). */
export function ensureDeckFonts(fonts: LayersFile["fonts"]) {
  if (typeof document === "undefined") return;
  for (const f of fonts) {
    const family = FONT_STANDINS[f.family] ?? f.family;
    if (NOT_GOOGLE.has(family.toLowerCase()) || DESIGN_FONTS.some((d) => d.name === family)) continue;
    const key = family.toLowerCase();
    if (document.querySelector(`link[data-deck-font="${CSS.escape(key)}"]`)) continue;
    const nums = [...new Set(f.weights.map((w) => Number(String(w).replace("i", ""))).filter((w) => w >= 100 && w <= 900))].sort((a, b) => a - b);
    const italic = f.weights.some((w) => String(w).startsWith("i"));
    const spec = italic ? `ital,wght@${[...nums.map((w) => `0,${w}`), ...nums.map((w) => `1,${w}`)].join(";")}` : `wght@${nums.join(";")}`;
    const link = document.createElement("link");
    link.rel = "stylesheet"; link.dataset["deckFont"] = key;
    link.href = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:${spec}&display=swap`;
    // A family Google does not serve answers 400: retry once with the regular weight only, then give up quietly.
    link.onerror = () => { if (!link.dataset["retry"]) { link.dataset["retry"] = "1"; link.href = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}&display=swap`; } };
    document.head.appendChild(link);
  }
}

/** Font size for a new text in a box drawn for another one: a title keeps its lines on one line each (narrower
 *  when a line is longer than the template's), a paragraph keeps its area (smaller when there is more text). */
export function fitSize(size: number, sample: string, next: string) {
  const a = sample.split("\n"), b = next.split("\n");
  const wa = Math.max(...a.map((l) => l.length)), wb = Math.max(...b.map((l) => l.length));
  let k = 1;
  if (wa <= 32) {
    if (wb > wa) k = Math.min(k, (wa + 1) / (wb + 1));
    if (b.length > a.length) k = Math.min(k, a.length / b.length);
  } else if (next.length > sample.length * 1.05) k = Math.sqrt(sample.length / next.length);
  return Math.round(size * Math.max(0.55, k) * 10) / 10;
}

/** One slide as a page: the motif picture first (locked), then the pictures and texts in PowerPoint's order.
 *  texts: the new content of the slide's text boxes in order — a string replaces, "" removes the box, null keeps it. */
function toPage(slug: string, file: LayersFile, index: number, texts?: (string | null)[]): DesignPageDoc {
  const p = file.pages[index]!;
  const base = layersBase(slug);
  const elements: DesignEl[] = [{ id: uid(), type: "image", x: 0, y: 0, w: file.w, h: file.h, src: base + p.bg, radius: 0, motif: true, fit: "fill" }];
  let t = 0;
  for (const e of p.els) {
    if (e.type === "image") { elements.push({ ...e, id: uid(), src: base + e.src } as DesignEl); continue; }
    if (e.type !== "text") continue;
    const next = texts?.[t++];
    if (next === "") continue;
    elements.push({ ...e, id: uid(), ...(typeof next === "string" ? { text: next, size: fitSize(e.size, e.text, next) } : {}) } as DesignEl);
  }
  return { id: uid(), bg: "#ffffff", elements };
}

/** The deck (or the chosen slides, 0-based, in that order) as an editable document; null when it has no layers. */
export async function layersToDoc(slug: string, pick?: { slides: number[]; texts?: (string | null)[][] }): Promise<DesignDoc | null> {
  const file = await loadLayers(slug);
  if (!file) return null;
  ensureDeckFonts(file.fonts);
  const slides = (pick?.slides ?? file.pages.map((_, i) => i)).filter((i) => i >= 0 && i < file.pages.length);
  return { w: file.w, h: file.h, pages: slides.map((i, k) => toPage(slug, file, i, pick?.texts?.[k])) };
}

/** Every deck's motifs for the « Motif » panel, decks of the document's shape first. */
export function motifLibrary(w: number, h: number) {
  const ratio = w / h;
  return PPTX_TEMPLATES.filter((t) => t.layers).sort((a, b) => Math.abs(a.w / a.h - ratio) - Math.abs(b.w / b.h - ratio)).map((t) => ({ slug: t.slug, title: t.fr, en: t.en, slides: t.slides, same: Math.abs(t.w / t.h - ratio) < 0.05 }));
}
