// Files generated from the chat (« fais-moi un PowerPoint sur… », « un document Word… », « un tableau Excel… »):
// /api/doc-gen picks the TechNova design that fits the request (PowerPoint: one of the Créativité presentation
// layouts and palettes; Word / Excel: a palette and a document kind), writes the content, and the chat shows a card
// whose « Télécharger » builds the editable file in the browser (src/lib/doc-build.ts, design-export for .pptx).
// Billing: DOC_GEN_CREDITS, or the real provider cost × 1 200 when higher, within DOC_GEN_RESERVE reserved first.

export type DocKind = "pptx" | "docx" | "xlsx";

/** Fixed price of one generated file (the real cost of Gemini 3.1 Flash Lite is about 3 to 12 credits). */
export const DOC_GEN_CREDITS = 15;
/** Held while the file is written; the job never bills more, the rest returns to the balance at once. */
export const DOC_GEN_RESERVE = 40;

export const DOC_KIND_LABEL: Record<DocKind, { fr: string; en: string; ext: string }> = {
  pptx: { fr: "PowerPoint", en: "PowerPoint", ext: "pptx" },
  docx: { fr: "Word", en: "Word", ext: "docx" },
  xlsx: { fr: "Excel", en: "Excel", ext: "xlsx" },
};

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const VERB = /(?:^|[^a-z])(?:gener\w*|cree\w*|creer|cre[ae]\w*|fai[st]|faire|fabrique\w*|prepare\w*|redige\w*|ecri\w*|realise\w*|produi\w*|monte\w*|concoi\w*|transforme\w*|converti\w*|mets?|mettre|generate|create|make|build|write|draft|prepare|turn|convert|put)(?![a-z])/;
const XLSX = /(?:^|[^a-z])(?:excel|xlsx|classeur|feuille de calcul|feuille excel|tableur|spreadsheet|workbook)(?![a-z])/;
const DOCX = /(?:^|[^a-z])(?:word|docx|document word|fichier word)(?![a-z])/;
const PPTX = /(?:^|[^a-z])(?:power ?point|pptx?|diaporama|diapos?|diapositives?|slides?|deck|presentations?)(?![a-z])/;

/**
 * Which file a chat message asks TechNova to create, or null. Needs a creation verb before the file word
 * (« fais un PowerPoint », « génère une présentation », « mets ça dans un fichier Excel »); questions about how to use
 * a program (« comment faire un tableau croisé dans Excel ? ») stay chat answers.
 */
export function docRequestKind(text: string): DocKind | null {
  const t = fold(text).slice(0, 600);
  if (/^\s*(?:comment|pourquoi|est-ce que|c'est quoi|qu'est-ce|how|why|what is|explique|explain)\b/.test(t)) return null;
  const m = VERB.exec(t);
  if (!m) return null;
  const after = t.slice(m.index, m.index + 160);
  if (XLSX.test(after)) return "xlsx";
  if (DOCX.test(after)) return "docx";
  if (PPTX.test(after)) return "pptx";
  return null;
}

// ---------- What the model returns (validated by /api/doc-gen) ----------

export type DocBlock =
  | { t: "h1" | "h2" | "p" | "quote"; text: string }
  | { t: "ul" | "ol"; items: string[] }
  | { t: "table"; rows: string[][] };

/** A Word document: kind drives the opening (cover title, letter head, CV header). */
export type WordSpec = { kind: "report" | "letter" | "cv" | "minutes" | "proposal" | "course" | "other"; title: string; subtitle?: string; blocks: DocBlock[] };

export type SheetColumn = { header: string; type: "text" | "number" | "fcfa" | "eur" | "usd" | "percent" | "date"; width?: number };
export type SheetSpec = { name: string; columns: SheetColumn[]; rows: (string | number | null)[][]; total?: boolean };
/** An Excel workbook: headers on row 1, data from row 2, formulas in English Excel syntax ("=SUM(B2:B9)"). */
export type ExcelSpec = { title: string; sheets: SheetSpec[] };

export type DocGenData = {
  kind: DocKind;
  title: string;
  /** One sentence on what was made, shown on the card. */
  note: string;
  palette: string;
  credits: number;
  /** PowerPoint: the Créativité layout and its texts. */
  layoutId?: string;
  values?: Record<string, string>;
  /** PowerPoint on an imported motif deck (src/lib/pptx-layers.ts): its slides in the chosen order (0-based, a slide
   *  may come back twice) and, per slide, the new text of each text box — "" removes the box, null keeps it. */
  deck?: { slug: string; slides: number[]; texts: (string | null)[][] };
  word?: WordSpec;
  excel?: ExcelSpec;
};

/** Office-safe fonts for Word / Excel per palette (every Windows / Mac Office has them). */
export const OFFICE_FONTS: Record<string, { head: string; body: string }> = {
  ivoire: { head: "Georgia", body: "Calibri" },
  ardoise: { head: "Calibri", body: "Calibri" },
  foret: { head: "Cambria", body: "Calibri" },
  nuit: { head: "Georgia", body: "Calibri" },
  corail: { head: "Segoe UI Semibold", body: "Segoe UI" },
  lavande: { head: "Segoe UI Semibold", body: "Segoe UI" },
  sable: { head: "Georgia", body: "Calibri" },
};

/** Moods given to the model to pick a palette (ids are the Créativité palettes). */
export const PALETTE_HINTS: Record<string, string> = {
  ardoise: "white and blue, corporate, tech, finance, public sector — the safe default",
  ivoire: "warm ivory and terracotta, culture, food, crafts, NGOs",
  foret: "green, agriculture, environment, health, education",
  nuit: "dark with gold, premium, luxury, events, artists (dark slides)",
  corail: "coral and warm, marketing, youth, retail, social media",
  lavande: "violet, creative, beauty, wellness, training",
  sable: "sand and bronze, real estate, hospitality, heritage, law",
};

/** What each presentation layout of Créativité suits (pres-photo is left out: it needs the user's photo). */
export const DECK_HINTS: Record<string, string> = {
  "pres-minimal": "clean general-purpose deck (5 slides): title, agenda, key points, three figures, closing",
  "pres-split": "general deck with a coloured banner (5 slides), business updates, plans",
  "pres-editorial": "editorial, elegant general deck (5 slides), talks, reports, culture",
  "deck-bento": "report / results in mosaic tiles (5 slides): yearly report, activity review, dashboard of figures",
  "deck-pitch": "startup or project pitch (8 slides): problem, solution, market, business model, traction, team, ask",
  "deck-battle": "sales comparison against competitors (6 slides): offer, strengths, objections, pricing",
  "deck-solar": "commercial offer for a product or service with benefits, steps, pricing (6 slides); fits energy, equipment, services",
  "deck-training": "course or training in modules (6 slides): objectives, modules, exercises, evaluation — school lessons too",
  "deck-safety": "safety / procedure / prevention training (6 slides): risks, rules, do and don't, emergency",
  "deck-artist": "artist, creator or personal portfolio press kit (6 slides): bio, works, events, contacts",
  "deck-agency": "company or agency presentation (7 slides): who we are, services, method, references, team, contact",
};
