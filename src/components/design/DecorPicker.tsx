import { useEffect, useMemo, useState } from "react";
import { Ban, Box, Palette, Shapes } from "lucide-react";
import { cn } from "@/lib/utils";
import { PATTERNS, patternColors, patternSvg, svgUrl, type Colors, type Decor, type PatternId } from "./decor";
import { FINISHES, SHAPES_3D, render3D, type Finish } from "./three-d";

// The Style step's decor (and the editor's « Motif » tab, through the same pieces): background motifs drawn in the
// palette colours, their intensity, and 3D objects with their finish. Everything stays editable afterwards.

type Lang = "fr" | "en";
const tx = (lang: Lang, fr: string, en: string) => (lang === "fr" ? fr : en);
export const LEVELS = [{ v: 0.7, fr: "Discret", en: "Subtle" }, { v: 1.15, fr: "Normal", en: "Normal" }, { v: 1.7, fr: "Marqué", en: "Bold" }];

/** A 3D object thumbnail, rendered in the browser. */
export function Obj3DThumb({ shape, color, finish, className }: { shape: string; color: string; finish: Finish; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let live = true; void render3D(shape, color, finish, 96).then((u) => { if (live) setSrc(u); }); return () => { live = false; }; }, [shape, color, finish]);
  return src ? <img src={src} alt="" className={cn("size-full object-contain", className)} /> : <span className={cn("block size-full animate-pulse rounded-full bg-secondary", className)} />;
}

export function PatternGrid({ lang, colors, w, h, value, onPick, none = true }: { lang: Lang; colors: Colors; w: number; h: number; value: PatternId | null; onPick: (id: PatternId | null) => void; none?: boolean }) {
  // Thumbnails drawn a little stronger than the page so the motif reads at that size.
  const thumbs = useMemo(() => PATTERNS.map((p) => ({ ...p, src: svgUrl(patternSvg(p.id, w, h, colors, 1.7)) })), [colors, w, h]);
  const tile = "relative overflow-hidden rounded-lg border transition";
  return <div className="grid grid-cols-3 gap-1.5">
    {none && <button type="button" aria-pressed={!value} onClick={() => onPick(null)} className={cn(tile, "grid place-items-center text-[10.5px] text-muted-foreground", !value ? "border-foreground ring-1 ring-foreground" : "border-border hover:border-foreground/40")} style={{ aspectRatio: `${w} / ${h}` }}>
      <span className="flex flex-col items-center gap-0.5"><Ban className="size-3.5" />{tx(lang, "Aucun", "None")}</span></button>}
    {thumbs.map((p) => <button key={p.id} type="button" title={p[lang]} aria-label={p[lang]} aria-pressed={value === p.id} onClick={() => onPick(p.id)}
      className={cn(tile, value === p.id ? "border-foreground ring-1 ring-foreground" : "border-border hover:border-foreground/40")} style={{ aspectRatio: `${w} / ${h}`, background: colors.bg }}>
      <img src={p.src} alt="" loading="lazy" className="absolute inset-0 size-full" />
      <span className="absolute inset-x-0 bottom-0 truncate bg-background/80 px-1 text-[9.5px] font-medium leading-4">{p[lang]}</span>
    </button>)}
  </div>;
}

export function ObjectGrid({ lang, color, finish, value, onPick, none = true }: { lang: Lang; color: string; finish: Finish; value: string | null; onPick: (id: string | null) => void; none?: boolean }) {
  const tile = "grid aspect-square place-items-center rounded-lg border p-1 transition";
  return <div className="grid grid-cols-4 gap-1.5">
    {none && <button type="button" aria-pressed={!value} onClick={() => onPick(null)} className={cn(tile, "text-[10.5px] text-muted-foreground", !value ? "border-foreground ring-1 ring-foreground" : "border-border hover:border-foreground/40")}>
      <span className="flex flex-col items-center gap-0.5"><Ban className="size-3.5" />{tx(lang, "Aucun", "None")}</span></button>}
    {SHAPES_3D.map((s) => <button key={s.id} type="button" title={s[lang]} aria-label={s[lang]} aria-pressed={value === s.id} onClick={() => onPick(s.id)}
      className={cn(tile, value === s.id ? "border-foreground ring-1 ring-foreground" : "border-border hover:border-foreground/40")}><Obj3DThumb shape={s.id} color={color} finish={finish} /></button>)}
  </div>;
}

