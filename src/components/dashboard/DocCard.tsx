import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Download, FileSpreadsheet, FileText, Loader2, Pencil, Presentation } from "lucide-react";
import { toast } from "sonner";
import { DOC_KIND_LABEL, type DocGenData, type SheetColumn } from "@/lib/doc-gen";
import { downloadExcel, downloadWord, officeColors } from "@/lib/doc-build";
import { formatById } from "@/lib/design-formats";
import { PALETTES, templateById } from "@/components/design/designs";
import { FittedPreview, useDesignFonts } from "@/components/design/DesignPreview";
import { DocPage, templateToDoc, type DesignDoc } from "@/components/design/doc";
import { layersToDoc } from "@/lib/pptx-layers";
import { pptxTemplate } from "@/lib/pptx-templates";
import { pptxPreset } from "@/components/design/PptxTemplates";
import { downloadDocPptx } from "@/components/design/design-export";
import type { SavedDesign } from "@/components/design/DesignStudio";
import { cn } from "@/lib/utils";

// A file made from the chat (/api/doc-gen): a preview in the chosen TechNova design and « Télécharger », which builds
// the editable .pptx / .docx / .xlsx in the browser; a PowerPoint also opens in Créativité to be changed there. A deck
// made on an imported motif template (data.deck) is rebuilt from its layers (src/lib/pptx-layers.ts) with the new texts.

/** One page of a document, scaled to the width of its box. */
function FittedDocPage({ doc, page }: { doc: DesignDoc; page: number }) {
  const [w, setW] = useState(0);
  const ro = useRef<ResizeObserver | null>(null);
  const box = useCallback((el: HTMLDivElement | null) => {
    ro.current?.disconnect(); ro.current = null;
    if (!el) return;
    const measure = () => setW(el.clientWidth);
    ro.current = new ResizeObserver(measure); ro.current.observe(el); measure();
  }, []);
  const k = w / doc.w;
  return <div ref={box} className="relative w-full overflow-hidden" style={{ aspectRatio: `${doc.w} / ${doc.h}` }}>
    {w > 0 && <div style={{ width: doc.w, height: doc.h, transform: `scale(${k})`, transformOrigin: "0 0" }}><DocPage doc={doc} page={page} /></div>}
  </div>;
}

type Lang = "fr" | "en";
const tx = (lang: Lang, fr: string, en: string) => (lang === "fr" ? fr : en);
const KIND_STYLE = { pptx: { Icon: Presentation, color: "#c43e1c" }, docx: { Icon: FileText, color: "#185abd" }, xlsx: { Icon: FileSpreadsheet, color: "#107c41" } } as const;

/** The PowerPoint's design: the layout in its palette, the model's texts, empty where it wrote nothing. */
function deckOf(data: DocGenData) {
  const template = data.layoutId ? templateById(`${data.layoutId}:${data.palette}`) : undefined;
  if (!template) return null;
  const values = Object.fromEntries(template.layout.fields.map((x) => [x.key, data.values?.[x.key] ?? ""]));
  return { template, values };
}

/** A cell as Excel will show it: formulas as ƒx, amounts and percentages formatted like the file. */
function cellText(v: string | number | null | undefined, type: SheetColumn["type"] | undefined, lang: Lang) {
  if (v === null || v === undefined) return "";
  if (typeof v === "string" && v.startsWith("=")) return "ƒx";
  if (typeof v !== "number") return v;
  const n = (d = 0) => v.toLocaleString(lang === "fr" ? "fr-FR" : "en-US", { maximumFractionDigits: d });
  return type === "fcfa" ? `${n()} FCFA` : type === "eur" ? `${n(2)} €` : type === "usd" ? `${n(2)}` : type === "percent" ? `${(v * 100).toLocaleString(lang === "fr" ? "fr-FR" : "en-US", { maximumFractionDigits: 1 })} %` : n(2);
}

