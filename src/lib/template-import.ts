// Admin console → Templates: turns a template file into the same pictures and layers as the PowerPoint import, in the
// admin's browser (no terminal, no PowerPoint): a PDF (exported from PowerPoint, Word, Canva, Google Slides…) or
// pictures (PNG / JPG / WebP, one per page).
//   slide-NN.webp 1600 px · thumb-NN.webp 480 px    the page as drawn
//   bg-NN.webp 1600 px · bgthumb-NN.webp 320 px     the page drawn WITHOUT its text: the motif
//   layers.json                                    every text line grouped into boxes (font, weight, size, colour
//                                                  measured from the pixels, alignment, line spacing)
// so the template opens in the Créativité editor with editable texts on its motif, like the imported decks.
import type { DesignFormatId } from "@/lib/design-formats";
import { formatById } from "@/lib/design-formats";
import type { LayersFile } from "@/lib/pptx-layers";

export type ImportedFile = { name: string; blob: Blob };
export type ImportResult = { files: ImportedFile[]; pages: number; w: number; h: number; fonts: string[]; texts: number };
export type Progress = (step: string, done: number, total: number) => void;

const pad = (n: number) => String(n).padStart(2, "0");
const toBlob = (c: HTMLCanvasElement, q = 0.86) => new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("canvas"))), "image/webp", q));
function scaled(src: HTMLCanvasElement | HTMLImageElement, w: number) {
  const sw = "naturalWidth" in src ? src.naturalWidth : src.width, sh = "naturalHeight" in src ? src.naturalHeight : src.height;
  const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.max(1, Math.round((w * sh) / sw));
  const ctx = c.getContext("2d")!; ctx.imageSmoothingQuality = "high"; ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

// ── Fonts ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const WEIGHTS: [RegExp, number][] = [[/thin|hairline/i, 100], [/extra ?light|ultra ?light/i, 200], [/light/i, 300], [/medium/i, 500], [/semi ?bold|demi ?bold/i, 600],
  [/extra ?bold|ultra ?bold/i, 800], [/black|heavy/i, 900], [/bold/i, 700]];
/** "ABCDEF+OpenSans-SemiBoldItalic" → { family: "Open Sans", weight: 600, italic: true } */
export function splitPdfFont(raw: string): { family: string; weight: number; italic: boolean } {
  const name = raw.replace(/^[A-Z]{6}\+/, "");
  const [fam = name, style = ""] = name.split(/[-,]/);
  const family = fam.replace(/MT$|PS$|Std$|Pro$/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").trim() || "Inter";
  const all = `${style} ${name}`;
  const weight = WEIGHTS.find(([re]) => re.test(style))?.[1] ?? (/bold/i.test(all) ? 700 : 400);
  return { family, weight, italic: /italic|oblique/i.test(all) };
}

// ── Text lines → boxes ─────────────────────────────────────────────────────────────────────────────────────────────
type Run = { text: string; x: number; base: number; w: number; size: number; font: string; weight: number; italic: boolean };
type Line = Run & { color: string };

function toLines(runs: Run[]): Run[] {
  const sorted = [...runs].sort((a, b) => a.base - b.base || a.x - b.x);
  const lines: Run[] = [];
  for (const r of sorted) {
    const last = lines[lines.length - 1];
    const gap = last ? r.x - (last.x + last.w) : 0;
    if (last && Math.abs(r.base - last.base) < r.size * 0.3 && Math.abs(r.size - last.size) < r.size * 0.12 && gap > -r.size * 0.3 && gap < r.size * 1.2) {
      last.text += (gap > r.size * 0.12 && !last.text.endsWith(" ") && !r.text.startsWith(" ") ? " " : "") + r.text;
      last.w = r.x + r.w - last.x;
      if (r.weight > last.weight) last.weight = r.weight;
    } else lines.push({ ...r });
  }
  return lines.filter((l) => l.text.trim());
}

type Box = { lines: Line[]; align: "left" | "center" | "right" };
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const near = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.abs(x[0]! - y[0]!) + Math.abs(x[1]! - y[1]!) + Math.abs(x[2]! - y[2]!) < 70; };
function toBoxes(lines: Line[]): Box[] {
  const boxes: Box[] = [];
  for (const l of [...lines].sort((a, b) => a.base - b.base || a.x - b.x)) {
    const box = boxes.find((b) => {
      const p = b.lines[b.lines.length - 1]!;
      const dy = l.base - p.base;
      if (dy <= l.size * 0.5 || dy > l.size * 1.9 || Math.abs(l.size - p.size) > l.size * 0.1 || l.font !== p.font || l.weight !== p.weight || !near(l.color, p.color)) return false;
      const left = Math.abs(l.x - p.x) < l.size * 0.6, centre = Math.abs(l.x + l.w / 2 - (p.x + p.w / 2)) < l.size * 0.6, right = Math.abs(l.x + l.w - (p.x + p.w)) < l.size * 0.6;
      if (b.lines.length > 1 && b.align === "center" && !centre) return false;
      if (b.lines.length > 1 && b.align === "right" && !right) return false;
      if (!left && !centre && !right) return false;
      if (b.lines.length === 1) b.align = left ? "left" : centre ? "center" : "right";
      return true;
    });
    if (box) box.lines.push(l); else boxes.push({ lines: [l], align: "left" });
  }
  return boxes;
}

