// Créativité → « Rédiger avec l'IA » → « Importer un fichier »: reads a document in the browser (nothing is uploaded
// or stored) so the AI can write the design from it — e.g. turn a report into a summary presentation. PDF, Word,
// Excel, CSV, PowerPoint and text files; a PDF with no text layer (scan) travels as the file itself, up to
// DESIGN_SOURCE_PDF_BYTES, and the model reads it. Libraries are loaded on demand.
import { isPptxTextPart, isXlsxTextPart, pptxTextFrom, xlsxTextFrom } from "@/lib/office-text";

/** Characters of document text sent to /api/design-ai (the rest is cut, and said so). */
export const DESIGN_SOURCE_MAX_CHARS = 60_000;
/** Largest file read in the browser. */
export const DESIGN_SOURCE_MAX_BYTES = 20 * 1024 * 1024;
/** Largest scanned PDF sent as is (the request must stay under the hosting body limit). */
export const DESIGN_SOURCE_PDF_BYTES = 3 * 1024 * 1024;
export const DESIGN_SOURCE_ACCEPT = ".pdf,.docx,.xlsx,.csv,.pptx,.txt,.md";

export type DesignSource = { name: string; text?: string; pdf?: string; pages?: number; chars: number; cut: boolean };

export class SourceError extends Error {}

const ext = (name: string) => name.toLowerCase().split(".").pop() ?? "";

async function unzipParts(bytes: Uint8Array, want: (name: string) => boolean) {
  const { unzipSync } = await import("fflate");
  // Only the XML parts holding text are inflated, each capped at 10 MB.
  return unzipSync(bytes, { filter: (info) => info.originalSize <= 10 * 1024 * 1024 && want(info.name) });
}

function toBase64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Reads the file; throws SourceError with a message key: "size" | "format" | "legacy" | "empty" | "scan_size". */
export async function readDesignSource(file: File): Promise<DesignSource> {
  if (file.size > DESIGN_SOURCE_MAX_BYTES) throw new SourceError("size");
  const e = ext(file.name);
  if (["doc", "xls", "ppt"].includes(e)) throw new SourceError("legacy");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text = ""; let pages: number | undefined;
  if (e === "pdf") {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(bytes.slice());
    const r = await extractText(pdf, { mergePages: true });
    text = r.text; pages = r.totalPages;
    // A scan has no text layer: the model reads the PDF itself.
    if (text.replace(/\s/g, "").length < 40) {
      if (file.size > DESIGN_SOURCE_PDF_BYTES) throw new SourceError("scan_size");
      return { name: file.name, pdf: toBase64(bytes), pages, chars: 0, cut: false };
    }
  } else if (e === "docx") {
    const mammoth = await import("mammoth");
    text = (await mammoth.extractRawText({ arrayBuffer: bytes.buffer as ArrayBuffer })).value;
  } else if (e === "xlsx") {
    const r = xlsxTextFrom(await unzipParts(bytes, isXlsxTextPart)); text = r.text; pages = r.pages;
  } else if (e === "pptx") {
    const r = pptxTextFrom(await unzipParts(bytes, isPptxTextPart)); text = r.text; pages = r.pages;
  } else if (["csv", "txt", "md"].includes(e)) {
    text = await file.text();
  } else throw new SourceError("format");
  text = text.replace(/ {2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 20) throw new SourceError("empty");
  const cut = text.length > DESIGN_SOURCE_MAX_CHARS;
  return { name: file.name, text: cut ? text.slice(0, DESIGN_SOURCE_MAX_CHARS) : text, ...(pages ? { pages } : {}), chars: Math.min(text.length, DESIGN_SOURCE_MAX_CHARS), cut };
}

export function sourceErrorText(key: string, fr: boolean) {
  const t: Record<string, [string, string]> = {
    size: ["Fichier trop lourd : 20 Mo au maximum.", "File too large: 20 MB at most."],
    legacy: ["Ancien format Office : enregistrez-le en .docx, .xlsx ou .pptx, puis réessayez.", "Old Office format: save it as .docx, .xlsx or .pptx, then try again."],
    format: ["Format non pris en charge : PDF, Word (.docx), Excel (.xlsx, .csv), PowerPoint (.pptx) ou texte.", "Unsupported format: PDF, Word (.docx), Excel (.xlsx, .csv), PowerPoint (.pptx) or text."],
    empty: ["Aucun texte lisible dans ce fichier.", "No readable text in this file."],
    scan_size: ["Ce PDF est une image scannée : 3 Mo au maximum pour qu'il soit lu. Compressez-le ou envoyez une version texte.", "This PDF is a scanned image: 3 MB at most to be read. Compress it or send a text version."],
  };
  const m = t[key] ?? ["Le fichier n'a pas pu être lu.", "The file could not be read."];
  return fr ? m[0] : m[1];
}
