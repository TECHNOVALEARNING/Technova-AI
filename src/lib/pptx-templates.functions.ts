import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Download of an original PowerPoint template: the plan is checked here (never in the browser), then a signed link
// to the private « pptx-templates » bucket is returned, valid 2 minutes and named after the template.
export const pptxTemplateLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { slug: string }) => z.object({ slug: z.string().regex(/^[a-z0-9-]{2,80}$/) }).parse(input))
  .handler(async ({ data, context }) => {
    const { pptxTemplate } = await import("@/lib/pptx-templates");
    const t = pptxTemplate(data.slug);
    if (!t) throw new Error("TEMPLATE_NOT_FOUND");
    await (await import("@/lib/plan.server")).requirePlan(context.userId, "pptx_templates");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const name = `${t.fr.replace(/[\\/:*?"<>|]+/g, " ").trim() || t.slug}.pptx`;
    const { data: link, error } = await supabaseAdmin.storage.from("pptx-templates").createSignedUrl(`${t.slug}.pptx`, 120, { download: name });
    if (error || !link) throw new Error("TEMPLATE_FILE_MISSING");
    return { url: link.signedUrl };
  });

// Original file of a template added from the admin console (design_templates, migration 0064): same plan rule,
// signed link to the private « design-template-sources » bucket, valid 2 minutes.
export const designTemplateLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { slug: string }) => z.object({ slug: z.string().regex(/^u-[a-z0-9-]{4,80}$/) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await (supabaseAdmin as unknown as { from: (t: string) => { select: (c: string) => { eq: (c: string, v: string) => { maybeSingle: () => Promise<{ data: { title_fr: string; source_ext: string | null; published: boolean } | null }> } } } })
      .from("design_templates").select("title_fr, source_ext, published").eq("slug", data.slug).maybeSingle();
    if (!row || !row.published) throw new Error("TEMPLATE_NOT_FOUND");
    if (!row.source_ext) throw new Error("TEMPLATE_FILE_MISSING");
    await (await import("@/lib/plan.server")).requirePlan(context.userId, "pptx_templates");
    const name = `${row.title_fr.replace(/[\\/:*?"<>|]+/g, " ").trim() || data.slug}.${row.source_ext}`;
    const { data: link, error } = await supabaseAdmin.storage.from("design-template-sources").createSignedUrl(`${data.slug}/original.${row.source_ext}`, 120, { download: name });
    if (error || !link) throw new Error("TEMPLATE_FILE_MISSING");
    return { url: link.signedUrl };
  });
