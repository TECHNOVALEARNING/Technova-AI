import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, Expand, Loader2, Lock, PenLine, Presentation, Type } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PPTX_TEMPLATES, pptxTemplate, slideSrc, thumbSrc, type PptxTemplate } from "@/lib/pptx-templates";
import { designTemplateLink, pptxTemplateLink } from "@/lib/pptx-templates.functions";
import { useUploadedTemplates } from "@/lib/design-templates";
import { DESIGN_FORMATS } from "@/lib/design-formats";
import { featureMinTier, packNames, upgradeFeatureOf, upgradeSentence } from "@/lib/plans";
import { usePlanTier } from "@/lib/plan-client";
import { cn } from "@/lib/utils";
import { PagePager } from "./PagePager";
import { layersToDoc } from "@/lib/pptx-layers";
import { PALETTES } from "./designs";
import type { SavedDesign } from "./DesignStudio";

/** The deck as an editable Créativité design (motif under free texts and pictures), or null when it has no layers yet. */
export async function pptxPreset(slug: string, pick?: Parameters<typeof layersToDoc>[1], title?: string): Promise<SavedDesign | null> {
  const doc = await layersToDoc(slug, pick);
  if (!doc) return null;
  const format = pptxTemplate(slug)?.format ?? (doc.w > doc.h ? "presentation" : "document");
  // The title names the exported files (« title » is the field DesignStudio reads for them).
  return { templateId: `blank:${format}`, values: { title: title ?? pptxTemplate(slug)?.fr ?? "" }, palette: Object.values(PALETTES)[0]!, doc };
}

// Templates → « Présentation et Canva » → Modèles PowerPoint: decks shown exactly as PowerPoint draws them (pictures
// exported by PowerPoint, scripts/import-pptx-templates.ps1), browsed slide by slide, and the original .pptx
// downloaded through a signed link once the plan allows it (checked on the server). « Modifier ce modèle » opens the
// deck in the Créativité editor (free, like every template): texts and pictures become elements, the rest of each
// slide is its motif (src/lib/pptx-layers.ts).

type Lang = "fr" | "en";
const tx = (lang: Lang, fr: string, en: string) => (lang === "fr" ? fr : en);

/** format: "all" or a Créativité format. Imported PowerPoint decks show under « all » and « presentation »; the
 *  templates added from the admin console (design_templates) under their own format. */
export function PptxSection({ lang, query, onEdit, format = "all" }: { lang: Lang; query: string; onEdit: (preset: SavedDesign) => void; format?: string }) {
  const [open, setOpen] = useState<PptxTemplate | null>(null);
  const uploaded = useUploadedTemplates();
  const q = query.trim().toLowerCase();
  const match = (t: PptxTemplate) => !q || `${t.fr} ${t.en} ${t.category} ${t.descFr} ${t.descEn}`.toLowerCase().includes(q);
  const decks = format === "all" || format === "presentation" ? PPTX_TEMPLATES.filter(match) : [];
  const added = uploaded.filter((t) => (format === "all" || t.format === format) && match(t));
  if (!decks.length && !added.length) return null;
  const fmt = DESIGN_FORMATS.find((f) => f.id === format);
  return <div className="space-y-6">
    {added.length > 0 && <section className="space-y-3">
      <div>
        <h3 className="flex items-center gap-2 text-[15px] font-semibold"><Presentation className="size-4 text-[#2563eb]" />{fmt ? tx(lang, `Modèles ${fmt.fr}`, `${fmt.en} templates`) : tx(lang, "Nouveaux modèles", "New templates")}</h3>
        <p className="text-[12.5px] text-muted-foreground">{tx(lang, "Ouvrez un modèle pour le voir page par page, le modifier ici (textes, images, motif) ou télécharger le fichier original.", "Open a template to browse it page by page, edit it here (texts, pictures, motif) or download the original file.")}</p>
      </div>
      <Cards list={added} lang={lang} onOpen={setOpen} />
    </section>}
    {decks.length > 0 && <section className="space-y-3">
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <h3 className="flex items-center gap-2 text-[15px] font-semibold"><Presentation className="size-4 text-[#c43e1c]" />{tx(lang, "Modèles PowerPoint", "PowerPoint templates")}</h3>
        <p className="text-[12.5px] text-muted-foreground">{tx(lang, "Aperçu identique à PowerPoint. Modifiez-les ici (textes, images, couleurs du motif) ou téléchargez le fichier .pptx.", "Preview identical to PowerPoint. Edit them here (texts, pictures, motif colours) or download the .pptx.")}</p>
      </div>
    </div>
    <Cards list={decks} lang={lang} onOpen={setOpen} />
    </section>}
    <PptxViewer template={open} onClose={() => setOpen(null)} lang={lang} onEdit={(p) => { setOpen(null); onEdit(p); }} />
  </div>;
}

