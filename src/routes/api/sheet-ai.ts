import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

// TechNova Tableur → « Assistant IA » (SHEET_AI_CREDITS a request) and « Tableaux d'un PDF » (SHEET_PDF_CREDITS):
// twice the price is reserved first (reserveCredits also refuses suspended accounts), then the job is billed
// max(price, real OpenRouter cost × 1 200), never more than the reservation; nothing is charged when it fails.
// One engine (Gemini 3.1 Flash Lite: in a test on loose, spoken-style requests it understood what Gemini 2.5 Flash Lite
// got wrong, e.g. a « total » that added unit prices, for about USD 0.001 a request), two rate limits (sheet_ai per 10 min, sheet_ai_daily per day,
// fail-closed); usage_logs and chat_engine_costs (mode "sheet") record it for the Usage page and the admin chart. The assistant answers in text and proposes changes
// as validated actions that the browser applies only after the user approves them; nothing is stored.

const MODEL = "google/gemini-3.1-flash-lite";
// The PDF extraction keeps the cheaper engine: it only copies tables.
const PDF_MODEL = "google/gemini-2.5-flash-lite";

const assist = z.object({
  kind: z.literal("assist"),
  lang: z.enum(["fr", "en"]).default("fr"),
  title: z.string().max(120),
  sheet: z.string().max(40),
  sheets: z.array(z.string().max(40)).max(30),
  selection: z.string().max(30),
  context: z.string().max(40_000),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) })).max(8),
  message: z.string().trim().min(1).max(4000),
});
const pdf = z.object({
  kind: z.literal("pdf"),
  lang: z.enum(["fr", "en"]).default("fr"),
  name: z.string().max(200),
  data: z.string().max(11_000_000),
});
const body = z.discriminatedUnion("kind", [assist, pdf]);


