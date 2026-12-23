import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { DECK_HINTS, DOC_GEN_CREDITS, DOC_GEN_RESERVE, type DocGenData } from "@/lib/doc-gen";
import { docGenPrompt, motifFillPrompt, motifPickPrompt, parseDocReply, parseMotifPick, parseMotifReply, type DeckLayout, type MotifDeck } from "@/lib/doc-gen-prompt";

// Chat → « fais-moi un PowerPoint / un document Word / un tableau Excel… » (detected by docRequestKind in the
// browser). One OpenRouter call (Gemini 3.1 Flash Lite, data_collection "deny") picks the TechNova design that fits
// — for PowerPoint one of the Créativité presentation layouts and a palette, for Word / Excel a palette and a
// structure — and writes the content from the request, the recent conversation and the user's attached files
// (framed as untrusted data). For PowerPoint the model may instead pick one of the imported motif decks
// (src/lib/pptx-slots.json): a short first call picks one (users love their patterned backgrounds) or none, then
// its slides are chosen and every text box rewritten; with none, the TechNova layouts are used. The answer is validated (doc-gen-prompt.ts); the browser builds the editable file.
// Billing: DOC_GEN_RESERVE reserved first (reserveCredits also refuses suspended accounts), then
// max(DOC_GEN_CREDITS, real cost × 1 200) within it, nothing when it fails; usage_logs + chat_engine_costs ("doc_gen").

const MODEL = "google/gemini-3.1-flash-lite";

const body = z.object({
  kind: z.enum(["pptx", "docx", "xlsx"]),
  lang: z.enum(["fr", "en"]).default("fr"),
  request: z.string().trim().min(3).max(4000),
  /** Recent conversation (plain text), so « transforme ta réponse en PowerPoint » works. */
  context: z.string().max(16_000).default(""),
  fileIds: z.array(z.string().uuid()).max(10).default([]),
  /** A PDF sent straight from the composer (data URL). */
  pdf: z.object({ name: z.string().max(200), url: z.string().max(4_200_000) }).optional(),
});