const kindOf = (t: PptxTemplate, lang: Lang) => (t.uploaded ? DESIGN_FORMATS.find((f) => f.id === t.format)?.[lang] ?? "" : "PowerPoint");
const extOf = (t: PptxTemplate) => (t.uploaded ? t.sourceExt ?? null : "pptx");

/** Cards keep their page shape, so a business card next to an A4 page was stretched to the page's height (empty space
 *  under it). Templates are grouped by shape — wide, square, tall — each group in its own grid, and every card hugs its
 *  content (items-start): cards of the same size share a row. */
const shapeOf = (t: PptxTemplate) => (t.w / t.h > 1.15 ? 0 : t.w / t.h < 0.87 ? 2 : 1);
function Cards({ list, lang, onOpen }: { list: PptxTemplate[]; lang: Lang; onOpen: (t: PptxTemplate) => void }) {
  const groups = [0, 1, 2].map((k) => list.filter((t) => shapeOf(t) === k)).filter((g) => g.length);
  return <div className="space-y-4">{groups.map((g, gi) => <CardGrid key={gi} list={g} lang={lang} onOpen={onOpen} />)}</div>;
}
function CardGrid({ list, lang, onOpen }: { list: PptxTemplate[]; lang: Lang; onOpen: (t: PptxTemplate) => void }) {
  return <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {list.map((t) => <button key={t.slug} type="button" onClick={() => onOpen(t)} className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-left transition hover:-translate-y-0.5 hover:shadow-lg">
        <div className="relative overflow-hidden bg-secondary/40" style={{ aspectRatio: `${t.w} / ${t.h}` }}>
          <img src={thumbSrc(t.slug, 1)} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover transition duration-300 group-hover:scale-[1.03]" />
          {t.slides > 1 && <span className="absolute bottom-2 right-2 rounded-full bg-black/70 px-2 py-0.5 text-[10.5px] font-semibold text-white">{t.slides} {tx(lang, t.w > t.h ? "diapos" : "pages", t.w > t.h ? "slides" : "pages")}</span>}
        </div>
        <div className="p-3">
          <p className="truncate text-[13px] font-semibold">{t[lang]}</p>
          <p className="truncate text-[11.5px] text-muted-foreground">{kindOf(t, lang)}{t.category ? ` · ${t.category}` : ""}</p>
        </div>
      </button>)}
    </div>;
}

