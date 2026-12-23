import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Eye, EyeOff, FileUp, Info, LayoutTemplate, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/components/ConfirmHost";
import { DESIGN_FORMATS, type DesignFormatId } from "@/lib/design-formats";
import { adminAddTemplate, adminDeleteTemplate, adminListTemplates, adminSetPublished, publicBase, type TemplateRow } from "@/lib/design-templates";
import { importImages, importPdf, templateSlug } from "@/lib/template-import";
import { cn } from "@/lib/utils";

// Admin console → Templates: add templates from the browser, no terminal. Pick the category (CV, flyer,
// presentation, invitation…), drop one or several PDFs (each becomes a template named after its file) or pictures
// (one template, a page per picture), and optionally the original files (.pptx, .docx… matched by file name) that
// people download. The browser draws the previews and the editable layers (template-import.ts), files them under the
// category in Supabase Storage, and the template appears in Créativité for everyone.

const field = "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const card = "rounded-2xl border border-border bg-card/90 p-4";
const GROUPS: Record<string, [string, string]> = { slides: ["Présentations", "Presentations"], print: ["Documents et impression", "Documents and print"], social: ["Réseaux sociaux", "Social media"], brand: ["Marque", "Brand"], web: ["Web", "Web"] };
const PICTURE = /\.(png|jpe?g|webp)$/i;
const OFFICE = /\.(pptx?|docx?|xlsx?|key|odp|odt)$/i;
const stem = (name: string) => name.replace(/\.[^.]+$/, "").trim().toLowerCase();
const nice = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
const ext = (name: string) => (/\.([a-z0-9]{2,5})$/i.exec(name)?.[1] ?? "").toLowerCase();

