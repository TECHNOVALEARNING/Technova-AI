import { useMemo, useRef, useState } from "react";
import { Box, ChevronDown, ImagePlus, Layers, Loader2, RotateCcw, Shapes, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { motifLibrary, motifSrc, motifThumb } from "@/lib/pptx-layers";
import { cn } from "@/lib/utils";
import { filterCss, uid, type DesignDoc, type DesignEl, type ImageEl, type ImgFilter } from "./doc";
import { colorsFor, patternColors, setPattern, type PatternId } from "./decor";
import { FINISHES, render3D, type Finish } from "./three-d";
import { LEVELS, ObjectGrid, PatternColorRow, PatternGrid, Segmented } from "./DecorPicker";

// « Motif » tab of the editor: the background layer of a slide (an imported PowerPoint's patterns, shapes and
// decoration, or any picture) — recolour it (hue, saturation, brightness, black and white, one-colour tint), swap it
// for a motif of any imported deck, import one's own, or remove it, on this page or on every page. The picture file
// never changes: colours are settings (ImgFilter), applied by CSS on screen and baked on export (motif.ts).
// It also offers TechNova's own motifs (decor.ts: dots, waves, topographic, Memphis, kente…) and 3D objects (three-d.ts).

type Lang = "fr" | "en";
const tx = (lang: Lang, fr: string, en: string) => (lang === "fr" ? fr : en);
const NONE: ImgFilter = { hue: 0, sat: 1, bright: 1 };
const isMotif = (e: { type: string; motif?: boolean }): e is ImageEl => e.type === "image" && !!e.motif;

async function readMotif(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const k = Math.min(1, 1920 / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.86);
  } finally { URL.revokeObjectURL(url); }
}

