import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

// First-visit tutorial of the dashboard. After the 3-question onboarding (/bienvenue) the browser keeps
// technova-tour-pending; the tour starts once the chat home is shown: the page is dimmed except
// the feature described, an arrow points at it and a card underneath (or above) says what it is and what to do.
// Steps whose element is not on screen (phone menu closed, plan without the button…) are skipped. « Passer » or
// the last step stores technova-tour-done. The « Revoir le tutoriel » button next to the profile (and the account
// menu) replays it at any time through startTour(). Both keys are listed on /cookies.

export const TOUR_PENDING = "technova-tour-pending";
export const TOUR_DONE = "technova-tour-done";
const START_EVENT = "technova-tour-start";

/** Replays the tutorial (opens the chat home first). */
export function startTour() { try { window.dispatchEvent(new Event(START_EVENT)); } catch { /* not in a browser */ } }
/** Called when the onboarding is finished: the tour starts on the next dashboard page. */
export function queueTour() { try { localStorage.setItem(TOUR_PENDING, "1"); } catch { /* storage blocked */ } }

type Step = { target: string; fr: [string, string]; en: [string, string] };
const STEPS: Step[] = [
  { target: "new-chat", fr: ["Nouvelle conversation", "Cliquez ici pour commencer une discussion vierge. Vos conversations restent privées et se retrouvent dans l'historique, juste en dessous."], en: ["New conversation", "Click here to start a fresh chat. Your conversations stay private and are listed in the history below."] },
  { target: "composer", fr: ["Écrivez votre demande", "Posez une question, demandez un texte, une image, une musique, une vidéo ou un fichier PowerPoint, Word ou Excel. Joignez des documents ou dictez à la voix, puis envoyez."], en: ["Type your request", "Ask a question, request a text, an image, a song, a video or a PowerPoint, Word or Excel file. Attach documents or dictate, then send."] },
  { target: "mode", fr: ["Chat ou Créer", "« Chat » pour discuter et créer des médias. « Créer » construit un vrai site web : TechNova pose quelques questions, propose un plan, puis le réalise."], en: ["Chat or Create", "« Chat » to talk and create media. « Create » builds a real website: TechNova asks a few questions, proposes a plan, then builds it."] },
  { target: "tier", fr: ["Le mode de réponse", "Éclair est rapide et économique, Équilibré plus approfondi, Expert pour les gros travaux. TechNova Smart choisit le bon mode pour chaque message. Le prix en crédits est affiché dans le menu."], en: ["The answer mode", "Éclair is fast and cheap, Équilibré goes deeper, Expert is for heavy work. TechNova Smart picks the right mode per message. The credit price is shown in the menu."] },
  { target: "starters", fr: ["Les outils en un clic", "Créativité (présentations, CV, affiches), Analyse de données (tableur), musique, vidéo, humaniser un texte, résumé d'un audio… Chaque bouton ouvre un assistant guidé."], en: ["One-click tools", "Créativité (decks, CVs, posters), data analysis (spreadsheet), music, video, humanize a text, audio summary… Each button opens a guided assistant."] },
  { target: "credits", fr: ["Vos crédits", "C'est votre solde. Chaque message, image, musique, vidéo ou site consomme des crédits selon son prix. Cliquez ici pour voir les tarifs et recharger."], en: ["Your credits", "This is your balance. Each message, image, song, video or site uses credits at its price. Click here to see prices and top up."] },
  { target: "upgrade", fr: ["Plus de fonctions", "Les forfaits supérieurs ouvrent le mode Expert, les modèles phares, les agents, les vidéos et la publication de sites. Sans abonnement obligatoire."], en: ["More features", "Higher plans open Expert mode, flagship models, agents, videos and site publishing. No subscription required."] },
  { target: "nav-create", fr: ["Créer", "Vos projets, Créativité (présentations, CV, flyers…), le Tableur, Apprendre (quiz, fiches, cours) et les Templates prêts à l'emploi."], en: ["Create", "Your projects, Créativité (decks, CVs, flyers…), the spreadsheet, Learn (quizzes, flashcards, courses) and ready-made Templates."] },
  { target: "nav-automate", fr: ["Automatiser", "Créez vos agents IA, installez des plugins et ajoutez vos documents dans les bases de connaissances pour des réponses basées sur vos fichiers."], en: ["Automate", "Build your AI agents, install plugins and add documents to knowledge bases for answers based on your files."] },
  { target: "learning", fr: ["TechNova Learning", "Envie d'aller plus loin ? Notre école en ligne propose des formations au numérique et à l'IA."], en: ["TechNova Learning", "Want to go further? Our online school offers digital and AI training."] },
  { target: "profile", fr: ["Votre compte", "Paramètres, thèmes, boîte de réception, parrainage, factures, aide… Tout se trouve ici, en cliquant sur votre profil."], en: ["Your account", "Settings, themes, inbox, referrals, billing, help… Everything is here, by clicking your profile."] },
  { target: "tour-replay", fr: ["Revoir ce tutoriel", "Vous avez oublié quelque chose ? Cliquez ici à tout moment pour revoir cette visite guidée."], en: ["Replay this tour", "Forgot something? Click here at any time to see this guided tour again."] },
];

