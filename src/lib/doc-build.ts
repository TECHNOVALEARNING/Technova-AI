// Builds the Word and Excel files of a chat file card (src/lib/doc-gen.ts) in the browser, styled with the chosen
// TechNova palette and Office-safe fonts so they open and edit cleanly in Word, Excel, LibreOffice or Google Docs.
// Libraries load on demand; nothing is sent anywhere. PowerPoint goes through Créativité (DocCard → design-export).
import { OFFICE_FONTS, type ExcelSpec, type WordSpec } from "@/lib/doc-gen";
import { fileName, save } from "@/lib/export-reply";

/** Colours of a file, from a Créativité palette (hex without #). Dark palettes keep a white page. */
export type OfficeColors = { accent: string; ink: string; muted: string; soft: string; line: string; headFill: string; headText: string };

export function officeColors(p: { id: string; accent: string; ink: string; muted: string; soft: string; line: string; bg: string }): OfficeColors {
  const h = (c: string) => c.replace("#", "").toUpperCase();
  const dark = parseInt(h(p.bg).slice(0, 2), 16) < 0x60;
  // On a white page a dark palette's text colours are too light: dark ink, a deeper accent, and a dark header row.
  if (dark) return { accent: "8A6A2F", ink: "1B1C20", muted: "5F6068", soft: "F4F1EA", line: "DDD8CC", headFill: "1B1C20", headText: h(p.accent) };
  return { accent: h(p.accent), ink: h(p.ink), muted: h(p.muted), soft: h(p.soft), line: h(p.line), headFill: h(p.accent), headText: "FFFFFF" };
}

