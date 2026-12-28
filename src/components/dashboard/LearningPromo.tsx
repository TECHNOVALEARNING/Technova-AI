import { useState } from "react";
import { ArrowUpRight, BookOpenCheck, GraduationCap, Users } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import learningMark from "@/assets/technova-learning-mark.png";

// Top bar of the dashboard: a small pill for TechNova Learning, our training site (technovalearning.com). A click opens
// a short card (what the site offers, in two lines and three points) with « Visiter le site » in a new tab.

const SITE = "https://www.technovalearning.com";

export function LearningPromo({ fr }: { fr: boolean }) {
  const [open, setOpen] = useState(false);
  const points: [typeof GraduationCap, string, string][] = [
    [GraduationCap, "Formations au numérique et à l'IA", "Digital and AI training"],
    [Users, "Accompagnement par des formateurs", "Guidance from trainers"],
    [BookOpenCheck, "Outils digitaux gratuits", "Free digital tools"],
  ];
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <button type="button" data-tour="learning" aria-label={fr ? "Visiter TechNova Learning" : "Visit TechNova Learning"} title={fr ? "Visiter TechNova Learning" : "Visit TechNova Learning"}
        className="learning-pill inline-flex h-8 items-center gap-1.5 rounded-full pl-1 pr-3 text-[12px] font-semibold text-white shadow-sm transition hover:brightness-110">
        <span className="grid size-6 place-items-center rounded-full bg-white/95"><img src={learningMark} alt="" className="size-4 object-contain" /></span>
        <span className="hidden md:inline">{fr ? "Visiter TechNova Learning" : "Visit TechNova Learning"}</span><span className="md:hidden">{fr ? "Visiter Learning" : "Visit Learning"}</span>
      </button>
    </PopoverTrigger>
    <PopoverContent align="end" sideOffset={8} className="w-[300px] overflow-hidden rounded-2xl p-0">
      <div className="learning-card px-4 pb-3 pt-4 text-white">
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-xl bg-white"><img src={learningMark} alt="" className="size-7 object-contain" /></span>
          <div><p className="text-[14px] font-semibold leading-tight">TechNova Learning</p><p className="text-[11.5px] text-white/75">technovalearning.com</p></div>
        </div>
        <p className="mt-3 text-[12.5px] leading-relaxed text-white/90">{fr ? "Notre école en ligne : apprenez le numérique et l'IA, pas à pas, avec des formateurs." : "Our online school: learn digital skills and AI step by step, with trainers."}</p>
      </div>
      <ul className="space-y-1.5 px-4 py-3">
        {points.map(([Icon, f, e]) => <li key={f} className="flex items-center gap-2 text-[12.5px]"><Icon className="size-4 shrink-0 text-[#2a52a8] dark:text-sky-300" />{fr ? f : e}</li>)}
      </ul>
      <div className="px-4 pb-4">
        <a href={SITE} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}
          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-foreground text-[12.5px] font-semibold text-background transition hover:opacity-90">
          {fr ? "Visiter le site" : "Visit the site"}<ArrowUpRight className="size-4" />
        </a>
      </div>
    </PopoverContent>
  </Popover>;
}
