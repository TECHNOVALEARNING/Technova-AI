// kie.ai text-to-image / text-to-video / music catalogue (Market jobs API), from docs.kie.ai.
// Client-safe: no secrets. The server builds the request input from these specs.

export type MediaRatio = "1:1" | "16:9" | "9:16" | "4:3" | "3:4";
export type MediaKind = "image" | "video" | "music";
type SizeStyle = "aspect_ratio" | "image_size_named" | "image_size_ratio" | "none";
type DurationStyle = "string" | "integer" | "none";

export type MediaModel = {
  id: string;
  label: string;
  provider: string;
  kind: MediaKind;
  size: SizeStyle;
  ratios: MediaRatio[];
  durationStyle?: DurationStyle;
  durations?: number[];
  extra?: Record<string, unknown>;
  cheap?: boolean;
  /** kie.ai model actually called when it differs from id (the edit choice runs the HD engine). */
  engine?: string;
};

const all5: MediaRatio[] = ["1:1", "16:9", "9:16", "4:3", "3:4"];
const tri: MediaRatio[] = ["1:1", "16:9", "9:16"];
const img = (id: string, label: string, provider: string, size: SizeStyle, ratios: MediaRatio[] = all5, extra?: Record<string, unknown>, cheap?: boolean): MediaModel =>
  ({ id, label, provider, kind: "image", size, ratios, ...(extra ? { extra } : {}), ...(cheap ? { cheap } : {}) });
const vid = (id: string, label: string, provider: string, size: SizeStyle, ratios: MediaRatio[], durationStyle: DurationStyle, durations: number[], extra?: Record<string, unknown>, cheap?: boolean): MediaModel =>
  ({ id, label, provider, kind: "video", size, ratios, durationStyle, durations, ...(extra ? { extra } : {}), ...(cheap ? { cheap } : {}) });

/** Video length: both sold engines take any whole number of seconds from 4 to 15 (kie.ai docs: Seedance 2 Fast
 *  4-15 s, Kling 3.0 Omni 3-15 s) and kie.ai bills them per second, so the price follows the length. */
export const VIDEO_MIN_SECONDS = 4;
export const VIDEO_MAX_SECONDS = 15;
export const VIDEO_DURATION_CHOICES = [5, 8, 10, 15] as const;
const videoRange = Array.from({ length: VIDEO_MAX_SECONDS - VIDEO_MIN_SECONDS + 1 }, (_, i) => VIDEO_MIN_SECONDS + i);
export const clampVideoSeconds = (n: unknown) => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v > 0 ? Math.min(VIDEO_MAX_SECONDS, Math.max(VIDEO_MIN_SECONDS, v)) : MEDIA_VIDEO_SECONDS;
};
/** A length written in the request (« 8 secondes », « 10 s », "12 sec"), or null when none is given. */
export function videoSecondsFrom(text: string): number | null {
  const m = /(\d{1,3})\s*-?\s*(?:s|sec|secs|seconde?s?|seconds?)(?![\p{L}])/iu.exec(text);
  return m ? clampVideoSeconds(m[1]) : null;
}

