import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const tx = (lang: "fr" | "en", fr: string, en: string) => (lang === "fr" ? fr : en);

/** « Précédent · Page 2 / 6 · Suivant » under a multi-page design, so every page can be seen without opening the
 *  page list. Hidden for a single page. */
export function PagePager({ page, count, onChange, lang, className }: {
  page: number; count: number; onChange: (page: number) => void; lang: "fr" | "en"; className?: string;
}) {
  if (count < 2) return null;
  const btn = "inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-medium hover:bg-secondary disabled:pointer-events-none disabled:opacity-35";
  return <div role="group" aria-label={tx(lang, "Pages", "Pages")} onPointerDown={(e) => e.stopPropagation()}
    className={cn("inline-flex items-center gap-0.5 rounded-full border border-border bg-background/95 p-0.5 shadow-sm backdrop-blur", className)}>
    <button type="button" disabled={page <= 0} onClick={() => onChange(page - 1)} className={btn} aria-label={tx(lang, "Page précédente", "Previous page")}>
      <ChevronLeft className="size-4" /><span className="max-sm:hidden">{tx(lang, "Précédent", "Previous")}</span>
    </button>
    <span className="min-w-[78px] px-1 text-center text-[12px] tabular-nums text-muted-foreground" aria-live="polite">{tx(lang, "Page", "Page")} {page + 1} / {count}</span>
    <button type="button" disabled={page >= count - 1} onClick={() => onChange(page + 1)} className={btn} aria-label={tx(lang, "Page suivante", "Next page")}>
      <span className="max-sm:hidden">{tx(lang, "Suivant", "Next")}</span><ChevronRight className="size-4" />
    </button>
  </div>;
}
