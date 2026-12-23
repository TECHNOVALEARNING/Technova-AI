// PowerPoint templates shown exactly as PowerPoint draws them. scripts/import-pptx-templates.ps1 opens each file of
// templates-pptx/ in PowerPoint, exports every slide as a picture (public/media/pptx-templates/<slug>/) and writes
// pptx-templates.json; the .pptx itself goes to the private « pptx-templates » bucket (scripts/upload-pptx-templates.mjs)
// and is downloaded through a signed link once the plan allows it (pptx_templates in plans.ts).
import list from "./pptx-templates.json";

export type PptxTemplate = {
  slug: string;
  fr: string;
  en: string;
  descFr: string;
  descEn: string;
  /** Free text shown as a chip: Pitch, Formation, Rapport… */
  category: string;
  slides: number;
  /** Slide size in points (16:9 = 960 × 540). */
  w: number;
  h: number;
  /** Size of the .pptx in bytes. */
  bytes: number;
  /** Fonts the deck uses (the pictures already show them; the .pptx needs them installed to look the same). */
  fonts: string[];
  /** Licence or source line shown under the viewer. */
  credit: string;
  /** Split into editable layers (scripts/build-pptx-layers.mjs): opens in the Créativité editor. */
  layers?: boolean;
  /** Créativité format the template is filed under (uploaded templates; imported decks are presentations or A4). */
  format?: string;
  /** Added from the admin console (design_templates row): files in Supabase Storage, original of this extension. */
  uploaded?: boolean;
  sourceExt?: string | null;
};

export const PPTX_TEMPLATES = list as PptxTemplate[];

// Templates added from the admin console (src/lib/design-templates.ts registers them once loaded): same files and
// names, served from the public « design-templates » bucket instead of public/media.
const uploaded: PptxTemplate[] = [];
const bases = new Map<string, string>();
export function registerTemplates(list: PptxTemplate[], baseOf: (slug: string) => string) {
  uploaded.length = 0; uploaded.push(...list);
  for (const t of list) bases.set(t.slug, baseOf(t.slug));
}
export const uploadedTemplates = () => uploaded;
/** Every template with pictures: imported decks first, then the admin's. */
export const allTemplates = () => [...PPTX_TEMPLATES, ...uploaded];
export const pptxTemplate = (slug: string) => allTemplates().find((t) => t.slug === slug) ?? null;
/** Folder of a template's pictures and layers (ends with a slash). */
export const templateBase = (slug: string) => bases.get(slug) ?? `/media/pptx-templates/${slug}/`;

const pad = (n: number) => String(n).padStart(2, "0");
/** Large picture of one slide (1-based), about 1600 px wide. */
export const slideSrc = (slug: string, n: number) => `${templateBase(slug)}slide-${pad(n)}.webp`;
/** Small picture for the thumbnail strip and the gallery card, 480 px wide. */
export const thumbSrc = (slug: string, n: number) => `${templateBase(slug)}thumb-${pad(n)}.webp`;