// Every engine kie.ai offers (kept for reference); the chat only sells the five fixed-price choices below.
const kieEngines: MediaModel[] = [
  img("nano-banana-2-lite", "Nano Banana 2 Lite", "Google", "aspect_ratio", all5, undefined, true),
  img("nano-banana-2", "Nano Banana 2", "Google", "aspect_ratio", all5, { resolution: "1K" }),
  img("google/nano-banana", "Nano Banana", "Google", "aspect_ratio"),
  img("google/imagen4-fast", "Imagen 4 Fast", "Google", "aspect_ratio", all5, undefined, true),
  img("google/imagen4", "Imagen 4", "Google", "aspect_ratio"),
  img("google/imagen4-ultra", "Imagen 4 Ultra", "Google", "aspect_ratio"),
  img("gpt-image-2-5-flare-text-to-image", "GPT Image 2.5 Flare", "OpenAI", "aspect_ratio", all5, { resolution: "1K" }),
  img("gpt-image-2-5-sunburst-text-to-image", "GPT Image 2.5 Sunburst", "OpenAI", "aspect_ratio", all5, { resolution: "1K" }),
  img("gpt-image-2-text-to-image", "GPT Image 2", "OpenAI", "aspect_ratio", all5, { resolution: "1K" }),
  img("gpt-image/1.5-text-to-image", "GPT Image 1.5", "OpenAI", "aspect_ratio", ["1:1"], { quality: "medium" }),
  img("seedream/5-flash-text-to-image", "Seedream 5.0 Flash", "ByteDance", "aspect_ratio", all5, { size: "1K" }, true),
  img("seedream/5-lite-text-to-image", "Seedream 5.0 Lite", "ByteDance", "aspect_ratio", all5, { quality: "basic" }),
  img("seedream/5-pro-text-to-image", "Seedream 5.0 Pro", "ByteDance", "aspect_ratio", all5, { quality: "basic" }),
  img("seedream/4.5-text-to-image", "Seedream 4.5", "ByteDance", "aspect_ratio", all5, { quality: "basic" }),
  img("bytedance/seedream-v4-text-to-image", "Seedream 4.0", "ByteDance", "image_size_named"),
  img("bytedance/seedream", "Seedream 3.0", "ByteDance", "image_size_named"),
  img("flux-2/pro-text-to-image", "Flux 2 Pro", "Black Forest Labs", "aspect_ratio", all5, { resolution: "1K" }),
  img("flux-2/flex-text-to-image", "Flux 2 Flex", "Black Forest Labs", "aspect_ratio", all5, { resolution: "1K" }),
  img("grok-imagine-image-2-0/text-to-image", "Grok Imagine Image 2.0", "xAI", "aspect_ratio", tri),
  img("grok-imagine/text-to-image", "Grok Imagine", "xAI", "aspect_ratio", tri),
  img("ideogram/v3-text-to-image", "Ideogram V3", "Ideogram", "image_size_named"),
  img("qwen3/pro-text-to-image", "Qwen 3 Pro", "Alibaba", "image_size_ratio", all5, { resolution: "1K" }),
  img("qwen3/text-to-image", "Qwen 3", "Alibaba", "image_size_ratio", all5, { resolution: "1K" }),
  img("qwen2-1/text-to-image", "Qwen 2.1", "Alibaba", "aspect_ratio", all5, { resolution: "1K" }),
  img("qwen/text-to-image", "Qwen Image", "Alibaba", "image_size_named"),
  img("z-image", "Z-Image", "Tongyi", "aspect_ratio", all5, undefined, true),

  vid("kling-3.0-omni/text-to-video", "Kling 3.0 Omni", "Kuaishou", "aspect_ratio", tri, "integer", videoRange, { resolution: "720p" }),
  vid("kling/v3-turbo-text-to-video", "Kling 3 Turbo", "Kuaishou", "aspect_ratio", tri, "string", [5, 10], { resolution: "720p" }),
  vid("kling-2.6/text-to-video", "Kling 2.6", "Kuaishou", "aspect_ratio", tri, "string", [5, 10], { sound: false }),
  vid("kling/v2-5-turbo-text-to-video-pro", "Kling 2.5 Turbo Pro", "Kuaishou", "aspect_ratio", tri, "string", [5, 10]),
  vid("kling/v2-1-master-text-to-video", "Kling 2.1 Master", "Kuaishou", "aspect_ratio", tri, "string", [5, 10]),
  vid("bytedance/seedance-2-5", "Seedance 2.5", "ByteDance", "aspect_ratio", all5, "integer", [5, 10], { resolution: "720p" }),
  vid("bytedance/seedance-2", "Seedance 2", "ByteDance", "aspect_ratio", all5, "integer", [5, 10], { resolution: "720p" }),
  vid("bytedance/seedance-2-fast", "Seedance 2 Fast", "ByteDance", "aspect_ratio", all5, "integer", videoRange, { resolution: "480p" }, true),
  vid("bytedance/seedance-2-mini", "Seedance 2 Mini", "ByteDance", "aspect_ratio", all5, "integer", [5, 10], { resolution: "480p" }, true),
  vid("bytedance/seedance-1.5-pro", "Seedance 1.5 Pro", "ByteDance", "aspect_ratio", all5, "integer", [5, 10], { resolution: "720p" }),
  vid("bytedance/v1-pro-text-to-video", "Seedance 1 Pro", "ByteDance", "aspect_ratio", all5, "string", [5, 10], { resolution: "720p" }),
  vid("bytedance/v1-lite-text-to-video", "Seedance 1 Lite", "ByteDance", "aspect_ratio", all5, "string", [5, 10], { resolution: "720p" }, true),
  vid("grok-imagine/text-to-video", "Grok Imagine Video", "xAI", "aspect_ratio", tri, "integer", [6, 10], { mode: "normal", resolution: "720p" }),
  vid("grok-imagine-video-1-5-preview", "Grok Imagine Video 1.5", "xAI", "aspect_ratio", tri, "integer", [8], { resolution: "720p" }),
  vid("hailuo/02-text-to-video-pro", "Hailuo 02 Pro", "MiniMax", "none", [], "none", []),
  vid("hailuo/02-text-to-video-standard", "Hailuo 02 Standard", "MiniMax", "none", [], "string", [6, 10]),
  vid("wan/2-7-text-to-video", "Wan 2.7", "Alibaba", "none", [], "integer", [5, 10], { resolution: "720p" }),
  vid("wan/2-6-text-to-video", "Wan 2.6", "Alibaba", "none", [], "string", [5, 10, 15], { resolution: "720p" }),
  vid("wan/2-5-text-to-video", "Wan 2.5", "Alibaba", "aspect_ratio", tri, "string", [5, 10], { resolution: "720p" }),
  vid("wan/2-2-a14b-text-to-video-turbo", "Wan 2.2 Turbo", "Alibaba", "aspect_ratio", ["16:9", "9:16"], "none", [], { resolution: "480p" }, true),

  // Suno via kie.ai (docs.kie.ai/suno-api/generate-music): kie.ai returns two takes per request; only the first is kept.
  { id: "ai-music-api/generate", label: "Suno V6", provider: "Suno", kind: "music", size: "none", ratios: [] },
];

