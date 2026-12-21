// Price and limits of the TechNova Tableur assistant (shared by /api/sheet-ai, the editor and the documentation).
/** Credits for one assistant request at least (the real provider cost × 1 200 when it is higher, up to SHEET_AI_RESERVE). */
export const SHEET_AI_CREDITS = 4;
/** Credits reserved before an assistant request and the most it can cost: covers the worst case of a large sheet
 *  (≈ 22 000 tokens read, 5 000 written ≈ USD 0.013 × 1 200), the unused part goes back to the balance at once. */
export const SHEET_AI_RESERVE = 16;
/** Credits to read the tables of a PDF. */
export const SHEET_PDF_CREDITS = 6;
export const SHEET_AI_PER_10_MIN = 20;
export const SHEET_AI_PER_DAY = 150;
