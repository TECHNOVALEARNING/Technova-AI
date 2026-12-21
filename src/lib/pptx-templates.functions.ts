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