function PptxViewer({ template: t, onClose, lang, onEdit }: { template: PptxTemplate | null; onClose: () => void; lang: Lang; onEdit: (preset: SavedDesign) => void }) {
  const fr = lang === "fr";
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [notice, setNotice] = useState("");
  const tier = usePlanTier();
  const getLink = useServerFn(pptxTemplateLink);
  const getSource = useServerFn(designTemplateLink);
  const ext = t ? extOf(t) : null;
  const stage = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const count = t?.slides ?? 0;
  const locked = tier !== null && tier < featureMinTier.pptx_templates;

  useEffect(() => { setPage(0); setNotice(""); }, [t?.slug]);
  // Keep the current thumbnail in view and load the next slide ahead.
  useEffect(() => {
    if (!t) return;
    strip.current?.querySelector<HTMLElement>(`[data-slide="${page}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    if (page + 1 < count) { const img = new Image(); img.src = slideSrc(t.slug, page + 2); }
  }, [page, t, count]);
  useEffect(() => {
    if (!t) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest("input, textarea")) return;
      if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); setPage((p) => Math.min(count - 1, p + 1)); }
      else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); setPage((p) => Math.max(0, p - 1)); }
      else if (e.key === "Home") setPage(0);
      else if (e.key === "End") setPage(count - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [t, count]);

  async function edit() {
    if (!t || opening) return;
    setOpening(true);
    try {
      const preset = await pptxPreset(t.slug);
      if (!preset) { toast.error(tx(lang, "Ce modèle n'est pas encore modifiable en ligne. Téléchargez-le pour le modifier dans PowerPoint.", "This template cannot be edited online yet. Download it to edit it in PowerPoint.")); return; }
      onEdit(preset);
    } finally { setOpening(false); }
  }

  async function download() {
    if (!t || busy) return;
    setBusy(true); setNotice("");
    try {
      const { url } = t.uploaded ? await getSource({ data: { slug: t.slug } }) : await getLink({ data: { slug: t.slug } });
      const a = document.createElement("a"); a.href = url; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      const f = upgradeFeatureOf(msg);
      if (f) setNotice(upgradeSentence(f, fr));
      else toast.error(msg.includes("TEMPLATE_FILE_MISSING") ? tx(lang, "Le fichier de ce modèle n'est pas encore disponible. Réessayez plus tard.", "This template's file is not available yet. Try again later.") : tx(lang, "Téléchargement impossible. Réessayez.", "Download failed. Try again."));
    } finally { setBusy(false); }
  }

  return <Dialog open={!!t} onOpenChange={(o) => { if (!o) onClose(); }}>
    <DialogContent className="flex h-[100svh] max-h-[100svh] w-screen max-w-[1280px] flex-col gap-0 overflow-hidden rounded-none p-0 sm:h-[94vh] sm:max-h-[94vh] sm:w-[96vw] sm:rounded-2xl">
      {t && <>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-3 pr-14 sm:px-5 sm:pr-16">
          <div className="min-w-0 flex-1 max-sm:basis-full">
            <DialogTitle className="truncate text-[15px] font-semibold">{t[lang]}</DialogTitle>
            <DialogDescription className="truncate text-[12px] text-muted-foreground">{[kindOf(t, lang), t.category, `${t.slides} ${tx(lang, t.w > t.h ? "diapositives" : "pages", t.w > t.h ? "slides" : "pages")}`, t.bytes ? `${(t.bytes / 1024 / 1024).toFixed(1)} ${fr ? "Mo" : "MB"}` : ""].filter(Boolean).join(" · ")}</DialogDescription>
          </div>
          <button type="button" onClick={() => void stage.current?.requestFullscreen?.().catch(() => {})} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-[12.5px] font-medium hover:bg-secondary max-sm:hidden">
            <Expand className="size-4" />{tx(lang, "Plein écran", "Full screen")}
          </button>
          {t.layers && <button type="button" disabled={opening} onClick={() => void edit()} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-[12.5px] font-semibold text-background transition hover:opacity-90 disabled:opacity-60">
            {opening ? <Loader2 className="size-4 animate-spin" /> : <PenLine className="size-4" />}{tx(lang, "Modifier ce modèle", "Edit this template")}
          </button>}
          {ext && <button type="button" disabled={tier === null || busy} onClick={() => locked ? setNotice(upgradeSentence("pptx_templates", fr)) : void download()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#c43e1c] px-4 text-[12.5px] font-semibold text-white transition hover:bg-[#a8341a] disabled:opacity-60">
            {busy ? <Loader2 className="size-4 animate-spin" /> : locked ? <Lock className="size-4" /> : <Download className="size-4" />}{ext === "pptx" ? tx(lang, "Télécharger le PowerPoint", "Download the PowerPoint") : tx(lang, `Télécharger le fichier (.${ext})`, `Download the file (.${ext})`)}
          </button>}
        </div>
        {(notice || (locked && ext)) && <p className="border-b border-border bg-secondary/50 px-5 py-2 text-[12.5px]">
          {notice || tx(lang, `Le fichier .${ext} est inclus à partir du forfait ${packNames[featureMinTier.pptx_templates]} : l'aperçu reste libre.`, `The .${ext} file is included from the ${packNames[featureMinTier.pptx_templates]} plan: the preview stays free.`)}{" "}
          <a href="/dashboard/credits" className="font-semibold underline underline-offset-2">{tx(lang, "Voir les forfaits", "See plans")}</a>
        </p>}

        <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] bg-secondary/30">
          <div ref={stage} className="group/stage relative min-h-0 overflow-hidden [&:fullscreen]:bg-black">
            {/* Absolute box = definite size, so the slide always fits above the pager (and the whole screen in full screen). */}
            <div className="absolute inset-0 flex items-center justify-center px-3 pb-14 pt-3 sm:px-6 sm:pb-16 sm:pt-5 group-[:fullscreen]/stage:p-0">
              <img key={page} src={slideSrc(t.slug, page + 1)} alt={tx(lang, `Diapositive ${page + 1} sur ${count}`, `Slide ${page + 1} of ${count}`)}
                className="max-h-full max-w-full rounded-md object-contain shadow-[0_12px_40px_-12px_rgb(0_0_0/.35)] group-[:fullscreen]/stage:rounded-none group-[:fullscreen]/stage:shadow-none"
                style={{ aspectRatio: `${t.w} / ${t.h}` }} onClick={() => setPage((p) => Math.min(count - 1, p + 1))} />
            </div>
            <PagePager page={page} count={count} onChange={setPage} lang={lang} className="absolute bottom-2.5 left-1/2 -translate-x-1/2 sm:bottom-3 group-[:fullscreen]/stage:opacity-0 group-[:fullscreen]/stage:hover:opacity-100" />
          </div>
          <div ref={strip} className="flex gap-2 overflow-x-auto border-t border-border bg-background/70 px-3 py-2.5 sm:px-5" role="tablist" aria-label={tx(lang, "Diapositives", "Slides")}>
            {Array.from({ length: count }, (_, i) => <button key={i} type="button" role="tab" aria-selected={i === page} data-slide={i} onClick={() => setPage(i)}
              className={cn("relative w-[108px] shrink-0 overflow-hidden rounded-md border-2 transition sm:w-[132px]", i === page ? "border-[#c43e1c]" : "border-transparent opacity-75 hover:opacity-100")}>
              <img src={thumbSrc(t.slug, i + 1)} alt="" loading="lazy" decoding="async" className="block w-full" style={{ aspectRatio: `${t.w} / ${t.h}` }} />
              <span className="absolute bottom-0.5 left-1 rounded bg-black/60 px-1 text-[9.5px] font-semibold text-white">{i + 1}</span>
            </button>)}
          </div>
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border px-5 py-2 text-[11.5px] text-muted-foreground">
          {(fr ? t.descFr : t.descEn) && <span className="min-w-0 flex-1">{fr ? t.descFr : t.descEn}</span>}
          {t.fonts.length > 0 && <span className="inline-flex items-center gap-1"><Type className="size-3.5" />{tx(lang, "Polices", "Fonts")} : {t.fonts.join(", ")}</span>}
          <span>{t.credit}</span>
        </p>
      </>}
    </DialogContent>
  </Dialog>;
}