export async function downloadWord(spec: WordSpec, paletteId: string, c: OfficeColors, lang: "fr" | "en") {
  const d = await import("docx");
  const fonts = OFFICE_FONTS[paletteId] ?? OFFICE_FONTS["ardoise"]!;
  const children: (InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>)[] = [];
  const rule = () => new d.Paragraph({ spacing: { after: 240 }, border: { bottom: { style: d.BorderStyle.SINGLE, size: 12, color: c.accent, space: 6 } } });
  if (spec.kind !== "letter") {
    children.push(new d.Paragraph({ spacing: { after: 80 }, children: [new d.TextRun({ text: spec.title, font: fonts.head, size: spec.kind === "cv" ? 44 : 52, bold: true, color: c.ink })] }));
    if (spec.subtitle) children.push(new d.Paragraph({ spacing: { after: 60 }, children: [new d.TextRun({ text: spec.subtitle, size: 24, color: c.muted })] }));
    if (spec.kind !== "cv") children.push(new d.Paragraph({ spacing: { after: 0 }, children: [new d.TextRun({ text: new Date().toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" }), size: 18, color: c.muted })] }));
    children.push(rule());
  }
  let list = 0;
  for (const b of spec.blocks) {
    if (b.t === "h1") children.push(new d.Paragraph({ heading: d.HeadingLevel.HEADING_1, children: [new d.TextRun(b.text)] }));
    else if (b.t === "h2") children.push(new d.Paragraph({ heading: d.HeadingLevel.HEADING_2, children: [new d.TextRun(b.text)] }));
    else if (b.t === "p") b.text.split(/\n+/).forEach((line) => children.push(new d.Paragraph({ spacing: { after: 140, line: 300 }, children: [new d.TextRun(line)] })));
    else if (b.t === "quote") children.push(new d.Paragraph({ spacing: { before: 120, after: 160 }, indent: { left: 360 }, border: { left: { style: d.BorderStyle.SINGLE, size: 18, color: c.accent, space: 10 } }, children: [new d.TextRun({ text: b.text, italics: true, color: c.muted })] }));
    else if (b.t === "ul") b.items.forEach((it) => children.push(new d.Paragraph({ bullet: { level: 0 }, spacing: { after: 80 }, children: [new d.TextRun(it)] })));
    else if (b.t === "ol") { list++; b.items.forEach((it) => children.push(new d.Paragraph({ numbering: { reference: "numbers", level: 0, instance: list }, spacing: { after: 80 }, children: [new d.TextRun(it)] }))); }
    else if (b.t === "table" && b.rows.length) {
      const cols = Math.max(...b.rows.map((r) => r.length));
      const border = { style: d.BorderStyle.SINGLE, size: 4, color: c.line };
      const rows = b.rows.map((r, i) => new d.TableRow({ tableHeader: i === 0, children: Array.from({ length: cols }, (_, j) => new d.TableCell({
        margins: { top: 60, bottom: 60, left: 100, right: 100 },
        ...(i === 0 ? { shading: { type: d.ShadingType.CLEAR, fill: c.headFill, color: "auto" } } : i % 2 === 0 ? { shading: { type: d.ShadingType.CLEAR, fill: c.soft, color: "auto" } } : {}),
        children: [new d.Paragraph({ children: [new d.TextRun({ text: r[j] ?? "", bold: i === 0, color: i === 0 ? c.headText : c.ink, size: 20 })] })],
      })) }));
      children.push(new d.Table({ width: { size: 100, type: d.WidthType.PERCENTAGE }, borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border }, rows }));
      children.push(new d.Paragraph({ spacing: { after: 120 } }));
    }
  }
  const doc = new d.Document({
    creator: "TechNova AI Hub", title: spec.title,
    numbering: { config: [{ reference: "numbers", levels: [{ level: 0, format: d.LevelFormat.DECIMAL, text: "%1.", alignment: d.AlignmentType.START, style: { paragraph: { indent: { left: 420, hanging: 300 } } } }] }] },
    styles: {
      default: { document: { run: { font: fonts.body, size: 22, color: c.ink } } },
      paragraphStyles: [
        { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: fonts.head, size: 32, bold: true, color: c.accent }, paragraph: { spacing: { before: 360, after: 140 }, keepNext: true } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: fonts.head, size: 26, bold: true, color: c.ink }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true } },
      ],
    },
    sections: [{
      properties: { page: { margin: { top: 1300, bottom: 1300, left: 1300, right: 1300 } } },
      footers: { default: new d.Footer({ children: [new d.Paragraph({ alignment: d.AlignmentType.CENTER, children: [new d.TextRun({ children: [d.PageNumber.CURRENT, " / ", d.PageNumber.TOTAL_PAGES], size: 16, color: c.muted })] })] }) },
      children,
    }],
  });
  save(await d.Packer.toBlob(doc), fileName(spec.title, "docx"));
}

const FORMATS: Record<string, string> = { fcfa: '#,##0 "FCFA"', eur: '#,##0.00 "€"', usd: '"$"#,##0.00', percent: "0%", date: "dd/mm/yyyy" };
const isMoney = (t: string) => t === "number" || t === "fcfa" || t === "eur" || t === "usd";

export async function downloadExcel(spec: ExcelSpec, paletteId: string, c: OfficeColors) {
  const ExcelJS = (await import("exceljs")).default;
  const fonts = OFFICE_FONTS[paletteId] ?? OFFICE_FONTS["ardoise"]!;
  const book = new ExcelJS.Workbook();
  book.creator = "TechNova AI Hub"; book.title = spec.title;
  const used = new Set<string>();
  for (const s of spec.sheets) {
    let name = s.name; for (let i = 2; used.has(name.toLowerCase()); i++) name = `${s.name.slice(0, 28)} ${i}`;
    used.add(name.toLowerCase());
    const ws = book.addWorksheet(name, { properties: { tabColor: { argb: `FF${c.accent}` } }, views: [{ state: "frozen", ySplit: 1 }] });
    const n = s.columns.length;
    const thin = { style: "thin" as const, color: { argb: `FF${c.line}` } };
    const header = ws.addRow(s.columns.map((col) => col.header));
    header.height = 24;
    header.eachCell((cell) => {
      cell.font = { name: fonts.body, bold: true, color: { argb: `FF${c.headText}` } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${c.headFill}` } };
      cell.alignment = { vertical: "middle", wrapText: true };
      cell.border = { top: thin, bottom: thin, left: thin, right: thin };
    });
    s.rows.forEach((r, i) => {
      const row = ws.addRow(s.columns.map((col, j) => {
        const v = r[j] ?? null;
        if (typeof v === "string" && v.startsWith("=")) return { formula: v.slice(1) };
        if (col.type === "date" && typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T00:00:00Z`);
        if (col.type !== "text" && typeof v === "string" && /^-?\d+(?:[.,]\d+)?$/.test(v.replace(/\s/g, ""))) return Number(v.replace(/\s/g, "").replace(",", "."));
        return v;
      }));
      row.eachCell({ includeEmpty: true }, (cell, j) => {
        if (j > n) return;
        cell.font = { name: fonts.body, color: { argb: `FF${c.ink}` } };
        cell.border = { top: thin, bottom: thin, left: thin, right: thin };
        if (i % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${c.soft}` } };
      });
    });
    s.columns.forEach((col, j) => {
      const column = ws.getColumn(j + 1);
      const values = s.rows.map((r) => r[j]);
      const fmt = FORMATS[col.type] ?? (col.type === "number" ? (values.every((v) => typeof v !== "number" || Number.isInteger(v)) ? "#,##0" : "#,##0.00") : undefined);
      if (fmt) for (let rr = 2; rr <= s.rows.length + 2; rr++) ws.getCell(rr, j + 1).numFmt = fmt;
      const longest = Math.max(col.header.length, ...values.map((v) => (v == null ? 0 : String(v).startsWith("=") ? 12 : String(v).length)));
      column.width = col.width ?? Math.min(50, Math.max(10, longest + 3));
    });
    if (s.total && s.rows.length) {
      const last = s.rows.length + 1;
      const letter = (j: number) => ws.getColumn(j + 1).letter;
      const total = ws.addRow(s.columns.map((col, j) => (j === 0 ? "Total" : isMoney(col.type) ? { formula: `SUM(${letter(j)}2:${letter(j)}${last})` } : null)));
      total.eachCell({ includeEmpty: true }, (cell, j) => {
        if (j > n) return;
        cell.font = { name: fonts.body, bold: true, color: { argb: `FF${c.ink}` } };
        cell.border = { top: { style: "medium", color: { argb: `FF${c.accent}` } }, bottom: thin };
        const fmt = FORMATS[s.columns[j - 1]?.type ?? ""] ?? (s.columns[j - 1]?.type === "number" ? "#,##0" : undefined);
        if (fmt && j > 1) cell.numFmt = fmt;
      });
    }
    if (s.rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: s.rows.length + 1, column: n } };
  }
  const buf = await book.xlsx.writeBuffer();
  save(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fileName(spec.title, "xlsx"));
}