export const Route = createFileRoute("/api/sheet-ai")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { userIdFromRequest } = await import("@/lib/auth.server");
        const userId = await userIdFromRequest(request);
        if (!userId) return new Response("Unauthorized", { status: 401 });
        { const { orgFeatureResponse } = await import("@/lib/org.server"); const blocked = await orgFeatureResponse(userId, "sheet"); if (blocked) return blocked; }
        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Invalid request", { status: 400 });
        const d = parsed.data;
        const fr = d.lang === "fr";
        const { hitRateLimit, rateLimitMessage } = await import("@/lib/security.server");
        if (!(await hitRateLimit(userId, "sheet_ai"))) return new Response(rateLimitMessage(d.lang, "sheet_ai"), { status: 429 });
        if (!(await hitRateLimit(userId, "sheet_ai_daily"))) return new Response(fr ? "Vous avez atteint la limite du jour de l'assistant du tableur. Elle se renouvelle dans 24 heures." : "You reached today's limit for the spreadsheet assistant. It renews within 24 hours.", { status: 429 });
        const { SHEET_AI_CREDITS, SHEET_PDF_CREDITS } = await import("@/lib/sheet/limits");
        const price = d.kind === "pdf" ? SHEET_PDF_CREDITS : SHEET_AI_CREDITS;
        const { reserveCredits, settleCredits, releaseCredits } = await import("@/lib/credits.server");
        let held: string | null;
        const { SHEET_AI_RESERVE } = await import("@/lib/sheet/limits");
        const ceiling = Math.max(price * 2, d.kind === "pdf" ? 0 : SHEET_AI_RESERVE);
        try { held = await reserveCredits(userId, ceiling, d.kind === "pdf" ? "Tableur · tableaux d'un PDF" : "Tableur · assistant IA"); }
        catch { return new Response(fr ? "Compte suspendu." : "Account suspended.", { status: 403 }); }
        if (!held) return new Response(fr ? `Crédits insuffisants : ${d.kind === "pdf" ? "la lecture d'un PDF" : "une demande à l'assistant"} coûte au moins ${price} crédits, et ${ceiling} crédits doivent être disponibles le temps de la demande (le reste revient aussitôt sur votre solde).` : `Not enough credits: ${d.kind === "pdf" ? "reading a PDF" : "an assistant request"} costs at least ${price} credits, and ${ceiling} credits must be available during the request (the rest returns to your balance at once).`, { status: 402 });
        const reservation = held;
        const startedAt = Date.now();
        const { orComplete, providerMessage, OpenRouterError } = await import("@/lib/openrouter.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        /** Bills the job (price, or the real cost when higher, within the reservation) and records it. */
        const bill = async (r: { inputTokens: number; outputTokens: number; costUsd: number }) => {
          const credits = Math.min(ceiling, Math.max(price, Math.ceil((r.costUsd || 0) * 1200)));
          await settleCredits(reservation, credits);
          await supabaseAdmin.from("usage_logs").insert({ owner_id: userId, model: "Tableur · assistant IA", input_tokens: r.inputTokens, output_tokens: r.outputTokens, credits, latency_ms: Date.now() - startedAt });
          await supabaseAdmin.from("chat_engine_costs").insert({ owner_id: userId, mode: "sheet", engine: d.kind === "pdf" ? PDF_MODEL : MODEL, input_tokens: r.inputTokens, output_tokens: r.outputTokens, cost_usd: r.costUsd || null, credits });
          return credits;
        };
        try {
          if (d.kind === "pdf") {
            if (!/^data:application\/pdf;base64,/.test(d.data)) return new Response("Invalid file", { status: 400 });
            const r = await orComplete({
              model: PDF_MODEL, maxTokens: 8000, temperature: 0, signal: request.signal, timeoutMs: 90_000,
              messages: [
                { role: "system", content: "Extract every table of this PDF so it can be edited in a spreadsheet. Reply ONLY with JSON: {\"sheets\":[{\"name\":string (max 30 chars),\"rows\":string[][]}]}. One sheet per table (or per page when tables continue). Keep the header row, the cell text exactly as printed (numbers as printed, without currency words), empty strings for empty cells. If the PDF has no table, return the text as one column, one line per row. Never invent values." },
                { role: "user", content: [{ type: "file", file: { filename: d.name.replace(/[^\w.\- ]/g, "") || "document.pdf", file_data: d.data } }, { type: "text", text: "Extract the tables." }] },
              ],
            });
            const s = r.content.indexOf("{"), e = r.content.lastIndexOf("}");
            const json = z.object({ sheets: z.array(z.object({ name: z.string().max(60), rows: z.array(z.array(z.union([z.string(), z.number()]).transform(String)).max(60)).max(2000) })).min(1).max(20) }).parse(JSON.parse(r.content.slice(s, e + 1)));
            const credits = await bill(r);
            return Response.json({ ...json, credits });
          }
          const { sheetActions } = await import("@/lib/sheet/ai-actions");
          // Advanced actions (merge, dropdown list, conditional formatting, filter) belong to the Pro plan.
          const { getTier, allows } = await import("@/lib/plan.server");
          const advanced = allows(await getTier(userId).catch(() => 0 as const), "sheet_advanced");
          const r = await orComplete({
            model: MODEL, maxTokens: 14000, temperature: 0.2, signal: request.signal, timeoutMs: 90_000,
            messages: [
              { role: "system", content: (await import("@/lib/sheet/ai-prompt")).sheetSystemPrompt(fr) },
              ...d.history.map((h) => ({ role: h.role, content: h.content })),
              { role: "user", content: `${advanced ? "" : "The user's plan does not include merge, list, cond and filter actions: never propose them (suggest the Pro plan if they ask).\n"}Workbook "${d.title}" — sheets: ${d.sheets.join(", ")} — active sheet "${d.sheet}", selection ${d.selection}.\nActive sheet content:\n${d.context || "(empty sheet)"}\n\nRequest: ${d.message}` },
            ],
          });
          // The answer is JSON, sometimes wrapped in a code fence or cut off when a big fill reaches the token limit:
          // parse it, else repair the cut JSON (keep every complete cell) — the raw JSON is never shown to the user.
          const { parseLooseJson } = await import("@/lib/sheet/loose-json");
          const json = parseLooseJson(r.content) as { reply?: unknown; understood?: unknown; actions?: unknown } | null;
          let reply = typeof json?.reply === "string" ? json.reply.replace(/\*\*/g, "") : "";
          const understood = typeof json?.understood === "string" ? json.understood.slice(0, 300) : "";
          const actions: unknown[] = Array.isArray(json?.actions) ? json.actions : [];
          if (!json && !/^\s*[{`]/.test(r.content)) reply = r.content.trim().slice(0, 3000);
          // Keep the valid actions only; cap the cells written in one answer (a big "set" is cut, never dropped whole).
          const valid = actions.map((a) => sheetActions.element.safeParse(a)).filter((x) => x.success).map((x) => x.data)
            .filter((a) => advanced || !["merge", "list", "cond", "filter"].includes(a.type));
          const MAX_CELLS = 1000;
          let cells = 0;
          const capped = valid.flatMap((a): (typeof valid)[number][] => {
            if (a.type !== "set") return [a];
            const left = MAX_CELLS - cells;
            if (left <= 0) return [];
            const entries = Object.entries(a.cells).slice(0, left);
            cells += entries.length;
            return [{ ...a, cells: Object.fromEntries(entries) }];
          });
          if (!reply && capped.length) reply = fr ? "Voici les changements proposés." : "Here are the proposed changes.";
          if (!reply && !capped.length) throw new Error("empty");
          const credits = await bill(r);
          return Response.json({ reply: reply || (fr ? "Voici ma proposition." : "Here is my proposal."), understood, actions: capped, credits });
        } catch (e) {
          await releaseCredits(reservation);
          if (e instanceof OpenRouterError) return new Response(providerMessage(e.status), { status: 502 });
          return new Response(fr ? "L'assistant n'a pas pu répondre. Réessayez dans un instant : aucun crédit n'a été prélevé." : "The assistant could not answer. Try again in a moment: no credit was charged.", { status: 502 });
        }
      },
    },
  },
});