const visible = (el: Element | null): el is HTMLElement => {
  if (!(el instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth && getComputedStyle(el).visibility !== "hidden";
};
const find = (target: string) => [...document.querySelectorAll(`[data-tour="${target}"]`)].find(visible) ?? null;

export function GuidedTour({ lang }: { lang: "fr" | "en" }) {
  const fr = lang === "fr";
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [on, setOn] = useState(false);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);

  const begin = useCallback(() => {
    if (path !== "/dashboard/chat") void navigate({ to: "/dashboard/chat" });
    // Let the chat home render, then keep only the steps whose element is on screen.
    window.setTimeout(() => {
      const list = STEPS.filter((s) => find(s.target));
      if (!list.length) return;
      setSteps(list); setI(0); setOn(true);
    }, 900);
  }, [navigate, path]);

  // The replay button always uses the current page (a stale one would skip the move to the chat home).
  const beginRef = useRef(begin); beginRef.current = begin;
  useEffect(() => {
    const onStart = () => beginRef.current();
    window.addEventListener(START_EVENT, onStart);
    return () => window.removeEventListener(START_EVENT, onStart);
  }, []);
  // After the onboarding: start once the chat home is shown (someone sent to a pack purchase is not pulled away).
  useEffect(() => {
    if (path !== "/dashboard/chat") return;
    let pending = false;
    try { pending = localStorage.getItem(TOUR_PENDING) === "1"; } catch { /* storage blocked */ }
    if (pending) { try { localStorage.removeItem(TOUR_PENDING); } catch { /* ignore */ } beginRef.current(); }
  }, [path]);

  const step = on ? steps[i] : undefined;
  // Follow the element: scroll it into view, then measure it every frame (menus slide, panels resize, pages
  // scroll), so the clear window always sits exactly on it.
  useLayoutEffect(() => {
    if (!step) return;
    const el = find(step.target);
    if (!el) { setBox(null); return; }
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
    let raf = 0, last = "";
    const tick = () => {
      const e = find(step.target);
      const r = e?.getBoundingClientRect() ?? null;
      const key = r ? `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}` : "";
      if (key !== last) { last = key; setBox(r); }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [step]);

  const close = useCallback(() => { setOn(false); try { localStorage.setItem(TOUR_DONE, "1"); localStorage.removeItem(TOUR_PENDING); } catch { /* ignore */ } }, []);
  const next = useCallback(() => { if (i + 1 >= steps.length) close(); else setI(i + 1); }, [i, steps.length, close]);
  const prev = useCallback(() => setI((v) => Math.max(0, v - 1)), []);
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [on, next, prev, close]);

  if (!on || !step || typeof document === "undefined") return null;
  const [title, text] = step[lang];
  const vw = window.innerWidth, vh = window.innerHeight;
  const pad = 6;
  const hole = box ? { x: box.left - pad, y: box.top - pad, w: box.width + pad * 2, h: box.height + pad * 2 } : null;
  const cardW = Math.min(340, vw - 24);
  // The card goes under the element when there is room, otherwise above it; the arrow points from the card to it.
  const below = !hole || hole.y + hole.h + 210 < vh;
  const cx = hole ? hole.x + hole.w / 2 : vw / 2;
  const left = Math.min(Math.max(12, cx - cardW / 2), vw - cardW - 12);
  const top = !hole ? vh / 2 - 100 : below ? hole.y + hole.h + 46 : Math.max(12, hole.y - 46 - 190);
  const arrowX = Math.min(Math.max(left + 24, cx), left + cardW - 24);

  return createPortal(<div className="fixed inset-0" style={{ zIndex: 2147483000 }} role="dialog" aria-modal="true" aria-label={fr ? "Visite guidée" : "Guided tour"}>
    {/* A light veil around the element (four bands, so the element itself is never covered): the page stays readable,
        only a little darker, and the feature described stands out in a glowing frame. Clicks outside the card do nothing. */}
    {hole ? <>
      <div className="tour-veil absolute left-0 right-0 top-0" style={{ height: Math.max(0, hole.y) }} />
      <div className="tour-veil absolute bottom-0 left-0 right-0" style={{ top: hole.y + hole.h }} />
      <div className="tour-veil absolute left-0" style={{ top: hole.y, height: hole.h, width: Math.max(0, hole.x) }} />
      <div className="tour-veil absolute right-0" style={{ top: hole.y, height: hole.h, left: hole.x + hole.w }} />
      <div className="tour-frame pointer-events-none absolute rounded-xl" style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h }} />
    </> : <div className="tour-veil absolute inset-0" />}
    <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
    {hole && <svg className="tour-arrow pointer-events-none absolute" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"
      style={{ left: arrowX - 20, top: below ? hole.y + hole.h + 4 : hole.y - 44, transform: below ? undefined : "rotate(180deg)" }}>
      <path d="M20 36 V8 M9 18 L20 6 L31 18" fill="none" stroke="#1d4ed8" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" opacity=".35" />
      <path d="M20 36 V8 M9 18 L20 6 L31 18" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>}
    <div className="tour-card absolute rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-2xl" style={{ left, top, width: cardW }}>
      <button type="button" onClick={close} aria-label={fr ? "Fermer la visite" : "Close the tour"} className="absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-secondary"><X className="size-4" /></button>
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#2563eb] dark:text-sky-300">{fr ? "Étape" : "Step"} {i + 1} / {steps.length}</p>
      <h3 className="mt-1 pr-6 text-[15px] font-semibold">{title}</h3>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-foreground/80">{text}</p>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={close} className="text-[12px] font-medium text-muted-foreground underline-offset-2 hover:underline">{fr ? "Passer" : "Skip"}</button>
        <span className="flex-1" />
        {i > 0 && <button type="button" onClick={prev} className="inline-flex h-8 items-center gap-1 rounded-full border border-border px-3 text-[12px] font-medium hover:bg-secondary"><ArrowLeft className="size-3.5" />{fr ? "Précédent" : "Back"}</button>}
        <button type="button" autoFocus onClick={next} className="inline-flex h-8 items-center gap-1 rounded-full bg-foreground px-3.5 text-[12px] font-semibold text-background hover:opacity-90">{i + 1 >= steps.length ? (fr ? "Terminer" : "Finish") : (fr ? "Suivant" : "Next")}{i + 1 < steps.length && <ArrowRight className="size-3.5" />}</button>
      </div>
      <div className="mt-3 flex justify-center gap-1">{steps.map((s, k) => <span key={s.target} className={`h-1.5 rounded-full transition-all ${k === i ? "w-4 bg-foreground" : "w-1.5 bg-border"}`} />)}</div>
    </div>
  </div>, document.body);
}
