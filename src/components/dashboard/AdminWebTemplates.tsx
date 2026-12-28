import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Code2, Eye, EyeOff, Globe, Loader2, Maximize2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/components/ConfirmHost";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { REGISTRY_CATS, REGISTRY_CAT_LABELS, REGISTRY_EXTS, registryDoc, type RegistryCat } from "@/lib/registry-shared";
import { cn } from "@/lib/utils";
import { AdminTemplates } from "./AdminTemplates";

// Admin console → Templates → « Modèles web »: web templates of the Templates page (landing pages, consoles, UI kits,
// components, animations, fonts, prompts, workflows) added from here, no terminal. Drop one or several files
// (.html, .css, .js… — several files = several templates named after their file) or paste the code, choose the
// category, publish. They are registry_items rows owned by the administrator (migration 0065: only admins insert or
// publish), listed below with « Voir », « Publier / Masquer » and « Supprimer » — deleting checks the row really went.

type Item = Tables<"registry_items">;
const field = "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const card = "rounded-2xl border border-border bg-card/90 p-4";
const MAX = 60000;
const extOf = (name: string) => (/\.([a-z0-9]{2,5})$/i.exec(name)?.[1] ?? "").toLowerCase().replace(/^htm$/, "html").replace(/^(jsx|ts)$/, (m) => (m === "jsx" ? "js" : "tsx"));
const nice = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
const isHtml = (i: Pick<Item, "file_ext" | "content">) => i.file_ext === "html" || /^\s*<(!doctype|html)\b/i.test(i.content);

