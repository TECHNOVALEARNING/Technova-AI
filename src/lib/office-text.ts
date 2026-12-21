// Plain text of Excel (.xlsx) and PowerPoint (.pptx) files from their unzipped XML parts. Shared by the server file
// pipeline (files.server.ts, which unzips with its zip-bomb limits) and the browser (Créativité « Importer un fichier »).

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ""; }
    return entities[e.toLowerCase()] ?? m;
  });
}

export const xmlText = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => decodeEntities(m[1] ?? ""));

/** Zip entries needed by xlsxTextFrom. */
export const isXlsxTextPart = (n: string) => n === "xl/sharedStrings.xml" || n === "xl/workbook.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n);
/** Zip entries needed by pptxTextFrom. */
export const isPptxTextPart = (n: string) => /^ppt\/(slides|notesSlides)\/(slide|notesSlide)\d+\.xml$/.test(n);

type Parts = Record<string, Uint8Array>;

/** One "## Sheet" block per worksheet, cells separated by tabs. */
export function xlsxTextFrom(files: Parts) {
  const dec = new TextDecoder();
  const shared = files["xl/sharedStrings.xml"] ? [...dec.decode(files["xl/sharedStrings.xml"]).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => xmlText(m[1] ?? "", "t").join("")) : [];
  const names = files["xl/workbook.xml"] ? [...dec.decode(files["xl/workbook.xml"]).matchAll(/<sheet [^>]*name="([^"]*)"/g)].map((m) => decodeEntities(m[1] ?? "")) : [];
  const sheets = Object.keys(files).filter((n) => n.startsWith("xl/worksheets/")).sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]));
  const out: string[] = [];
  sheets.forEach((name, i) => {
    const xml = dec.decode(files[name]);
    const rows = [...xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) => [...(r[1] ?? "").matchAll(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map((c) => {
      const attrs = c[1] ?? ""; const body = c[2] ?? "";
      if (/t="s"/.test(attrs)) return shared[Number(xmlText(body, "v")[0])] ?? "";
      if (/t="inlineStr"/.test(attrs)) return xmlText(body, "t").join("");
      return xmlText(body, "v")[0] ?? "";
    }).join("\t")).filter((r) => r.trim());
    if (rows.length) out.push(`## ${names[i] ?? `Sheet ${i + 1}`}\n${rows.join("\n")}`);
  });
  return { text: out.join("\n\n"), pages: sheets.length };
}

/** One "## Slide N" block per slide, with its speaker notes. */
export function pptxTextFrom(files: Parts) {
  const dec = new TextDecoder();
  const num = (n: string) => Number(n.match(/(\d+)\.xml$/)?.[1] ?? 0);
  const slides = Object.keys(files).filter((n) => n.startsWith("ppt/slides/")).sort((a, b) => num(a) - num(b));
  const text = slides.map((name) => {
    const body = xmlText(dec.decode(files[name]), "a:t").join(" ");
    const notes = files[`ppt/notesSlides/notesSlide${num(name)}.xml`];
    return `## Slide ${num(name)}\n${body}${notes ? `\nNotes: ${xmlText(dec.decode(notes), "a:t").join(" ")}` : ""}`;
  }).join("\n\n");
  return { text, pages: slides.length };
}