/** Colour of a text line: the pixels that differ most between the page with and without text (the glyph cores,
 *  not their anti-aliased edges), averaged; null when the text draws nothing visible (hidden text, the invisible
 *  OCR layer of a scan), so it stays out of the layers and the page keeps what it shows. */
function lineColor(full: ImageData, bare: ImageData, x: number, top: number, w: number, h: number): string | null {
  const W = full.width, H = full.height;
  const hits: [number, number][] = [];
  const x0 = Math.max(0, Math.floor(x)), x1 = Math.min(W, Math.ceil(x + w)), y0 = Math.max(0, Math.floor(top)), y1 = Math.min(H, Math.ceil(top + h));
  const step = Math.max(1, Math.floor(((x1 - x0) * (y1 - y0)) / 40000));
  for (let y = y0; y < y1; y++) for (let xx = x0; xx < x1; xx += step) {
    const o = (y * W + xx) * 4;
    const d = Math.abs(full.data[o]! - bare.data[o]!) + Math.abs(full.data[o + 1]! - bare.data[o + 1]!) + Math.abs(full.data[o + 2]! - bare.data[o + 2]!);
    if (d > 60) hits.push([d, o]);
  }
  if (hits.length < 4) return null;
  hits.sort((a, b) => b[0] - a[0]);
  const core = hits.slice(0, Math.max(1, Math.ceil(hits.length * 0.3)));
  let r = 0, g = 0, b = 0;
  for (const [, o] of core) { r += full.data[o]!; g += full.data[o + 1]!; b += full.data[o + 2]!; }
  return "#" + [r, g, b].map((v) => Math.round(v / core.length).toString(16).padStart(2, "0")).join("");
}

// ── PDF ────────────────────────────────────────────────────────────────────────────────────────────────────────────
type PdfPage = {
  getViewport: (o: { scale: number }) => { width: number; height: number; transform: number[] };
  render: (o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<void> };
  getTextContent: () => Promise<{ items: { str?: string; transform?: number[]; width?: number; fontName?: string }[] }>;
  commonObjs: { get: (id: string) => { name?: string } | undefined; has?: (id: string) => boolean };
};
const mul = (m: number[], n: number[]) => [m[0]! * n[0]! + m[2]! * n[1]!, m[1]! * n[0]! + m[3]! * n[1]!, m[0]! * n[2]! + m[2]! * n[3]!, m[1]! * n[2]! + m[3]! * n[3]!, m[0]! * n[4]! + m[2]! * n[5]! + m[4]!, m[1]! * n[4]! + m[3]! * n[5]! + m[5]!];

async function renderPage(page: PdfPage, scale: number, withText: boolean) {
  const viewport = page.getViewport({ scale });
  const c = document.createElement("canvas"); c.width = Math.round(viewport.width); c.height = Math.round(viewport.height);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height);
  // The motif: the same drawing with every text call turned off (pdf.js draws loaded fonts with fillText).
  if (!withText) { ctx.fillText = () => {}; ctx.strokeText = () => {}; }
  await page.render({ canvasContext: ctx, viewport }).promise;
  return { canvas: c, viewport };
}

