import { extraModels } from "@/lib/openrouter-catalog";

// Display name -> OpenRouter model id. Only text/chat/code models are routed through OpenRouter.
// Core models (chat modes, Smart, Arena) first; the generated extra catalogue adds the other no-retention models.
export const coreModelIds: Record<string, string> = {
  "GPT-4o": "openai/gpt-4o",
  "GPT-4o Mini": "openai/gpt-4o-mini",
  "Claude Sonnet 5": "anthropic/claude-sonnet-5",
  "Claude Opus 5": "anthropic/claude-opus-5",
  "Gemini 2.5 Flash Lite": "google/gemini-2.5-flash-lite",
  "Gemini 3.5 Flash Lite": "google/gemini-3.5-flash-lite",
  "Qwen3 235B": "qwen/qwen3-235b-a22b-2507",
  "Claude Haiku 4.5": "anthropic/claude-haiku-4.5",
  "DeepSeek R1": "deepseek/deepseek-r1-0528", // deepseek/deepseek-r1 was retired by OpenRouter
  "DeepSeek V3": "deepseek/deepseek-chat",
  "Llama 3.3 70B": "meta-llama/llama-3.3-70b-instruct",
  "Qwen 2.5 Coder 32B": "qwen/qwen-2.5-coder-32b-instruct",
  "Qwen 2.5 72B": "qwen/qwen-2.5-72b-instruct",
  "Llama 3.1 8B": "meta-llama/llama-3.1-8b-instruct",
  "Gemma 3 12B": "google/gemma-3-12b-it",
};

export const openRouterModelIds: Record<string, string> = { ...coreModelIds, ...Object.fromEntries(extraModels.map((m) => [m.name, m.id])) };

// Models OpenRouter no longer serves (no provider left), mapped to the current model of the same provider.
// Saved agents and public API calls that still name them keep working; anything else falls back to TechNova Smart (agents)
// or a clear error (API). Checked against https://openrouter.ai/api/v1/models on 2026-12-21.
export const retiredModels: Record<string, string> = {
  "Gemini 2.5 Flash": "Gemini 3 Flash Preview",
  "Gemini 2.5 Pro": "Gemini 3.1 Pro Preview",
  "Mistral Large": "Mistral Large 4",
  "Mistral Large 2407": "Mistral Large 4",
  "Mistral Medium 3": "Mistral Medium 3.5",
  "Mistral Medium 3.1": "Mistral Medium 3.5",
  "Kimi K2 0711": "Kimi K2.6",
  "Kimi K2 0905": "Kimi K2.6",
  "Kimi K2 Thinking": "Kimi K2.6",
  "GPT-4": "GPT-4.1",
  "GPT-3.5 Turbo (older v0613)": "GPT-4o Mini",
  "GPT-3.5 Turbo 16k": "GPT-4o Mini",
  "o3": "GPT-5",
  "o3 Pro": "GPT-5",
  "Qwen3 235B A22B Thinking 2507": "Qwen3 235B",
  "Qwen3 VL 30B A3B Thinking": "Qwen3 VL 30B A3B Instruct",
  "Hy3": "Hy4",
  "Hy3 preview": "Hy4",
  "Hy4 preview": "Hy4",
  "Hunyuan A13B Instruct": "Hy4",
  "Step 3.5 Flash": "Step 3.7 Flash",
  "Step 5 Preview": "Step 3.7 Flash",
  "MiMo-V2.5": "MiMo-V2.6-Flash",
  "MiMo-V2.5-Pro": "MiMo-V2.6-Pro",
  "GLM 5 Turbo": "GLM 5.3",
  "Ling 3.0 Flash VL": "Ling 3.1 Flash",
  "Ling 3.0 Tiny": "Ling 3.1 Flash",
  "Grok Build 0.1": "Grok 4.7",
};

/** The name to run for a stored or requested model name: itself when it is served, its successor when retired, else null. */
export function currentModelName(name: string): string | null {
  if (openRouterModelIds[name]) return name;
  const next = retiredModels[name];
  return next && openRouterModelIds[next] ? next : null;
}