export function Segmented<T extends string | number>({ items, value, onChange, label }: { items: { v: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return <div role="radiogroup" aria-label={label} className="grid rounded-full bg-secondary p-0.5" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
    {items.map((it) => <button key={String(it.v)} type="button" role="radio" aria-checked={value === it.v} onClick={() => onChange(it.v)}
      className={cn("h-7 rounded-full text-[11.5px] font-medium transition", value === it.v ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground")}>{it.label}</button>)}
  </div>;
}

/** « Couleurs du motif »: the motif's main colour (shapes, fills) and its line colour, or back to the palette. */
export function PatternColorRow({ lang, main, second, fallback, onChange, onDone }: { lang: Lang; main?: string | undefined; second?: string | undefined; fallback: { accent: string; ink: string };
  /** drag: the colour picker is still moving (one undo step when it closes, onDone). */ onChange: (v: { main?: string; second?: string }, drag?: boolean) => void; onDone?: () => void }) {
  const custom = Boolean(main || second);
  const swatch = "h-8 w-10 shrink-0 cursor-pointer rounded-md border border-border bg-transparent";
  return <div className="space-y-1.5">
    <p className="flex items-center gap-1.5 text-[11.5px] font-medium"><Palette className="size-3.5" />{tx(lang, "Couleurs des formes et des traits", "Shape and line colours")}</p>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <label className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground"><input type="color" className={swatch} value={main ?? fallback.accent} aria-label={tx(lang, "Couleur principale du motif", "Motif main colour")}
        onChange={(e) => onChange({ main: e.target.value, ...(second ? { second } : {}) }, true)} onBlur={onDone} />{tx(lang, "Principale", "Main")}</label>
      <label className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground"><input type="color" className={swatch} value={second ?? fallback.ink} aria-label={tx(lang, "Couleur des traits du motif", "Motif line colour")}
        onChange={(e) => onChange({ ...(main ? { main } : {}), second: e.target.value }, true)} onBlur={onDone} />{tx(lang, "Traits", "Lines")}</label>
      {custom && <button type="button" onClick={() => onChange({})} className="text-[11.5px] font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground">{tx(lang, "Couleurs de la palette", "Palette colours")}</button>}
    </div>
  </div>;
}

export function DecorPicker({ lang, decor, onChange, colors, w, h }: { lang: Lang; decor: Decor; onChange: (d: Decor) => void; colors: Colors; w: number; h: number }) {
  return <div className="space-y-3 border-t border-border pt-4">
    <div>
      <p className="flex items-center gap-2 text-[13px] font-semibold"><Shapes className="size-4" />{tx(lang, "Motif de fond", "Background motif")}</p>
      <p className="mt-0.5 text-[11.5px] text-muted-foreground">{tx(lang, "Un décor sous vos textes, aux couleurs de la palette, sur toutes les pages. Vous pourrez le changer page par page dans l'onglet « Motif ».", "A decor under your texts, in the palette colours, on every page. You can change it page by page in the « Motif » tab.")}</p>
    </div>
    <PatternGrid lang={lang} colors={patternColors(colors, decor)} w={w} h={h} value={decor.pattern} onPick={(id) => onChange({ ...decor, pattern: id })} />
    {decor.pattern && <PatternColorRow lang={lang} main={decor.main} second={decor.second} fallback={colors} onChange={(c) => { const { main: _m, second: _s, ...rest } = decor; onChange({ ...rest, ...c }); }} />}
    {decor.pattern && <Segmented label={tx(lang, "Intensité du motif", "Motif intensity")} value={decor.level} onChange={(v) => onChange({ ...decor, level: v })} items={LEVELS.map((l) => ({ v: l.v, label: l[lang] }))} />}
    <div className="pt-1">
      <p className="flex items-center gap-2 text-[13px] font-semibold"><Box className="size-4" />{tx(lang, "Objets 3D", "3D objects")}</p>
      <p className="mt-0.5 text-[11.5px] text-muted-foreground">{tx(lang, "Des formes en relief dans la couleur d'accent : une grande et une petite sur la couverture, une petite sur les autres pages. Déplaçables et redimensionnables ensuite.", "Shapes in relief in the accent colour: a large and a small one on the cover, a small one on the other pages. You can move and resize them afterwards.")}</p>
    </div>
    <ObjectGrid lang={lang} color={colors.accent} finish={decor.finish} value={decor.obj} onPick={(id) => onChange({ ...decor, obj: id })} />
    {decor.obj && <Segmented label={tx(lang, "Matière", "Finish")} value={decor.finish} onChange={(v) => onChange({ ...decor, finish: v })} items={FINISHES.map((f) => ({ v: f.id, label: f[lang] }))} />}
  </div>;
}