export function AdminWebTemplates({ fr }: { fr: boolean }) {
  const t = (a: string, b: string) => (fr ? a : b);
  const [uid, setUid] = useState("");
  const [rows, setRows] = useState<Item[] | null>(null);
  const [category, setCategory] = useState<RegistryCat>("landing");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [author, setAuthor] = useState("TechNova");
  const [code, setCode] = useState("");
  const [codeExt, setCodeExt] = useState<string>("html");
  const [files, setFiles] = useState<File[]>([]);
  const [publish, setPublish] = useState(true);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const { data: u } = await supabase.auth.getUser();
    const me = u.user?.id ?? ""; setUid(me);
    const { data, error } = await supabase.from("registry_items").select("*").eq("owner_id", me).order("created_at", { ascending: false }).limit(300);
    if (error) toast.error(error.message); setRows(data ?? []);
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const several = files.length > 1;
  const ready = !busy && (files.length > 0 || code.trim().length > 0) && (several || title.trim().length >= 2);

  async function add() {
    if (!ready || !uid) return;
    setBusy(true);
    const jobs = files.length
      ? await Promise.all(files.map(async (f) => ({ title: several ? nice(f.name) : title.trim(), content: await f.text(), ext: extOf(f.name) })))
      : [{ title: title.trim(), content: code, ext: codeExt }];
    let ok = 0;
    for (const j of jobs) {
      if (j.content.length > MAX) { toast.error(t(`« ${j.title} » dépasse 60 000 caractères.`, `« ${j.title} » is over 60,000 characters.`)); continue; }
      const file_ext = (REGISTRY_EXTS as readonly string[]).includes(j.ext) ? j.ext : "txt";
      const { error } = await supabase.from("registry_items").insert({
        owner_id: uid, title: j.title.slice(0, 120) || "Modèle", description: desc.trim().slice(0, 300), category, content: j.content, file_ext,
        source: "TechNova", author: author.trim().slice(0, 120), license: "technova", commercial_use: true, modification: true,
        redistribution: true, attribution_required: false, visibility: publish ? "public" : "private",
      });
      if (error) toast.error(`« ${j.title} » : ${error.message}`); else ok++;
    }
    setBusy(false);
    if (ok) {
      toast.success(t(`${ok} modèle(s) ajouté(s) dans « ${REGISTRY_CAT_LABELS[category][0]} ».`, `${ok} template(s) added to « ${REGISTRY_CAT_LABELS[category][1]} ».`));
      setFiles([]); setCode(""); setTitle(""); setDesc(""); void refresh();
    }
  }

  async function remove(i: Item) {
    if (!(await confirmDialog({ title: t("Supprimer ce modèle ?", "Delete this template?"), description: t(`« ${i.title} » sera supprimé définitivement des Templates.`, `« ${i.title} » will be deleted from Templates for good.`), tone: "danger", confirmLabel: t("Supprimer", "Delete") }))) return;
    const { data, error } = await supabase.from("registry_items").delete().eq("id", i.id).select("id");
    if (error || !data?.length) { toast.error(error?.message ?? t("La base a refusé la suppression.", "The database refused the deletion.")); return; }
    toast.success(t("Modèle supprimé.", "Template deleted.")); void refresh();
  }
  async function toggle(i: Item) {
    const visibility = i.visibility === "public" ? "private" : "public";
    const { error } = await supabase.from("registry_items").update({ visibility, ...(visibility === "public" ? { redistribution: true } : {}) }).eq("id", i.id);
    if (error) toast.error(error.message); else void refresh();
  }

  const grouped = useMemo(() => REGISTRY_CATS.map((k) => ({ k, list: (rows ?? []).filter((r) => r.category === k) })).filter((g) => g.list.length), [rows]);

  return <div className="space-y-5">
    <div className={card}>
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Globe className="size-5" />{t("Ajouter des modèles web", "Add web templates")}</h2>
      <p className="mt-1 text-[12.5px] text-muted-foreground">{t("Landing pages, consoles, kits UI, composants, animations, polices, prompts et workflows de la page Templates. Déposez un ou plusieurs fichiers (.html, .css, .js… — plusieurs fichiers = plusieurs modèles, nommés d'après leur fichier) ou collez le code. Une page HTML doit tenir dans un seul fichier (CSS et JavaScript dedans).", "Landing pages, dashboards, UI kits, components, animations, fonts, prompts and workflows of the Templates page. Drop one or several files (.html, .css, .js… — several files = several templates named after their file) or paste the code. An HTML page must fit in one file (CSS and JavaScript inside).")}</p>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="space-y-1 text-[12.5px] font-medium">{t("Catégorie", "Category")}
          <select className={field} value={category} onChange={(e) => setCategory(e.target.value as RegistryCat)}>{REGISTRY_CATS.map((k) => <option key={k} value={k}>{REGISTRY_CAT_LABELS[k][fr ? 0 : 1]}</option>)}</select></label>
        <label className="space-y-1 text-[12.5px] font-medium">{t("Titre", "Title")}{several && <span className="ml-1 font-normal text-muted-foreground">{t("— plusieurs fichiers : chacun prend son nom", "— several files: each takes its name")}</span>}
          <input className={field} value={title} maxLength={120} disabled={several} onChange={(e) => setTitle(e.target.value)} placeholder={t("Ex. : Landing page agence immobilière", "E.g. Real estate agency landing page")} /></label>
        <label className="space-y-1 text-[12.5px] font-medium">{t("Description (facultatif)", "Description (optional)")}
          <input className={field} value={desc} maxLength={300} onChange={(e) => setDesc(e.target.value)} /></label>
        <label className="space-y-1 text-[12.5px] font-medium">{t("Auteur", "Author")}
          <input className={field} value={author} maxLength={120} onChange={(e) => setAuthor(e.target.value)} /></label>
      </div>

      <button type="button" onClick={() => input.current?.click()} className="mt-4 flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-border p-4 text-center hover:border-foreground/40"
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setFiles([...e.dataTransfer.files]); }}>
        <Upload className="size-5" /><span className="text-[13px] font-semibold">{t("Fichier(s) : .html, .css, .js, .tsx, .json, .md, .txt, .sql", "File(s): .html, .css, .js, .tsx, .json, .md, .txt, .sql")}</span>
        <span className="text-[11.5px] text-muted-foreground">{files.length ? files.map((f) => f.name).join(", ") : t("Cliquez ou glissez ici", "Click or drop here")}</span>
      </button>
      <input ref={input} type="file" multiple accept=".html,.htm,.css,.js,.jsx,.ts,.tsx,.json,.md,.txt,.sql" className="sr-only" onChange={(e) => { setFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
      {files.length > 0 && <button type="button" onClick={() => setFiles([])} className="mt-1 text-[12px] text-muted-foreground underline">{t("Retirer les fichiers", "Remove the files")}</button>}

      {!files.length && <div className="mt-3 space-y-1">
        <div className="flex items-center justify-between gap-2 text-[12.5px] font-medium"><span className="flex items-center gap-1.5"><Code2 className="size-4" />{t("… ou collez le code", "… or paste the code")}</span>
          <select aria-label={t("Format", "Format")} className="h-8 rounded-lg border border-input bg-background px-2 text-[12px]" value={codeExt} onChange={(e) => setCodeExt(e.target.value)}>{REGISTRY_EXTS.map((x) => <option key={x} value={x}>.{x}</option>)}</select></div>
        <textarea className={cn(field, "min-h-40 font-mono text-[12px]")} value={code} maxLength={MAX} onChange={(e) => setCode(e.target.value)} placeholder="<!DOCTYPE html>…" />
      </div>}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[12.5px]"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} className="accent-foreground" />{t("Publier tout de suite (visible par tous)", "Publish right away (visible to everyone)")}</label>
        <button type="button" disabled={!ready} onClick={() => void add()} className="ml-auto inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-[13px] font-semibold text-background disabled:opacity-50">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}{t("Ajouter", "Add")}</button>
      </div>
    </div>

    <div className={card}>
      <h2 className="font-display text-lg font-semibold">{t("Vos modèles web", "Your web templates")}{rows ? ` · ${rows.length}` : ""}</h2>
      <p className="mt-1 text-[12px] text-muted-foreground">{t("Tous les modèles de la page Templates ajoutés avec votre compte (ici ou avec « Ajouter » sur la page Templates). Les modèles officiels livrés avec le code ne se suppriment pas ici.", "Every Templates item added with your account (here or with « Add » on the Templates page). Official items shipped with the code are not deleted here.")}</p>
      {rows && !rows.length && <p className="mt-2 text-[12.5px] text-muted-foreground">{t("Aucun modèle web pour l'instant.", "No web template yet.")}</p>}
      {grouped.map(({ k, list }) => <div key={k} className="mt-4">
        <h3 className="text-[13px] font-semibold">{REGISTRY_CAT_LABELS[k][fr ? 0 : 1]} <span className="font-normal text-muted-foreground">· {list.length}</span></h3>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {list.map((r) => <div key={r.id} className={cn("overflow-hidden rounded-xl border border-border bg-background", r.visibility !== "public" && "opacity-60")}>
            <Thumb item={r} />
            <div className="p-2">
              <p className="truncate text-[12px] font-semibold" title={r.title}>{r.title}</p>
              <p className="truncate text-[11px] text-muted-foreground">.{r.file_ext} · {r.visibility === "public" ? t("publié", "published") : t("masqué", "hidden")}</p>
              <div className="mt-1.5 flex gap-1">
                {isHtml(r) && <a href={`/apercu-modele/${r.id}`} target="_blank" rel="noopener" title={t("Voir en plein écran", "View full screen")} className="grid size-7 place-items-center rounded-lg border border-border hover:bg-secondary"><Maximize2 className="size-3.5" /></a>}
                <button type="button" onClick={() => void toggle(r)} title={r.visibility === "public" ? t("Masquer", "Hide") : t("Publier", "Publish")} className="grid size-7 place-items-center rounded-lg border border-border hover:bg-secondary">{r.visibility === "public" ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button>
                <button type="button" onClick={() => void remove(r)} title={t("Supprimer", "Delete")} className="grid size-7 place-items-center rounded-lg border border-border text-red-600 hover:bg-red-500/10"><Trash2 className="size-3.5" /></button>
              </div>
            </div>
          </div>)}
        </div>
      </div>)}
    </div>
  </div>;
}

/** A small, non-interactive picture of the template: the page itself scaled down, or its first lines. */
function Thumb({ item }: { item: Item }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.2);
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(([e]) => { if (e) setScale(e.contentRect.width / 1280); }); ro.observe(el); return () => ro.disconnect(); }, []);
  const doc = useMemo(() => (isHtml(item) ? registryDoc(item.content) : ""), [item]);
  if (!doc) return <pre className="aspect-[1280/800] overflow-hidden bg-secondary/40 p-2 font-mono text-[9px] leading-snug text-muted-foreground">{item.content.slice(0, 600)}</pre>;
  return <div ref={box} className="relative aspect-[1280/800] overflow-hidden bg-white">
    <iframe title={item.title} srcDoc={doc} sandbox="allow-scripts" loading="lazy" tabIndex={-1} className="pointer-events-none absolute left-0 top-0 origin-top-left border-0" style={{ width: 1280, height: 800, transform: `scale(${scale})` }} />
  </div>;
}

/** Admin console → Templates: two kinds side by side — Créativité templates (PDF / pictures, AdminTemplates) and
 *  web templates of the Templates page (this file). The web part opens first: it is where landing pages go. */
export function AdminTemplatesHub({ fr }: { fr: boolean }) {
  const [kind, setKind] = useState<"web" | "design">("web");
  const tab = (k: "web" | "design", label: string) => <button type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}
    className={cn("h-8 rounded-full px-3.5 text-[12px] font-medium transition", kind === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{label}</button>;
  return <div className="space-y-4">
    <div className="inline-flex rounded-full bg-secondary p-1" role="tablist">
      {tab("web", fr ? "Modèles web · landing pages, consoles, composants…" : "Web templates · landing pages, dashboards, components…")}
      {tab("design", fr ? "Modèles Créativité · CV, flyers, présentations…" : "Créativité templates · CVs, flyers, decks…")}
    </div>
    {kind === "web" ? <AdminWebTemplates fr={fr} /> : <AdminTemplates fr={fr} />}
  </div>;
}