/** The media choices sold in TechNova, at a fixed price (docs/prompt-v6.3.md §3). Engines are never shown. */
export type MediaTier = "image_hd" | "video_fast" | "video_quality" | "musique";
export const mediaTiers: Record<MediaTier, { engine: string; credits: number; fr: string; en: string }> = {
  image_hd: { engine: "nano-banana-2", credits: 50, fr: "Image HD", en: "HD image" },
  video_fast: { engine: "bytedance/seedance-2-fast", credits: 350, fr: "Vidéo rapide", en: "Quick video" },
  video_quality: { engine: "kling-3.0-omni/text-to-video", credits: 1800, fr: "Vidéo qualité", en: "Quality video" },
  musique: { engine: "ai-music-api/generate", credits: 130, fr: "Musique", en: "Music" },
};
/** Default video length; the listed video prices are for 5 seconds and scale with the length. */
export const MEDIA_VIDEO_SECONDS = 5;
/** Credits for a video tier at a given length: the 5-second price × seconds / 5, rounded up. */
export const videoCredits = (tier: "video_fast" | "video_quality", seconds: number) =>
  Math.ceil((mediaTiers[tier].credits * clampVideoSeconds(seconds)) / MEDIA_VIDEO_SECONDS);

export const mediaModels: MediaModel[] = (Object.keys(mediaTiers) as MediaTier[]).map((tier) => {
  const engine = kieEngines.find((m) => m.id === mediaTiers[tier].engine)!;
  return { ...engine, label: mediaTiers[tier].fr, provider: "TechNova", cheap: tier === "video_fast" };
});

/** Edits an existing image ("Modifier" on a generated image) with the HD engine, so text stays sharp; priced like an
 *  HD image (kie.ai bills nano-banana-2 the same for editing). Its own id keeps edits apart in labels and cost reports. */
export const imageEditModel: MediaModel = { id: "nano-banana-2-edit", engine: mediaTiers.image_hd.engine, label: "Retouche d’image", provider: "TechNova", kind: "image", size: "aspect_ratio", ratios: all5, extra: { resolution: "1K" } };
const IMAGE_EDIT_CREDITS = mediaTiers.image_hd.credits;
/** Older edits, made with the previous edit engine, keep their label. */
const LEGACY_EDIT_IDS = ["google/nano-banana-edit"];

/** Name shown for a generation: its choice, or a plain kind for creations made before the fixed prices. */
export function mediaLabel(modelId: string, kind: string): string {
  const found = mediaModels.find((m) => m.id === modelId) ?? (modelId === imageEditModel.id || LEGACY_EDIT_IDS.includes(modelId) ? imageEditModel : undefined);
  if (found) return found.label;
  return kind === "video" ? "Vidéo" : kind === "music" ? "Musique" : "Image";
}