export async function importPdf(file: File, format: DesignFormatId, progress: Progress): Promise<ImportResult> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer())) as unknown as { numPages: number; getPage: (n: number) => Promise<PdfPage> };
  if (pdf.numPages > 120) throw new Error("TOO_MANY_PAGES");
  const out: ImportedFile[] = [];
  const fmt = formatById(format);
  const layers: LayersFile = { w: fmt.w, h: 0, fonts: [], pages: [] };
  const fontWeights = new Map<string, Set<number>>();
  let w = 0, h = 0, texts = 0;
  for (let n = 1; n <= pdf.numPages; n++) {
    progress("page", n - 1, pdf.numPages);
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    if (n === 1) { w = Math.round(base.width); h = Math.round(base.height); layers.h = Math.round((fmt.w * base.height) / base.width); }
    const scale = 1600 / base.width;
    const full = await renderPage(page, scale, true);
    const bare = await renderPage(page, scale, false);
    out.push({ name: `slide-${pad(n)}.webp`, blob: await toBlob(full.canvas) }, { name: `thumb-${pad(n)}.webp`, blob: await toBlob(scaled(full.canvas, 480), 0.8) });
    out.push({ name: `bg-${pad(n)}.webp`, blob: await toBlob(bare.canvas) }, { name: `bgthumb-${pad(n)}.webp`, blob: await toBlob(scaled(bare.canvas, 320), 0.7) });

    // Text runs in page pixels (1600 wide), then in Créativité pixels.
    const content = await page.getTextContent();
    const runs: Run[] = [];
    for (const it of content.items) {
      if (!it.str || !it.transform || !it.str.trim() && !it.str.includes(" ")) continue;
      const m = mul(full.viewport.transform, it.transform);
      const size = Math.hypot(m[2]!, m[3]!);
      if (size < 3 || Math.abs(m[1]!) > Math.abs(m[0]!) * 0.2) continue; // rotated text stays in the motif
      let raw = "";
      try { raw = (it.fontName && page.commonObjs.get(it.fontName)?.name) || ""; } catch { raw = ""; }
      const f = splitPdfFont(raw || "Inter");
      runs.push({ text: it.str, x: m[4]!, base: m[5]!, w: (it.width ?? 0) * scale, size, font: f.family, weight: f.weight, italic: f.italic });
    }
    const fullPx = full.canvas.getContext("2d")!.getImageData(0, 0, full.canvas.width, full.canvas.height);
    const barePx = bare.canvas.getContext("2d")!.getImageData(0, 0, bare.canvas.width, bare.canvas.height);
    const lines: Line[] = toLines(runs).flatMap((l) => {
      const color = lineColor(fullPx, barePx, l.x, l.base - l.size * 0.85, l.w, l.size * 1.05);
      return color ? [{ ...l, text: l.text.replace(/\s+/g, " ").trim(), color }] : [];
    });
    const k = fmt.w / full.canvas.width;
    const els: LayersFile["pages"][number]["els"] = [];
    for (const b of toBoxes(lines)) {
      const first = b.lines[0]!, size = first.size;
      const lh = b.lines.length > 1 ? Math.min(2.4, Math.max(0.9, (b.lines[b.lines.length - 1]!.base - first.base) / (b.lines.length - 1) / size)) : 1.2;
      const left = Math.min(...b.lines.map((l) => l.x)), right = Math.max(...b.lines.map((l) => l.x + l.w));
      const width = (right - left) * 1.04 + size * 0.3;
      const x = b.align === "center" ? (left + right) / 2 - width / 2 : b.align === "right" ? right - width : left;
      const top = first.base - ((lh - 1) / 2 + 0.82) * size;
      els.push({
        type: "text", x: Math.round(x * k), y: Math.round(top * k), w: Math.round(width * k), h: Math.round(b.lines.length * lh * size * k + 2),
        text: b.lines.map((l) => l.text).join("\n"), font: first.font, weight: first.weight, size: Math.round(size * k * 10) / 10,
        bold: first.weight >= 600, italic: first.italic, underline: false, color: first.color, highlight: "", align: b.align,
        lineHeight: Math.round(lh * 100) / 100, spacing: 0, upper: false, list: "none",
      });
      if (!fontWeights.has(first.font)) fontWeights.set(first.font, new Set());
      fontWeights.get(first.font)!.add(first.weight);
      texts++;
    }
    layers.pages.push({ bg: `bg-${pad(n)}.webp`, els });
  }
  layers.fonts = [...fontWeights].map(([family, ws]) => ({ family, weights: [...ws].sort((a, b) => a - b) }));
  out.push({ name: "layers.json", blob: new Blob([JSON.stringify(layers)], { type: "application/json" }) });
  progress("page", pdf.numPages, pdf.numPages);
  return { files: out, pages: pdf.numPages, w, h, fonts: [...fontWeights.keys()], texts };
}

/** Pictures (one per page): previews, and the picture itself as the motif of an empty editable page. */
export async function importImages(images: File[], format: DesignFormatId, progress: Progress): Promise<ImportResult> {
  const fmt = formatById(format);
  const out: ImportedFile[] = [];
  const layers: LayersFile = { w: fmt.w, h: 0, fonts: [], pages: [] };
  let w = 0, h = 0;
  for (let i = 0; i < images.length; i++) {
    progress("page", i, images.length);
    const url = URL.createObjectURL(images[i]!);
    try {
      const img = new Image(); img.src = url; await img.decode();
      if (i === 0) { w = img.naturalWidth; h = img.naturalHeight; layers.h = Math.round((fmt.w * h) / w); }
      const big = scaled(img, Math.min(1600, img.naturalWidth));
      const n = pad(i + 1);
      const blob = await toBlob(big);
      out.push({ name: `slide-${n}.webp`, blob }, { name: `thumb-${n}.webp`, blob: await toBlob(scaled(big, 480), 0.8) }, { name: `bg-${n}.webp`, blob }, { name: `bgthumb-${n}.webp`, blob: await toBlob(scaled(big, 320), 0.7) });
      layers.pages.push({ bg: `bg-${n}.webp`, els: [] });
    } finally { URL.revokeObjectURL(url); }
  }
  out.push({ name: "layers.json", blob: new Blob([JSON.stringify(layers)], { type: "application/json" }) });
  progress("page", images.length, images.length);
  return { files: out, pages: images.length, w, h, fonts: [], texts: 0 };
}

/** A URL-safe slug for a new template: u-<title>-<random>. */
export function templateSlug(title: string) {
  const base = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "modele";
  return `u-${base}-${Math.random().toString(36).slice(2, 8)}`;
}
