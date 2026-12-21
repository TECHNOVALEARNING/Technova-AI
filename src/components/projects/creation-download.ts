// « Télécharger » on a saved creation in Projets: the file is rebuilt in the browser from what was saved, like the
// exports inside Créativité and Tableur (nothing is sent anywhere, no credits).
import { loadCreation } from "@/lib/creations";
import { formatById } from "@/lib/design-formats";
import type { Workbook } from "@/lib/sheet/model";
import type { DesignDoc } from "@/components/design/doc";
import type { SavedDesign } from "@/components/design/DesignStudio";

export type CreationFormat = "pptx" | "pdf" | "html" | "xlsx" | "csv";

export const creationFormats = (kind: string, fr: boolean): [CreationFormat, string, string][] => kind === "sheet"
  ? [["xlsx", "Excel", ".xlsx"], ["csv", "CSV", fr ? "1re feuille" : "1st sheet"], ["pdf", "PDF", fr ? "impression" : "print"]]
  : [["pptx", "PowerPoint", ".pptx"], ["pdf", "PDF", fr ? "impression" : "print"], ["html", fr ? "Page web" : "Web page", ".html"]];

/** Downloads one saved creation in the chosen format. Throws a readable message when it cannot. */
export async function downloadCreation(id: string, format: CreationFormat, fr: boolean): Promise<void> {
  const row = await loadCreation(id);
  if (!row) throw new Error(fr ? "Fichier introuvable : il a peut-être expiré." : "File not found: it may have expired.");
  const title = row.title || (fr ? "Sans titre" : "Untitled");
  if (row.kind === "sheet") {
    const wb = row.data as unknown as Workbook;
    const io = await import("@/lib/sheet/sheet-io");
    if (format === "xlsx") return void (await io.exportXlsx({ ...wb, title }));
    if (format === "csv") return void io.exportCsv({ ...wb, title }, 0);
    if (io.printWorkbook({ ...wb, title }) === false) throw new Error(fr ? "Autorisez les fenêtres pop-up pour imprimer ou enregistrer en PDF." : "Allow pop-ups to print or save as PDF.");
    return;
  }
  const saved = row.data as unknown as SavedDesign;
  const { templateById, FONTS_HREF } = await import("@/components/design/designs");
  // The design fonts must be loaded before measuring or printing, as in Créativité.
  if (!document.querySelector("link[data-design-fonts]")) {
    const link = document.createElement("link");
    link.rel = "stylesheet"; link.href = FONTS_HREF; link.dataset["designFonts"] = "1";
    document.head.appendChild(link);
    await new Promise((r) => { link.onload = r; link.onerror = r; setTimeout(r, 4000); });
  }
  await (document.fonts?.ready ?? Promise.resolve());
  const template = templateById(saved.templateId);
  let doc: DesignDoc | null = saved.doc;
  if (!doc) {
    // Saved before any manual layout: draw the template with its texts and style, as « Mise en forme » does.
    if (!template) throw new Error(fr ? "Ce modèle n'existe plus : ouvrez le fichier pour l'exporter." : "This template no longer exists: open the file to export it.");
    const { templateToDoc } = await import("@/components/design/doc");
    const fmt = formatById(template.format);
    doc = await templateToDoc((i) => template.layout.render(saved.values, saved.palette ?? template.palette, i), template.layout.pages, fmt.w, fmt.h);
  }
  const ex = await import("@/components/design/design-export");
  const format_ = template?.format ?? "presentation";
  if (format === "pptx") return void (await ex.downloadDocPptx(doc, title));
  if (format === "html") return ex.downloadDocHtml(doc, format_, title, saved.values ?? {});
  if (!ex.printDoc(doc, format_, title)) throw new Error(fr ? "Autorisez les fenêtres pop-up pour imprimer ou enregistrer en PDF." : "Allow pop-ups to print or save as PDF.");
}
