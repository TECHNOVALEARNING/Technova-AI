// Pictures for exports: an imported deck's motif and pictures are served as WebP files (/media/pptx-templates/…) and may
// carry colour settings (ImgFilter) that the page shows with a CSS filter. PowerPoint needs the final pixels in a
// PNG / JPEG data URL: the same filter is applied here pixel by pixel (CSS filter matrices, then the « color » blend of
// the tint), so it works in every browser, Safari included (canvas filter is not everywhere).
import type { ImgFilter } from "./doc";

type M = number[];
const hueMatrix = (deg: number): M => {
  const r = (deg * Math.PI) / 180, a = Math.cos(r), b = Math.sin(r);
  return [0.213 + 0.787 * a - 0.213 * b, 0.715 - 0.715 * a - 0.715 * b, 0.072 - 0.072 * a + 0.928 * b,
    0.213 - 0.213 * a + 0.143 * b, 0.715 + 0.285 * a + 0.14 * b, 0.072 - 0.072 * a - 0.283 * b,
    0.213 - 0.213 * a - 0.787 * b, 0.715 - 0.715 * a + 0.715 * b, 0.072 + 0.928 * a + 0.072 * b];
};
const satMatrix = (s: number): M => [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s];
const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
const lum = (r: number, g: number, b: number) => 0.3 * r + 0.59 * g + 0.11 * b;
/** W3C « color » blend: the tint's hue and saturation with the picture's luminosity. */
function setLum(r: number, g: number, b: number, l: number): [number, number, number] {
  const d = l - lum(r, g, b); r += d; g += d; b += d;
  const L = lum(r, g, b), n = Math.min(r, g, b), x = Math.max(r, g, b);
  if (n < 0) { r = L + ((r - L) * L) / (L - n); g = L + ((g - L) * L) / (L - n); b = L + ((b - L) * L) / (L - n); }
  if (x > 255) { r = L + ((r - L) * (255 - L)) / (x - L); g = L + ((g - L) * (255 - L)) / (x - L); b = L + ((b - L) * (255 - L)) / (x - L); }
  return [r, g, b];
}

export const hasFilter = (f?: ImgFilter) => !!f && (!!f.hue || f.sat !== 1 || f.bright !== 1 || !!f.gray || (!!f.tint && (f.tintAmt ?? 0) > 0));

function applyFilter(px: Uint8ClampedArray, f: ImgFilter) {
  // Same order as filterCss: hue-rotate, saturate, brightness, grayscale (each clamped, like CSS).
  type Op = { m: M } | { k: number };
  const ops: Op[] = [];
  if (f.hue) ops.push({ m: hueMatrix(f.hue) });
  if (f.sat !== 1) ops.push({ m: satMatrix(f.sat) });
  if (f.bright !== 1) ops.push({ k: f.bright });
  if (f.gray) ops.push({ m: satMatrix(0) });
  const tint = f.tint && (f.tintAmt ?? 0) > 0 ? [parseInt(f.tint.slice(1, 3), 16), parseInt(f.tint.slice(3, 5), 16), parseInt(f.tint.slice(5, 7), 16)] as const : null;
  const amt = f.tintAmt ?? 0;
  for (let i = 0; i < px.length; i += 4) {
    let r = px[i]!, g = px[i + 1]!, b = px[i + 2]!;
    for (const op of ops) {
      if ("k" in op) { r = clamp(r * op.k); g = clamp(g * op.k); b = clamp(b * op.k); continue; }
      const m = op.m;
      const nr = m[0]! * r + m[1]! * g + m[2]! * b, ng = m[3]! * r + m[4]! * g + m[5]! * b, nb = m[6]! * r + m[7]! * g + m[8]! * b;
      r = clamp(nr); g = clamp(ng); b = clamp(nb);
    }
    if (tint) {
      const [tr, tg, tb] = setLum(tint[0], tint[1], tint[2], lum(r, g, b));
      r = clamp(r + (tr - r) * amt); g = clamp(g + (tg - g) * amt); b = clamp(b + (tb - b) * amt);
    }
    px[i] = r; px[i + 1] = g; px[i + 2] = b;
  }
}

/** The picture as PowerPoint can read it: PNG (transparency kept) or JPEG for an opaque motif, colour settings applied. */
export async function bakeImage(src: string, filter?: ImgFilter, opaque = false): Promise<string> {
  if (src.startsWith("data:image/png") || src.startsWith("data:image/jpeg")) { if (!hasFilter(filter)) return src; }
  let c: HTMLCanvasElement, ctx: CanvasRenderingContext2D;
  if (src.startsWith("data:image/svg")) {
    // TechNova pattern motifs (decor.ts) are SVG: drawn through an <img> (createImageBitmap refuses SVG) at 1.5×.
    const im = new Image(); im.src = src; await im.decode();
    const k = 1.5; c = document.createElement("canvas"); c.width = Math.round((im.naturalWidth || 1280) * k); c.height = Math.round((im.naturalHeight || 720) * k);
    ctx = c.getContext("2d")!; ctx.drawImage(im, 0, 0, c.width, c.height);
  } else {
    const blob = await (await fetch(src)).blob();
    const bmp = await createImageBitmap(blob);
    c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height;
    ctx = c.getContext("2d")!;
    ctx.drawImage(bmp, 0, 0);
    bmp.close?.();
  }
  if (filter && hasFilter(filter)) {
    const data = ctx.getImageData(0, 0, c.width, c.height);
    applyFilter(data.data, filter);
    ctx.putImageData(data, 0, 0);
  }
  return opaque ? c.toDataURL("image/jpeg", 0.9) : c.toDataURL("image/png");
}
