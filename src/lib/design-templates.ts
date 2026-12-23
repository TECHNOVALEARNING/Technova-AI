// Templates added from the admin console (table design_templates, migration 0064). The pictures and layers live in
// the public « design-templates » bucket under <slug>/, the original file in the private « design-template-sources »
// bucket (<slug>/original.<ext>). Loaded once per tab and registered in pptx-templates.ts, so the Créativité gallery,
// the viewer, « Modifier ce modèle » and the « Motif » library use them like the imported PowerPoint decks.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { registerTemplates, uploadedTemplates, type PptxTemplate } from "@/lib/pptx-templates";
import type { DesignFormatId } from "@/lib/design-formats";
import type { ImportedFile } from "@/lib/template-import";

export const PUBLIC_BUCKET = "design-templates";
export const SOURCE_BUCKET = "design-template-sources";

export type TemplateRow = {
  id: string; slug: string; format: DesignFormatId; title_fr: string; title_en: string; desc_fr: string; desc_en: string; category: string;
  pages: number; w: number; h: number; fonts: string[]; layers: boolean; source_ext: string | null; source_bytes: number | null; credit: string;
  published: boolean; created_at: string;
};
// The generated database types predate this table: one narrow, typed door to it.
type Q = { select: (c: string) => Q; order: (c: string, o: { ascending: boolean }) => Promise<{ data: TemplateRow[] | null; error: { message: string } | null }>;
  insert: (r: Partial<TemplateRow>) => Promise<{ error: { message: string } | null }>; update: (r: Partial<TemplateRow>) => Q; delete: () => Q;
  eq: (c: string, v: string) => Promise<{ error: { message: string } | null }> };
const table = () => (supabase as unknown as { from: (t: string) => Q }).from("design_templates");

export const publicBase = (slug: string) => {
  const url = supabase.storage.from(PUBLIC_BUCKET).getPublicUrl(`${slug}/x`).data.publicUrl;
  return url.slice(0, -1);
};
export const toTemplate = (r: TemplateRow): PptxTemplate => ({
  slug: r.slug, fr: r.title_fr, en: r.title_en || r.title_fr, descFr: r.desc_fr, descEn: r.desc_en || r.desc_fr, category: r.category,
  slides: r.pages, w: r.w, h: r.h, bytes: r.source_bytes ?? 0, fonts: r.fonts, credit: r.credit, layers: r.layers, format: r.format, uploaded: true, sourceExt: r.source_ext,
});

let loading: Promise<PptxTemplate[]> | null = null;
const listeners = new Set<(l: PptxTemplate[]) => void>();
/** Published templates (every template for an admin, RLS decides), registered for the gallery. */
export function loadUploadedTemplates(force = false): Promise<PptxTemplate[]> {
  if (!loading || force) {
    loading = table().select("*").order("created_at", { ascending: false }).then(({ data, error }) => {
      if (error) throw new Error(error.message);
      const list = (data ?? []).filter((r) => r.published).map(toTemplate);
      registerTemplates(list, publicBase);
      for (const f of listeners) f(list);
      return list;
    }).catch(() => { loading = null; return uploadedTemplates(); }); // keep what was loaded; retry next time
  }
  return loading;
}
export function useUploadedTemplates() {
  const [list, setList] = useState<PptxTemplate[]>(() => uploadedTemplates());
  useEffect(() => { listeners.add(setList); void loadUploadedTemplates().then(setList); return () => { listeners.delete(setList); }; }, []);
  return list;
}

/** Admin: every row, published or not. */
export async function adminListTemplates(): Promise<TemplateRow[]> {
  const { data, error } = await table().select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** Admin: uploads the pictures and layers, the original file, then the row. */
export async function adminAddTemplate(row: Omit<TemplateRow, "id" | "created_at">, files: ImportedFile[], source: File | null, progress: (done: number, total: number) => void) {
  const total = files.length + (source ? 1 : 0);
  let done = 0;
  const queue = [...files];
  const worker = async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      const { error } = await supabase.storage.from(PUBLIC_BUCKET).upload(`${row.slug}/${f.name}`, f.blob, { contentType: f.blob.type || "application/octet-stream", upsert: true, cacheControl: "31536000" });
      if (error) throw new Error(error.message);
      progress(++done, total);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (source && row.source_ext) {
    const { error } = await supabase.storage.from(SOURCE_BUCKET).upload(`${row.slug}/original.${row.source_ext}`, source, { contentType: source.type || "application/octet-stream", upsert: true });
    if (error) throw new Error(error.message);
    progress(++done, total);
  }
  const { error } = await table().insert(row);
  if (error) throw new Error(error.message);
  void loadUploadedTemplates(true);
}

export async function adminSetPublished(id: string, published: boolean) {
  const { error } = await table().update({ published }).eq("id", id);
  if (error) throw new Error(error.message);
  void loadUploadedTemplates(true);
}

/** Admin: removes the row and every file of the template. */
export async function adminDeleteTemplate(row: TemplateRow) {
  for (const bucket of [PUBLIC_BUCKET, SOURCE_BUCKET]) {
    const { data } = await supabase.storage.from(bucket).list(row.slug, { limit: 1000 });
    const paths = (data ?? []).map((o) => `${row.slug}/${o.name}`);
    if (paths.length) await supabase.storage.from(bucket).remove(paths);
  }
  const { error } = await table().delete().eq("id", row.id);
  if (error) throw new Error(error.message);
  void loadUploadedTemplates(true);
}