export const Route = createFileRoute("/api/doc-gen")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { userIdFromRequest } = await import("@/lib/auth.server");
        const userId = await userIdFromRequest(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });
        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Invalid request", { status: 400 });
        const d = parsed.data;
        const fr = d.lang === "fr";
        const { orgFeatureResponse } = await import("@/lib/org.server");
        const features: ("sheet" | "design" | "files")[] = [d.kind === "xlsx" ? "sheet" : "design", ...(d.fileIds.length || d.pdf ? ["files" as const] : [])];
        for (const feature of features) {
          const blocked = await orgFeatureResponse(userId, feature); if (blocked) return blocked;
        }
        if (d.pdf && !/^data:application\/pdf;base64,/.test(d.pdf.url)) return new Response("Invalid file", { status: 400 });
        const { hitRateLimit, rateLimitMessage } = await import("@/lib/security.server");
        if (!(await hitRateLimit(userId, "doc_gen"))) return new Response(rateLimitMessage(d.lang, "doc_gen"), { status: 429 });

        const { reserveCredits, settleCredits, releaseCredits } = await import("@/lib/credits.server");
        let held: string | null = null;
        try { held = await reserveCredits(userId, DOC_GEN_RESERVE, "Chat · fichier généré"); }
        catch (e) { return new Response(e instanceof Error ? e.message : "Error", { status: 403 }); }
        if (!held) return new Response(fr ? `Crédits insuffisants : un fichier coûte au moins ${DOC_GEN_CREDITS} crédits, et ${DOC_GEN_RESERVE} crédits doivent être disponibles le temps de sa création (le reste revient aussitôt sur votre solde).` : `Not enough credits: a file costs at least ${DOC_GEN_CREDITS} credits, and ${DOC_GEN_RESERVE} credits must be available while it is made (the rest returns to your balance at once).`, { status: 402 });
        const reservation = held;
        const startedAt = Date.now();
        const { orComplete, providerMessage, OpenRouterError } = await import("@/lib/openrouter.server");
        try {
          // User documents named in the message: owner-checked, read through the file pipeline.
          let documents = "";
          if (d.fileIds.length) {
            const { buildFileContext } = await import("@/lib/files.server");
            documents = await buildFileContext({ ownerId: userId, query: d.request, fileIds: d.fileIds, kbIds: [], context: "chat" });
          }
          const { DESIGN_TEMPLATES, PALETTES } = await import("@/components/design/designs");
          const seen = new Set<string>();
          const layouts: DeckLayout[] = d.kind !== "pptx" ? [] : DESIGN_TEMPLATES
            .filter((t) => t.format === "presentation" && DECK_HINTS[t.layout.id] && !seen.has(t.layout.id) && Boolean(seen.add(t.layout.id)))
            .map((t) => ({ id: t.layout.id, fr: t.layout.fr, pages: t.layout.pages, fields: t.layout.fields.filter((x) => x.kind !== "image").map((x) => ({ key: x.key, label: x.label, max: x.max ?? 120, kind: x.kind ?? "text", sample: x.value })) }));
          const today = new Date().toLocaleDateString(fr ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
          // Imported 16:9 decks split into layers (pptx-templates.json « layers »), offered first for their motifs.
          let motifs: MotifDeck[] = [];
          if (d.kind === "pptx") {
            const [{ PPTX_TEMPLATES }, slots] = await Promise.all([import("@/lib/pptx-templates"), import("@/lib/pptx-slots.json").then((m) => m.default as unknown as { slug: string; slides: MotifDeck["slides"] }[])]);
            motifs = PPTX_TEMPLATES.filter((t) => t.layers && Math.abs(t.w / t.h - 16 / 9) < 0.05).flatMap((t) => {
              const deck = slots.find((x) => x.slug === t.slug);
              return deck && deck.slides.filter((x) => !x.skip && x.texts.length).length >= 4 ? [{ slug: t.slug, title: fr ? t.fr : t.en, slides: deck.slides }] : [];
            });
          }
          let cost = 0, input = 0, output = 0;
          /** One model call (the attached PDF, if any, travels with it); its usage is added to the job. */
          const ask = async (p: { system: string; user: string }, maxTokens = 9000, withPdf = true) => {
            const r = await orComplete({
              model: MODEL, maxTokens, temperature: 0.5, signal: request.signal, timeoutMs: 170_000,
              messages: [
                { role: "system", content: p.system },
                d.pdf && withPdf
                  ? { role: "user", content: [{ type: "file", file: { filename: d.pdf.name.replace(/[^\w.\- ]/g, "") || "document.pdf", file_data: d.pdf.url } }, { type: "text", text: p.user }] }
                  : { role: "user", content: p.user },
              ],
            });
            cost += r.costUsd || 0; input += r.inputTokens; output += r.outputTokens;
            return r.content;
          };
          let data: Omit<DocGenData, "credits">;
          // PowerPoint: a short first call picks a motif deck (or none), then its slides are filled.
          const chosen = motifs.length ? parseMotifPick(await ask(motifPickPrompt({ request: d.request, context: d.context, decks: motifs }), 120, false), motifs) : null;
          if (chosen) {
            const filled = parseMotifReply(await ask(motifFillPrompt({ fr, today, request: d.request, context: d.context, documents, deck: chosen })), chosen);
            data = { kind: "pptx", title: filled.title, note: filled.note, palette: "ardoise", deck: filled.deck };
          } else {
            const content = await ask(docGenPrompt({ kind: d.kind, fr, today, request: d.request, context: d.context, documents, layouts }));
            data = parseDocReply(d.kind, content, layouts, Object.keys(PALETTES));
          }
          const credits = Math.min(DOC_GEN_RESERVE, Math.max(DOC_GEN_CREDITS, Math.ceil(cost * 1200)));
          await settleCredits(reservation, credits);
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await supabaseAdmin.from("usage_logs").insert({ owner_id: userId, model: `Fichier ${d.kind.toUpperCase()}`, input_tokens: input, output_tokens: output, credits, latency_ms: Date.now() - startedAt });
          await supabaseAdmin.from("chat_engine_costs").insert({ owner_id: userId, mode: "doc_gen", engine: MODEL, input_tokens: input, output_tokens: output, cost_usd: cost || null, credits });
          return Response.json({ ...data, credits } satisfies DocGenData);
        } catch (e) {
          await releaseCredits(reservation);
          if (e instanceof OpenRouterError) return new Response(providerMessage(e.status), { status: 502 });
          return new Response(fr ? "Le fichier n'a pas pu être créé. Réessayez en précisant votre demande : aucun crédit n'a été prélevé." : "The file could not be created. Try again with a more precise request: no credit was charged.", { status: 502 });
        }
      },
    },
  },
});