export function AdminTemplates({ fr }: { fr: boolean }) {
  const t = (a: string, b: string) => (fr ? a : b);
  const [rows, setRows] = useState<TemplateRow[] | null>(null);
  const [error, setError] = useState("");
  const [format, setFormat] = useState<DesignFormatId>("cv");
  const [title, setTitle] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [category, setCategory] = useState("");
  const [desc, setDesc] = useState("");
  const [credit, setCredit] = useState("");
  const [publish, setPublish] = useState(true);
  const [files, setFiles] = useState<File[]>([]);
  const [originals, setOriginals] = useState<File[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const filesInput = useRef<HTMLInputElement>(null);
  const origInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => { adminListTemplates().then(setRows).catch((e) => setError(e instanceof Error ? e.message : "Erreur")); }, []);
  useEffect(refresh, [refresh]);

  const pdfs = files.filter((f) => /\.pdf$/i.test(f.name));
  const pictures = files.filter((f) => PICTURE.test(f.name));
  const office = files.filter((f) => OFFICE.test(f.name));
  const several = pdfs.length > 1;
  const ready = (pdfs.length > 0 || pictures.length > 0) && (several || title.trim().length > 0) && !busy;

  async function run() {
    if (!ready) return;
    // One job per PDF (several PDFs = several templates), or one job for all the pictures.
    const jobs: { name: string; title: string; make: (p: (s: string, d: number, n: number) => void) => ReturnType<typeof importPdf>; source: File | null }[] = pdfs.length
      ? pdfs.map((pdf) => ({ name: pdf.name, title: several ? nice(pdf.name) : title.trim(), make: (p) => importPdf(pdf, format, p), source: originals.find((o) => stem(o.name) === stem(pdf.name)) ?? (several ? null : originals[0] ?? pdf) }))
      : [{ name: pictures[0]!.name, title: title.trim(), make: (p) => importImages(pictures, format, p), source: originals[0] ?? null }];
    let ok = 0;
    for (const [i, job] of jobs.entries()) {
      const label = jobs.length > 1 ? `${i + 1}/${jobs.length} · ${job.title}` : job.title;
      try {
        setBusy(t(`${label} : préparation…`, `${label}: preparing…`));
        const res = await job.make((_s, d, n) => setBusy(t(`${label} : page ${Math.min(n, d + 1)} sur ${n}…`, `${label}: page ${Math.min(n, d + 1)} of ${n}…`)));
        const slug = templateSlug(job.title);
        const sx = job.source ? ext(job.source.name) : "";
        await adminAddTemplate({
          slug, format, title_fr: job.title.slice(0, 120), title_en: (several ? job.title : titleEn.trim() || job.title).slice(0, 120), desc_fr: desc.trim().slice(0, 400), desc_en: "",
          category: category.trim().slice(0, 40), pages: res.pages, w: res.w, h: res.h, fonts: res.fonts, layers: true,
          source_ext: job.source && /^[a-z0-9]{2,5}$/.test(sx) ? sx : null, source_bytes: job.source?.size ?? null, credit: credit.trim().slice(0, 160), published: publish,
        }, res.files, job.source && /^[a-z0-9]{2,5}$/.test(sx) ? job.source : null, (d, n) => setBusy(t(`${label} : envoi ${d}/${n}…`, `${label}: uploading ${d}/${n}…`)));
        ok++;
      } catch (e) {
        const m = e instanceof Error ? e.message : "";
        toast.error(t(`« ${job.title} » n'a pas pu être ajouté`, `« ${job.title} » could not be added`) + (m ? ` : ${m === "TOO_MANY_PAGES" ? t("120 pages au maximum", "120 pages at most") : m}` : ""));
      }
    }
    setBusy(null);
    if (ok) {
      toast.success(t(`${ok} modèle(s) ajouté(s) dans « ${DESIGN_FORMATS.find((f) => f.id === format)?.fr} ».`, `${ok} template(s) added to « ${DESIGN_FORMATS.find((f) => f.id === format)?.en} ».`));
      setFiles([]); setOriginals([]); setTitle(""); setTitleEn(""); setDesc("");
      refresh();
    }
  }

  async function remove(r: TemplateRow) {
    const yes = await confirmDialog({ title: t("Supprimer ce modèle ?", "Delete this template?"), description: t(`« ${r.title_fr} » et tous ses fichiers seront supprimés définitivement. Les designs déjà enregistrés par les utilisateurs perdront son motif.`, `« ${r.title_fr} » and all its files will be deleted for good. Designs users already saved will lose its motif.`), confirmLabel: t("Supprimer", "Delete"), cancelLabel: t("Annuler", "Cancel"), tone: "danger" });
    if (!yes) return;
    try { await adminDeleteTemplate(r); toast.success(t("Modèle supprimé.", "Template deleted.")); refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  }
  async function toggle(r: TemplateRow) {
    try { await adminSetPublished(r.id, !r.published); refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  }

  const byFormat = useMemo(() => {
    const m = new Map<string, TemplateRow[]>();
    for (const r of rows ?? []) { if (!m.has(r.format)) m.set(r.format, []); m.get(r.format)!.push(r); }
    return DESIGN_FORMATS.filter((f) => m.has(f.id)).map((f) => ({ f, list: m.get(f.id)! }));
  }, [rows]);

  return <div className="space-y-5">
    <div className={card}>
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><LayoutTemplate className="size-5" />{t("Ajouter des modèles", "Add templates")}</h2>
      <p className="mt-1 text-[12.5px] text-muted-foreground">{t("Choisissez la catégorie, déposez le PDF du modèle (ou ses images) et, si vous l'avez, le fichier original que les utilisateurs pourront télécharger. Tout est préparé dans votre navigateur puis rangé dans la bonne catégorie de Créativité : aperçus, motif de fond et textes modifiables.", "Pick the category, drop the template's PDF (or its pictures) and, if you have it, the original file users can download. Everything is prepared in your browser, then filed in the right Créativité category: previews, background motif and editable texts.")}</p>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="space-y-1 text-[12.5px] font-medium">{t("Catégorie", "Category")}
          <select className={field} value={format} onChange={(e) => setFormat(e.target.value as DesignFormatId)}>
            {Object.entries(GROUPS).map(([g, [gf, ge]]) => <optgroup key={g} label={fr ? gf : ge}>{DESIGN_FORMATS.filter((f) => f.group === g).map((f) => <option key={f.id} value={f.id}>{(fr ? f.fr : f.en)} · {f.size}</option>)}</optgroup>)}
          </select></label>
        <label className="space-y-1 text-[12.5px] font-medium">{t("Style ou thème (facultatif)", "Style or theme (optional)")}
          <input className={field} value={category} maxLength={40} onChange={(e) => setCategory(e.target.value)} placeholder={t("Ex. : Moderne, Pitch, Mariage…", "E.g. Modern, Pitch, Wedding…")} /></label>
        <label className="space-y-1 text-[12.5px] font-medium">{t("Titre (français)", "Title (French)")}{several && <span className="ml-1 font-normal text-muted-foreground">{t("— plusieurs PDF : chacun prend le nom de son fichier", "— several PDFs: each takes its file name")}</span>}
          <input className={field} value={title} maxLength={120} disabled={several} onChange={(e) => setTitle(e.target.value)} placeholder={t("Ex. : CV moderne bleu", "E.g. Modern blue résumé")} /></label>
        <label className="space-y-1 text-[12.5px] font-medium">{t("Titre (anglais, facultatif)", "Title (English, optional)")}
          <input className={field} value={titleEn} maxLength={120} disabled={several} onChange={(e) => setTitleEn(e.target.value)} /></label>
        <label className="space-y-1 text-[12.5px] font-medium md:col-span-2">{t("Description (facultatif)", "Description (optional)")}
          <input className={field} value={desc} maxLength={400} onChange={(e) => setDesc(e.target.value)} /></label>
        <label className="space-y-1 text-[12.5px] font-medium md:col-span-2">{t("Source et licence", "Source and licence")}
          <input className={field} value={credit} maxLength={160} onChange={(e) => setCredit(e.target.value)} placeholder={t("Ex. : Création TechNova · ou nom de l'auteur et licence qui autorise la diffusion", "E.g. TechNova original · or the author's name and a licence that allows sharing")} /></label>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <button type="button" onClick={() => filesInput.current?.click()} className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-border p-4 text-center hover:border-foreground/40"
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setFiles([...e.dataTransfer.files]); }}>
          <Upload className="size-5" /><span className="text-[13px] font-semibold">{t("Fichier(s) du modèle : PDF ou images", "Template file(s): PDF or pictures")}</span>
          <span className="text-[11.5px] text-muted-foreground">{files.length ? files.map((f) => f.name).join(", ") : t("Cliquez ou glissez ici · plusieurs PDF = plusieurs modèles", "Click or drop here · several PDFs = several templates")}</span>
        </button>
        <button type="button" onClick={() => origInput.current?.click()} className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-border p-4 text-center hover:border-foreground/40"
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setOriginals([...e.dataTransfer.files]); }}>
          <FileUp className="size-5" /><span className="text-[13px] font-semibold">{t("Fichier(s) original(aux) — facultatif", "Original file(s) — optional")}</span>
          <span className="text-[11.5px] text-muted-foreground">{originals.length ? originals.map((f) => f.name).join(", ") : t(".pptx, .docx… téléchargés par les utilisateurs (même nom que le PDF)", ".pptx, .docx… downloaded by users (same name as the PDF)")}</span>
        </button>
      </div>
      <input ref={filesInput} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.pptx,.docx" className="sr-only" onChange={(e) => { setFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <input ref={origInput} type="file" multiple className="sr-only" onChange={(e) => { setOriginals([...(e.target.files ?? [])]); e.target.value = ""; }} />

      {office.length > 0 && !pdfs.length && <p className="mt-3 flex gap-2 rounded-xl bg-amber-500/10 p-3 text-[12.5px] text-amber-800 dark:text-amber-200"><Info className="mt-0.5 size-4 shrink-0" />
        <span>{t("Un fichier PowerPoint ou Word ne peut pas être dessiné dans le navigateur. Enregistrez-le d'abord en PDF (PowerPoint ou Word : Fichier → Exporter → PDF ; Canva : Partager → Télécharger → PDF ; Google Slides : Fichier → Télécharger → PDF), déposez le PDF ici, et le fichier original dans la case de droite.", "A PowerPoint or Word file cannot be drawn in the browser. Save it as PDF first (PowerPoint or Word: File → Export → PDF; Canva: Share → Download → PDF; Google Slides: File → Download → PDF), drop the PDF here and the original file in the right box.")}</span></p>}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[12.5px]"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} className="accent-foreground" />{t("Publier tout de suite", "Publish right away")}</label>
        <button type="button" disabled={!ready} onClick={() => void run()} className="ml-auto inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-[13px] font-semibold text-background disabled:opacity-50">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}{t("Préparer et ajouter", "Prepare and add")}</button>
      </div>
      {busy && <p className="mt-2 text-[12.5px] text-muted-foreground" aria-live="polite">{busy} {t("Gardez cet onglet ouvert.", "Keep this tab open.")}</p>}
    </div>

    <div className={card}>
      <h2 className="font-display text-lg font-semibold">{t("Modèles ajoutés", "Added templates")}{rows ? ` · ${rows.length}` : ""}</h2>
      {error && <p className="mt-2 text-[12.5px] text-destructive">{/relation|does not exist|schema cache/i.test(error) ? t("La table des modèles n'existe pas encore : exécutez la migration drizzle/migrations/0064_design_templates.sql dans l'éditeur SQL de Supabase.", "The templates table does not exist yet: run drizzle/migrations/0064_design_templates.sql in the Supabase SQL editor.") : error}</p>}
      {rows && !rows.length && !error && <p className="mt-2 text-[12.5px] text-muted-foreground">{t("Aucun modèle ajouté pour l'instant.", "No template added yet.")}</p>}
      {byFormat.map(({ f, list }) => <div key={f.id} className="mt-4">
        <h3 className="text-[13px] font-semibold">{fr ? f.fr : f.en} <span className="font-normal text-muted-foreground">· {list.length}</span></h3>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {list.map((r) => <div key={r.id} className={cn("overflow-hidden rounded-xl border border-border bg-background", !r.published && "opacity-60")}>
            <a href={`${publicBase(r.slug)}slide-01.webp`} target="_blank" rel="noreferrer" className="block bg-secondary/40" style={{ aspectRatio: `${r.w} / ${r.h}` }}>
              <img src={`${publicBase(r.slug)}thumb-01.webp`} alt="" loading="lazy" className="size-full object-cover" /></a>
            <div className="p-2">
              <p className="truncate text-[12px] font-semibold" title={r.title_fr}>{r.title_fr}</p>
              <p className="truncate text-[11px] text-muted-foreground">{r.pages} p.{r.category ? ` · ${r.category}` : ""}{r.source_ext ? ` · .${r.source_ext}` : ""}{r.published ? "" : ` · ${t("masqué", "hidden")}`}</p>
              <div className="mt-1.5 flex gap-1">
                <button type="button" onClick={() => void toggle(r)} title={r.published ? t("Masquer", "Hide") : t("Publier", "Publish")} className="grid size-7 place-items-center rounded-lg border border-border hover:bg-secondary">{r.published ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button>
                <button type="button" onClick={() => void remove(r)} title={t("Supprimer", "Delete")} className="grid size-7 place-items-center rounded-lg border border-border text-red-600 hover:bg-red-500/10"><Trash2 className="size-3.5" /></button>
              </div>
            </div>
          </div>)}
        </div>
      </div>)}
    </div>
  </div>;
}