/** Every image is made with the HD engine: text, diagrams and posters stay readable. */
export const defaultImageModel = mediaTiers.image_hd.engine;
export const defaultVideoModel = mediaTiers.video_fast.engine;
export const qualityImageModel = mediaTiers.image_hd.engine;
export const qualityVideoModel = mediaTiers.video_quality.engine;
export const defaultMusicModel = "ai-music-api/generate";
export const findMediaModel = (id: string) => mediaModels.find((m) => m.id === id) ?? (id === imageEditModel.id ? imageEditModel : undefined);

const named: Record<MediaRatio, string> = {
  "1:1": "square_hd", "16:9": "landscape_16_9", "9:16": "portrait_16_9", "4:3": "landscape_4_3", "3:4": "portrait_4_3",
};

/** Options from the music creation journey (all optional; validated on the server). */
export type MusicOptions = { title?: string | undefined; lyrics?: string | undefined; style?: string | undefined; exclude?: string | undefined; vocal?: "m" | "f" | undefined; instrumental?: boolean | undefined };

/**
 * kie.ai music input (docs.kie.ai/suno-api/generate-music). Custom mode is used when the user gives their own
 * lyrics or wants an instrumental: the lyrics are sung as written, with a title and a style. Otherwise the
 * description drives the song (simple mode) and voice or exclusions are written into it, because the
 * custom-only fields (vocal_gender…) must not be sent in simple mode.
 */
function musicInput(prompt: string, o: MusicOptions = {}): Record<string, unknown> {
  const instrumental = o.instrumental ?? /\b(instrumental|sans paroles|sans voix|no vocals|without vocals)\b/i.test(prompt);
  const style = (o.style?.trim() || prompt).slice(0, 1000);
  const lyrics = o.lyrics?.trim() ?? "";
  if (lyrics || instrumental) {
    const title = (o.title?.trim() || prompt.replace(/\s+/g, " ").split(/[.,;:!?\n]/)[0]!.trim() || "TechNova").slice(0, 80);
    return {
      custom_mode: true, instrumental, model: "V6", title, style,
      ...(lyrics && !instrumental ? { lyrics: lyrics.slice(0, 5000) } : {}),
      ...(o.exclude?.trim() ? { negative_tags: o.exclude.trim().slice(0, 300) } : {}),
      ...(o.vocal && !instrumental ? { vocal_gender: o.vocal } : {}),
    };
  }
  const hints = [
    o.vocal === "f" ? "female vocals" : o.vocal === "m" ? "male vocals" : "",
    o.exclude?.trim() ? `avoid: ${o.exclude.trim()}` : "",
  ].filter(Boolean).join("; ");
  return { custom_mode: false, instrumental: false, model: "V6", prompt: `${prompt}${hints ? ` (${hints})` : ""}`.slice(0, 3000), style };
}

export function buildMediaInput(model: MediaModel, prompt: string, ratio: MediaRatio, seconds: number, music?: MusicOptions) {
  if (model.kind === "music") return { input: musicInput(prompt, music), ratio: "auto", duration: null };
  const chosen = model.ratios.includes(ratio) ? ratio : (model.ratios.includes("16:9") ? "16:9" : model.ratios[0]);
  const input: Record<string, unknown> = { prompt, ...(model.extra ?? {}) };
  if (chosen && model.size === "aspect_ratio") input["aspect_ratio"] = chosen;
  if (chosen && model.size === "image_size_ratio") input["image_size"] = chosen;
  if (chosen && model.size === "image_size_named") input["image_size"] = named[chosen];
  let duration: number | null = null;
  if (model.durationStyle && model.durationStyle !== "none" && model.durations?.length) {
    duration = model.durations.reduce((best, d) => Math.abs(d - seconds) < Math.abs(best - seconds) ? d : best, model.durations[0]!);
    input["duration"] = model.durationStyle === "string" ? String(duration) : duration;
  }
  return { input, ratio: chosen ?? "auto", duration };
}

/** Credits charged for one creation: the fixed price of its choice (a failed creation is refunded). */
export function mediaReserve(model: MediaModel, seconds?: number): number {
  if (model.id === imageEditModel.id) return IMAGE_EDIT_CREDITS;
  const tier = (Object.keys(mediaTiers) as MediaTier[]).find((t) => mediaTiers[t].engine === model.id);
  if (!tier) throw new Error("Choix de création indisponible.");
  // Videos are billed per second like kie.ai bills them; images and music keep their fixed price.
  if (tier === "video_fast" || tier === "video_quality") return videoCredits(tier, seconds ?? MEDIA_VIDEO_SECONDS);
  return mediaTiers[tier].credits;
}