export function DocCard({ data, lang }: { data: DocGenData; lang: Lang }) {
  useDesignFonts();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const deck = useMemo(() => (data.kind === "pptx" && !data.deck ? deckOf(data) : null), [data]);
  // Motif deck: the chosen slides of the imported template with the model's texts.
  const [motifDoc, setMotifDoc] = useState<DesignDoc | null>(null);
  const [motifFailed, setMotifFailed] = useState(false);
  useEffect(() => {
    if (!data.deck) return;
    let live = true;
    void layersToDoc(data.deck.slug, { slides: data.deck.slides, texts: data.deck.texts }).then((d) => { if (live) { setMotifDoc(d); setMotifFailed(!d); } });
    return () => { live = false; };
  }, [data.deck]);
  const motifTitle = data.deck ? pptxTemplate(data.deck.slug)?.[lang] ?? "" : "";
  const palette = PALETTES[data.palette] ?? PALETTES["ardoise"]!;
  const { Icon, color } = KIND_STYLE[data.kind];
  const label = DOC_KIND_LABEL[data.kind];
  const pages = deck?.template.layout.pages ?? motifDoc?.pages.length ?? data.deck?.slides.length ?? 0;
  const detail = data.kind === "pptx" ? `${pages} ${tx(lang, "diapositives", "slides")}`
    : data.kind === "docx" ? `${data.word?.blocks.filter((b) => b.t === "h1").length ?? 0} ${tx(lang, "sections", "sections")}`
    : `${data.excel?.sheets.length ?? 0} ${tx(lang, "feuille(s)", "sheet(s)")}`;

  async function download() {
    setBusy(true);
    try {
      const c = officeColors(palette);
      if (data.kind === "pptx" && data.deck) {
        const doc = motifDoc ?? await layersToDoc(data.deck.slug, { slides: data.deck.slides, texts: data.deck.texts });
        if (!doc) throw new Error("layers");
        await downloadDocPptx(doc, data.title);
      } else if (data.kind === "pptx") {
        if (!deck) throw new Error("layout");
        const fmt = formatById(deck.template.format);
        const doc = await templateToDoc((i) => deck.template.layout.render(deck.values, deck.template.palette, i), pages, fmt.w, fmt.h);
        await downloadDocPptx(doc, data.title);
      } else if (data.kind === "docx" && data.word) await downloadWord(data.word, palette.id, c, lang);
      else if (data.kind === "xlsx" && data.excel) await downloadExcel(data.excel, palette.id, c);
    } catch { toast.error(tx(lang, "Le fichier n'a pas pu être préparé. Réessayez.", "The file could not be prepared. Try again.")); }
    finally { setBusy(false); }
  }
  async function editInCreativity() {
    let designPreset: SavedDesign | null = null;
    if (data.deck) designPreset = await pptxPreset(data.deck.slug, { slides: data.deck.slides, texts: data.deck.texts }, data.title);
    else if (deck) designPreset = { templateId: deck.template.id, values: deck.values, palette: deck.template.palette, doc: null };
    if (!designPreset) { toast.error(tx(lang, "Ce modèle n'est plus disponible.", "This template is no longer available.")); return; }
    void navigate({ to: "/dashboard/registry", search: { section: "design" } as never, state: ((s: Record<string, unknown>) => ({ ...s, designPreset })) as never });
  }

  return <div className="w-full max-w-[600px] overflow-hidden rounded-2xl border border-border bg-card">
    <div className="flex items-center gap-3 border-b border-border px-4 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: color }}><Icon className="size-[18px]" /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold">{data.title}</p>
        <p className="truncate text-[11.5px] text-muted-foreground">{label[lang]} · {detail} · {data.deck ? `${tx(lang, "modèle", "template")} ${motifTitle}` : <>{tx(lang, "style", "style")} {palette[lang]}{deck ? ` · ${deck.template.layout[lang]}` : ""}</>}</p>
      </div>
    </div>

    {(deck || data.deck) && <div className="bg-secondary/50 pb-2">
      {deck ? <div className="aspect-video w-full"><FittedPreview template={deck.template} values={deck.values} page={page} fill={0.9} /></div>
        : <div className="px-[5%] pt-[3%]">{motifDoc ? <div className="overflow-hidden rounded-md shadow-md"><FittedDocPage doc={motifDoc} page={Math.min(page, motifDoc.pages.length - 1)} /></div>
          : <div className="grid aspect-video w-full place-items-center rounded-md bg-background/60 text-[12px] text-muted-foreground">{motifFailed ? tx(lang, "Aperçu indisponible : ce modèle a été retiré.", "Preview unavailable: this template was removed.") : <Loader2 className="size-5 animate-spin" />}</div>}</div>}
      {pages > 1 && <div className="flex items-center justify-center gap-2">
        <button type="button" aria-label={tx(lang, "Diapositive précédente", "Previous slide")} disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="grid size-7 place-items-center rounded-full bg-background/90 shadow disabled:opacity-40"><ChevronLeft className="size-4" /></button>
        <span className="rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-medium tabular-nums shadow">{page + 1} / {pages}</span>
        <button type="button" aria-label={tx(lang, "Diapositive suivante", "Next slide")} disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} className="grid size-7 place-items-center rounded-full bg-background/90 shadow disabled:opacity-40"><ChevronRight className="size-4" /></button>
      </div>}
    </div>}

    {data.kind === "docx" && data.word && <div className="bg-secondary/50 px-4 py-4">
      <div className="mx-auto max-h-[260px] max-w-[440px] overflow-hidden rounded-md bg-white px-6 py-5 text-[#1c1917] shadow-md">
        <p className="text-[16px] font-bold leading-tight">{data.word.title}</p>
        {data.word.subtitle && <p className="mt-0.5 text-[11px] text-neutral-500">{data.word.subtitle}</p>}
        <div className="mt-2 h-[2px] w-full" style={{ background: `#${officeColors(palette).accent}` }} />
        <div className="mt-3 space-y-1.5 text-[10.5px] leading-snug">{data.word.blocks.slice(0, 9).map((b, i) =>
          b.t === "h1" || b.t === "h2" ? <p key={i} className={cn("font-semibold", b.t === "h1" ? "pt-1 text-[12px]" : "text-[11px]")} style={b.t === "h1" ? { color: `#${officeColors(palette).accent}` } : undefined}>{b.text}</p>
            : b.t === "ul" || b.t === "ol" ? <ul key={i} className="list-disc pl-4">{b.items.slice(0, 4).map((it, j) => <li key={j} className="line-clamp-1">{it}</li>)}</ul>
            : b.t === "table" ? <p key={i} className="text-neutral-500">[{tx(lang, "Tableau", "Table")} · {b.rows.length} {tx(lang, "lignes", "rows")}]</p>
            : <p key={i} className="line-clamp-2 text-neutral-700">{"text" in b ? b.text : ""}</p>)}</div>
      </div>
    </div>}

    {data.kind === "xlsx" && data.excel && <div className="bg-secondary/50 px-4 py-4">
      <div className="overflow-x-auto rounded-md bg-white shadow-md">
        <table className="w-full min-w-[360px] border-collapse text-[11px] text-[#1c1917]">
          <thead><tr>{data.excel.sheets[0]!.columns.slice(0, 6).map((c, i) => <th key={i} className="truncate border border-neutral-200 px-2 py-1.5 text-left font-semibold text-white" style={{ background: `#${officeColors(palette).headFill}`, color: `#${officeColors(palette).headText}` }}>{c.header}</th>)}</tr></thead>
          <tbody>{data.excel.sheets[0]!.rows.slice(0, 5).map((r, i) => <tr key={i} className={i % 2 ? "bg-neutral-50" : ""}>{data.excel!.sheets[0]!.columns.slice(0, 6).map((c, j) => <td key={j} className={cn("max-w-[140px] truncate border border-neutral-200 px-2 py-1", typeof r[j] === "number" && "text-right tabular-nums", typeof r[j] === "string" && String(r[j]).startsWith("=") && "text-right text-neutral-400")}>{cellText(r[j], c.type, lang)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {data.excel.sheets.length > 1 && <p className="mt-2 truncate text-[11px] text-muted-foreground">{tx(lang, "Feuilles", "Sheets")} : {data.excel.sheets.map((s) => s.name).join(" · ")}</p>}
    </div>}

    <div className="space-y-3 px-4 py-3">
      {data.note && <p className="text-[12.5px] leading-relaxed text-foreground/80">{data.note}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={() => void download()} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-[12.5px] font-semibold text-background disabled:opacity-60">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}{tx(lang, "Télécharger", "Download")} (.{label.ext})
        </button>
        {(deck || (data.deck && !motifFailed)) && <button type="button" onClick={() => void editInCreativity()} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-[12.5px] font-semibold hover:bg-secondary">
          <Pencil className="size-3.5" />{tx(lang, "Modifier dans Créativité", "Edit in Creativity")}
        </button>}
        <span className="ml-auto text-[11px] text-muted-foreground">{data.credits} {tx(lang, "crédits", "credits")}</span>
      </div>
      <p className="text-[10.5px] text-muted-foreground">{tx(lang, "Fichier modifiable, créé dans votre navigateur à chaque téléchargement.", "Editable file, built in your browser at each download.")}</p>
    </div>
  </div>;
}