export function MotifPanel({ lang, doc, page, mutate, live, liveEnd, colors, onAdd }: {
  lang: Lang; doc: DesignDoc; page: number;
  /** Palette colours for TechNova motifs and 3D objects. */ colors: { ink: string; accent: string; soft: string };
  /** Adds an element on the current page and selects it. */ onAdd: (e: DesignEl) => void;
  /** One change with undo. */ mutate: (fn: (d: DesignDoc) => void) => void;
  /** Changes while a slider moves (one undo step when it is released). */ live: (fn: (d: DesignDoc) => void) => void; liveEnd: () => void;
}) {
  const [all, setAll] = useState(false);
  const [openDeck, setOpenDeck] = useState<string | null>(null);
  const [finish, setFinish] = useState<Finish>("brillant");
  const [objColor, setObjColor] = useState(colors.accent);
  const [adding, setAdding] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const cur = doc.pages[page];
  const motif = cur?.elements.find(isMotif) ?? null;
  const f = motif?.filter ?? NONE;
  const library = useMemo(() => motifLibrary(doc.w, doc.h), [doc.w, doc.h]);
  const targets = (d: DesignDoc) => (all ? d.pages : [d.pages[page]!]).filter(Boolean);

  /** Colour settings on the motif(s) in scope. */
  const setFilter = (next: Partial<ImgFilter>, slider: boolean) => (slider ? live : mutate)((d) => {
    for (const p of targets(d)) for (const e of p.elements) if (isMotif(e)) e.filter = { ...NONE, ...e.filter, ...next };
  });
  /** Puts a picture as the motif (replacing the current one, or under everything). */
  const setMotif = (src: string, sameShape: boolean) => mutate((d) => {
    for (const p of targets(d)) {
      const m = p.elements.find(isMotif);
      if (m) { m.src = src; m.fit = sameShape ? "fill" : "cover"; m.x = 0; m.y = 0; m.w = d.w; m.h = d.h; delete m.pattern; }
      else p.elements.unshift({ id: uid(), type: "image", x: 0, y: 0, w: d.w, h: d.h, src, radius: 0, motif: true, fit: sameShape ? "fill" : "cover", ...(motif?.filter ? { filter: motif.filter } : {}) });
    }
  });
  /** A TechNova motif, drawn for each page's own background (lines turn light on dark pages). */
  const pickPattern = (id: PatternId, level: number, own: { main?: string; second?: string } = motif?.pattern ?? {}, drag = false) =>
    (drag ? live : mutate)((d) => setPattern(d, targets(d), { id, level, ...(own.main ? { main: own.main } : {}), ...(own.second ? { second: own.second } : {}) }, colors));
  async function add3D(shape: string) {
    setAdding(shape);
    try {
      const src = await render3D(shape, objColor, finish, 560);
      const s = Math.round(Math.min(doc.w, doc.h) * 0.36);
      onAdd({ id: uid(), type: "image", x: Math.round((doc.w - s) / 2), y: Math.round((doc.h - s) / 2), w: s, h: s, src, radius: 0 });
    } finally { setAdding(null); }
  }
  const removeMotif = () => mutate((d) => { for (const p of targets(d)) p.elements = p.elements.filter((e) => !isMotif(e)); });

  const slider = (label: string, value: number, min: number, max: number, step: number, show: string, onSet: (v: number) => void) =>
    <label className="block space-y-1 text-[11.5px] font-medium">
      <span className="flex justify-between"><span>{label}</span><span className="tabular-nums text-muted-foreground">{show}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={!motif} onChange={(e) => onSet(Number(e.target.value))}
        onPointerUp={liveEnd} onKeyUp={liveEnd} onBlur={liveEnd} className="w-full accent-foreground disabled:opacity-40" />
    </label>;

  return <div className="space-y-3">
    <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1 text-[11.5px] font-medium">
      {([[false, tx(lang, "Cette page", "This page")], [true, tx(lang, "Toutes les pages", "All pages")]] as const).map(([v, l]) =>
        <button key={l} type="button" onClick={() => setAll(v)} className={cn("h-7 rounded-lg", all === v ? "bg-background shadow-sm" : "text-muted-foreground")}>{l}</button>)}
    </div>

    <div className="overflow-hidden rounded-xl border border-border" style={{ aspectRatio: `${doc.w} / ${doc.h}`, background: cur?.bg }}>
      {motif ? <div className="relative size-full isolate">
        <img src={motif.src} alt="" className="size-full object-cover" style={{ filter: filterCss(f) }} />
        {f.tint && (f.tintAmt ?? 0) > 0 && <div className="absolute inset-0" style={{ background: f.tint, mixBlendMode: "color", opacity: f.tintAmt }} />}
      </div> : <p className="grid size-full place-items-center px-3 text-center text-[11px] text-muted-foreground">{tx(lang, "Pas de motif sur cette page : choisissez-en un ci-dessous.", "No motif on this page: pick one below.")}</p>}
    </div>

    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{tx(lang, "Couleurs du motif", "Motif colours")}</p>
    {slider(tx(lang, "Teinte", "Hue"), f.hue, -180, 180, 1, `${f.hue}°`, (v) => setFilter({ hue: v }, true))}
    {slider(tx(lang, "Saturation", "Saturation"), f.sat, 0, 2, 0.05, `${Math.round(f.sat * 100)} %`, (v) => setFilter({ sat: v }, true))}
    {slider(tx(lang, "Luminosité", "Brightness"), f.bright, 0.4, 1.6, 0.02, `${Math.round(f.bright * 100)} %`, (v) => setFilter({ bright: v }, true))}
    <div className="flex items-center gap-2">
      <label className="flex items-center gap-1.5 text-[11.5px] font-medium"><input type="checkbox" disabled={!motif} checked={!!f.gray} onChange={(e) => setFilter({ gray: e.target.checked }, false)} className="accent-foreground" />{tx(lang, "Noir et blanc", "Black & white")}</label>
    </div>
    <div className="flex items-center gap-2">
      <input type="color" aria-label={tx(lang, "Couleur unique", "Single colour")} disabled={!motif} value={f.tint ?? "#2563eb"} onChange={(e) => setFilter({ tint: e.target.value, tintAmt: f.tintAmt || 0.8 }, true)} onBlur={liveEnd} className="h-8 w-10 shrink-0 cursor-pointer rounded-md border border-border bg-transparent disabled:opacity-40" />
      <div className="min-w-0 flex-1">{slider(tx(lang, "Couleur unique", "Single colour"), f.tintAmt ?? 0, 0, 1, 0.05, `${Math.round((f.tintAmt ?? 0) * 100)} %`, (v) => setFilter({ tint: f.tint ?? "#2563eb", tintAmt: v }, true))}</div>
    </div>
    <button type="button" disabled={!motif} onClick={() => setFilter({ ...NONE, gray: false, tintAmt: 0 }, false)} className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-border text-[12px] hover:bg-secondary disabled:opacity-40"><RotateCcw className="size-3.5" />{tx(lang, "Couleurs d'origine", "Original colours")}</button>

    <p className="flex items-center gap-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"><Shapes className="size-3.5" />{tx(lang, "Motifs TechNova", "TechNova motifs")}</p>
    <PatternGrid lang={lang} colors={patternColors({ ...colors, bg: cur ? colorsFor(doc, cur, colors).bg : "#ffffff" }, motif?.pattern ?? {})} w={doc.w} h={doc.h} value={motif?.pattern?.id ?? null} onPick={(id) => { if (id) pickPattern(id, motif?.pattern?.level ?? 1.15); }} none={false} />
    {motif?.pattern && <PatternColorRow lang={lang} main={motif.pattern.main} second={motif.pattern.second} fallback={colors} onChange={(c, drag) => pickPattern(motif.pattern!.id, motif.pattern!.level, c, drag)} onDone={liveEnd} />}
    {motif?.pattern && <Segmented label={tx(lang, "Intensité du motif", "Motif intensity")} value={motif.pattern.level} onChange={(v) => pickPattern(motif.pattern!.id, v)} items={LEVELS.map((l) => ({ v: l.v, label: l[lang] }))} />}

    <p className="flex items-center gap-1.5 pt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"><Box className="size-3.5" />{tx(lang, "Objets 3D", "3D objects")}{adding && <Loader2 className="size-3.5 animate-spin" />}</p>
    <div className="flex items-center gap-2">
      <input type="color" aria-label={tx(lang, "Couleur de l'objet", "Object colour")} value={objColor} onChange={(e) => setObjColor(e.target.value)} className="h-7 w-9 shrink-0 cursor-pointer rounded-md border border-border bg-transparent" />
      <div className="min-w-0 flex-1"><Segmented label={tx(lang, "Matière", "Finish")} value={finish} onChange={setFinish} items={FINISHES.map((f) => ({ v: f.id, label: f[lang] }))} /></div>
    </div>
    <ObjectGrid lang={lang} color={objColor} finish={finish} value={null} onPick={(id) => { if (id && !adding) void add3D(id); }} none={false} />
    <p className="text-[10.5px] leading-snug text-muted-foreground">{tx(lang, "Cliquez sur un objet pour l'ajouter à la page : déplacez-le, agrandissez-le, ou passez-le sous le texte avec les calques.", "Click an object to add it to the page: move it, resize it, or put it under the text with the layers.")}</p>

    <p className="pt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{tx(lang, "Motifs des modèles PowerPoint", "PowerPoint template motifs")}</p>
    <button type="button" onClick={() => input.current?.click()} className="flex w-full items-center gap-2 rounded-xl bg-foreground px-3 py-2.5 text-left text-[12.5px] font-semibold text-background"><ImagePlus className="size-4" />{tx(lang, "Importer mon motif", "Import my motif")}</button>
    <input ref={input} type="file" accept="image/*" className="sr-only" onChange={async (e) => {
      const file = e.target.files?.[0]; e.target.value = "";
      if (!file?.type.startsWith("image/")) return;
      try { setMotif(await readMotif(file), false); } catch { toast.error(tx(lang, "Image illisible.", "Unreadable image.")); }
    }} />
    <div className="space-y-1.5">
      {library.map((d) => <div key={d.slug} className="overflow-hidden rounded-xl border border-border">
        <button type="button" onClick={() => setOpenDeck(openDeck === d.slug ? null : d.slug)} className="flex w-full items-center gap-2 p-1.5 text-left hover:bg-secondary">
          <img src={motifThumb(d.slug, 1)} alt="" loading="lazy" className="h-9 w-16 shrink-0 rounded object-cover" />
          <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium">{lang === "fr" ? d.title : d.en}</span>
          <ChevronDown className={cn("size-3.5 shrink-0 transition", openDeck === d.slug && "rotate-180")} />
        </button>
        {openDeck === d.slug && <div className="grid grid-cols-2 gap-1 p-1.5 pt-0">
          {Array.from({ length: d.slides }, (_, i) => <button key={i} type="button" title={tx(lang, `Motif ${i + 1}`, `Motif ${i + 1}`)} onClick={() => setMotif(motifSrc(d.slug, i + 1), d.same)}
            className="overflow-hidden rounded-md border border-border transition hover:ring-2 hover:ring-foreground/40">
            <img src={motifThumb(d.slug, i + 1)} alt="" loading="lazy" className="block w-full" style={{ aspectRatio: `${doc.w} / ${doc.h}`, objectFit: "cover" }} />
          </button>)}
        </div>}
      </div>)}
      {!library.length && <p className="text-[11px] text-muted-foreground">{tx(lang, "Aucun modèle PowerPoint importé pour l'instant.", "No PowerPoint template imported yet.")}</p>}
    </div>

    <div className="space-y-1.5 border-t border-border pt-3">
      <label className="flex items-center justify-between gap-2 text-[11.5px] font-medium"><span className="flex items-center gap-1.5"><Layers className="size-3.5" />{tx(lang, "Couleur de fond", "Background colour")}</span>
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(cur?.bg ?? "") ? cur!.bg : "#ffffff"} onChange={(e) => { const v = e.target.value; live((d) => { for (const p of targets(d)) p.bg = v; }); }} onBlur={liveEnd} className="h-7 w-10 cursor-pointer rounded-md border border-border bg-transparent" /></label>
      <button type="button" disabled={!motif && !all} onClick={removeMotif} className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-border text-[12px] text-red-600 hover:bg-red-500/10 disabled:opacity-40"><Trash2 className="size-3.5" />{tx(lang, "Retirer le motif", "Remove the motif")}</button>
      <p className="text-[10.5px] leading-snug text-muted-foreground">{tx(lang, "Le motif reste sous les textes et les images : il ne se déplace pas à la souris. Vos couleurs sont gardées à l'export PowerPoint, PDF et lien.", "The motif stays under texts and pictures: it does not move with the mouse. Your colours are kept in the PowerPoint, PDF and link exports.")}</p>
    </div>
  </div>;
}
