import { PENDING_PACK_KEY } from "@/lib/public-pricing";
import { NoCommitment } from "@/components/site/NoCommitment";
import { confirmDialog } from "@/components/ConfirmHost";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Activity, ArrowUpRight, Boxes, Check, Coins, Copy, Database, Gauge, KeyRound, Lock, MessageSquare, Plus, Sparkles, Trash2, Unlink, Zap } from "lucide-react";
import { Flag } from "@/components/site/Flag";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { createApiKey } from "@/lib/api-keys.functions";
import { requestAccountDeletion } from "@/lib/account.functions";
import {
  completeSupabaseConnect,
  disconnectSupabase,
  getSupabaseConnection,
  listSupabaseProjects,
  selectSupabaseProject,
  startSupabaseConnect,
} from "@/lib/supabase-oauth.functions";
import { chatTierCredits, chatTierIds, chatTiers, EXPERT_MIN_TIER, type ChatTier } from "@/lib/chat-modes";
import { mediaTiers, type MediaTier } from "@/lib/media-models";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBolt, faBrain, faFilm, faImage, faMusic, faScaleBalanced } from "@fortawesome/free-solid-svg-icons";
import { featureMinTier, upgradeFeatureOf, upgradeSentence } from "@/lib/plans";
import { usePlanTier } from "@/lib/plan-client";
import { savePref } from "@/lib/consent";
import { formatFromXof, rateFor, useGeoPrice } from "@/lib/geo-price-client";
import { checkPayment, getPaymentMode } from "@/lib/payments.functions";
import { useDashboard } from "./dashboard-context";
import { PaymentSuccess } from "./PaymentSuccess";
import { PaymentCheckout } from "./PaymentCheckout";
import supabaseLogo from "@/assets/supabase-logo.svg";
import "@/lib/fontawesome";
import { monthlyCopy, packCopy } from "@/lib/public-pricing";
import { PricingBar } from "@/components/site/PricingContent";

const copy = {
  fr: {
    modelsTitle: "Modes", modelsSub: "Trois modes de réponse et des créations à prix fixe, en crédits TechNova.", input: "Entrée", output: "Sortie", chat: "Discuter", soon: "Bientôt disponible", free: "Gratuit",
    creditsTitle: "Tarifs et crédits", creditsSub: "Rechargez et suivez votre solde de crédits.", balance: "Solde", credits: "crédits Technova", remaining: "de votre solde restant", currency: "Devise", buy: "Acheter des crédits", popular: "Populaire", bonus: "bonus", activity: "Activité récente", noActivity: "Aucune activité pour le moment.", included: "Offert à l'inscription",
    payNotice: "Paiement sécurisé par Technova PAY : Mobile Money (Orange, Wave, MTN, Moov) et carte bancaire.", testMode: "Mode test actif : aucun paiement réel n'est encaissé.", testBlocked: "Paiement de test refusé : le site est en production. Aucun crédit n'a été ajouté.",
    redirecting: "Redirection…", paySuccess: "Paiement confirmé : vos crédits Technova sont ajoutés.", payPending: "Paiement en attente de confirmation. Vos crédits seront ajoutés dès validation.", payCancelled: "Paiement annulé.", payError: "Le paiement n'a pas pu démarrer. Réessayez.",
    apiTitle: "Clés API", apiSub: "Créez et gérez les clés utilisées pour appeler l'API TechNova.", keyName: "Nom de la clé", newKey: "Nouvelle clé", keysActive: "Vos clés sont actives : chaque appel API débite votre solde de crédits TechNova.", noKeys: "Aucune clé API pour l'instant.", created: "Créée le", revoke: "Révoquer", revokeConfirm: "Révoquer cette clé ? Les applications qui l'utilisent cesseront de fonctionner.", copyOnce: "Copiez cette clé maintenant : elle ne sera plus jamais affichée.", copied: "Copié", done: "J'ai copié la clé",
    usageTitle: "Utilisation & consommation", usageSub: "Suivez vos tokens, crédits et coûts par modèle.", tokens: "Tokens utilisés", requests: "requêtes IA", charged: "Crédits débités", chargedSub: "crédits TechNova utilisés", cost: "Coût équivalent", costSub: "valeur consommée", latency: "Latence moyenne", latencySub: "temps de réponse moyen", daily: "Activité quotidienne (tokens)", byModel: "Utilisation par modèle", log: "Journal détaillé des requêtes", noUsage: "Aucune consommation enregistrée.", model: "Modèle", date: "Date",
    billingTitle: "Facturation", billingSub: "Moyens de paiement et historique de votre compte.", payWay: "Payez comme vous voulez",
    settingsTitle: "Paramètres", fullName: "Nom complet", save: "Enregistrer", saved: "Profil enregistré", choosePlan: "Choisir une formule", language: "Langue", theme: "Thème", light: "Clair", dark: "Sombre",
    welcome: "Bonus de bienvenue", purchase: "Achat de crédits", usage: "Utilisation",
    supaTitle: "Supabase", supaSub: "Votre compte de base de données externe.",
    supaConnect: "Connecter Supabase", supaWait: "En attente de votre autorisation…", supaConnected: "Compte connecté", supaProject: "Projet sélectionné", supaNoProject: "Aucun projet sélectionné", supaLoad: "Choisir un projet", supaDisconnect: "Déconnecter",
    supaConfirm: "Déconnecter Supabase ? Le Studio ne pourra plus exécuter de SQL chez vous.", supaNotReady: "La connexion Supabase n'est pas encore activée sur ce serveur.", supaPopup: "Autorisez les fenêtres pop-up pour connecter Supabase.", supaFailed: "La connexion a échoué. Réessayez.", supaDone: "Supabase est connecté.",
    supaNote: "La connexion est sécurisée. Le SQL du Studio n'est pas encore envoyé automatiquement : vous pouvez l'examiner et le copier après génération.",
    confirmPack: "Confirmez votre achat", oneTime: "Paiement unique, sans abonnement obligatoire.", confirmPay: "Payer maintenant", cancel: "Annuler",
  },
  en: {
    modelsTitle: "Modes", modelsSub: "Three answer modes and fixed-price creations, in TechNova credits.", input: "Input", output: "Output", chat: "Chat", soon: "Coming soon", free: "Free",
    creditsTitle: "Pricing & credits", creditsSub: "Top up and track your credit balance.", balance: "Balance", credits: "Technova credits", remaining: "of your credit balance remaining", currency: "Currency", buy: "Buy credits", popular: "Popular", bonus: "bonus", activity: "Recent activity", noActivity: "No activity yet.", included: "Included at sign-up",
    payNotice: "Secure payment by Technova PAY: Mobile Money (Orange, Wave, MTN, Moov) and card.", testMode: "Test mode: no real payment is collected.", testBlocked: "Test payment refused: the site is in production. No credits were added.",
    redirecting: "Redirecting…", paySuccess: "Payment confirmed: your Technova credits were added.", payPending: "Payment awaiting confirmation. Credits will be added once validated.", payCancelled: "Payment cancelled.", payError: "Payment could not start. Please try again.",
    apiTitle: "API Keys", apiSub: "Create and manage the keys used to call the TechNova API.", keyName: "Key name", newKey: "New key", keysActive: "Your keys are active: every API call debits your TechNova credit balance.", noKeys: "No API keys yet.", created: "Created", revoke: "Revoke", revokeConfirm: "Revoke this key? Apps using it will stop working.", copyOnce: "Copy this key now: it will never be shown again.", copied: "Copied", done: "I copied the key",
    usageTitle: "AI Usage & Consumption", usageSub: "Monitor your tokens, credits and costs per model.", tokens: "Total tokens used", requests: "AI requests", charged: "Credits charged", chargedSub: "TechNova credits used", cost: "Equivalent cost", costSub: "consumed value", latency: "Average latency", latencySub: "avg response time", daily: "Daily activity (tokens)", byModel: "Usage by AI model", log: "Detailed AI request log", noUsage: "No consumption logged yet.", model: "Model", date: "Date",
    billingTitle: "Billing", billingSub: "Payment methods and account history.", payWay: "Pay your way",
    settingsTitle: "Settings", fullName: "Full name", save: "Save", saved: "Profile saved", choosePlan: "Choose plan", language: "Language", theme: "Theme", light: "Light", dark: "Dark",
    welcome: "Welcome bonus", purchase: "Credit purchase", usage: "Usage",
    supaTitle: "Supabase", supaSub: "Your external database account.",
    supaConnect: "Connect Supabase", supaWait: "Waiting for your authorisation…", supaConnected: "Account connected", supaProject: "Selected project", supaNoProject: "No project selected", supaLoad: "Choose a project", supaDisconnect: "Disconnect",
    supaConfirm: "Disconnect Supabase? The Studio will no longer be able to run SQL there.", supaNotReady: "Supabase sign-in is not enabled on this server yet.", supaPopup: "Allow pop-ups to connect Supabase.", supaFailed: "Connection failed. Please try again.", supaDone: "Supabase is connected.",
    supaNote: "Your connection is secure. Studio SQL is not sent automatically yet: you can review and copy it after generation.",
    confirmPack: "Confirm your purchase", oneTime: "One-time payment, no subscription required.", confirmPay: "Pay now", cancel: "Cancel",
  },
};

function useCopy() { const { lang } = useDashboard(); return copy[lang]; }
const card = "rounded-2xl border border-border bg-card p-5 shadow-sm";
const eyebrow = "text-[10.5px] font-semibold tracking-[0.16em] text-muted-foreground";

function PageHead({ title, sub }: { title: string; sub: string }) {
  return <div className="mb-6"><h1 className="font-display text-[26px] font-semibold leading-tight">{title}</h1><p className="mt-1 text-[13px] text-muted-foreground">{sub}</p></div>;
}

/**
 * Display currency: the visitor's own currency by default (geopricing), with FCFA, USD and EUR as alternatives.
 * Packs are always billed in FCFA; other currencies are indicative ("≈" for daily market rates).
 */
function useCurrency() {
  const geo = useGeoPrice();
  const [choice, setChoice] = useState<string | null>(null);
  useEffect(() => {
    try { const v = localStorage.getItem("technova-currency"); setChoice(v === "FCFA" ? "XOF" : v); } catch { /* storage blocked */ }
  }, []);
  const local = geo.currency === "XAF" ? "XOF" : geo.currency;
  const options = [...new Set([local, "XOF", "USD", "EUR"])].filter((code) => rateFor(geo, code));
  const currency = choice && options.includes(choice) ? choice : local;
  const rate = rateFor(geo, currency);
  const setCurrency = (v: string) => { setChoice(v); savePref("technova-currency", v); };
  const format = (xof: number) => formatFromXof(xof, currency, rate, "fr-FR");
  return { currency, setCurrency, options, format, approx: !!rate?.approx };
}

type Tx = Tables<"credit_transactions">;
function useLedger() {
  const [rows, setRows] = useState<Tx[]>([]); const [loaded, setLoaded] = useState(false);
  const load = useCallback(async () => {
    await supabase.rpc("claim_welcome_bonus");
    const { data } = await supabase.from("credit_transactions").select("*").order("created_at", { ascending: false }).limit(200);
    setRows(data ?? []); setLoaded(true);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const balance = rows.reduce((s, r) => s + r.amount, 0);
  const totalIn = rows.filter(r => r.amount > 0).reduce((s, r) => s + r.amount, 0);
  return { rows, balance, totalIn, loaded };
}

function CurrencySwitch({ currency, setCurrency, options }: ReturnType<typeof useCurrency>) {
  return <div className="inline-flex flex-wrap rounded-full border border-border bg-background p-1">{options.map(c => <button key={c} type="button" onClick={() => setCurrency(c)} className={`h-8 rounded-full px-4 text-[12px] font-semibold transition-colors ${currency === c ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}>{c === "XOF" ? "FCFA" : c}</button>)}</div>;
}

function ActivityList({ rows }: { rows: Tx[] }) {
  const c = useCopy();
  const label = (r: Tx) => r.kind === "welcome" ? c.welcome : r.kind === "purchase" ? c.purchase : r.kind === "admin_transfer" ? r.label : `${c.usage} · ${r.label}`;
  return <div className={card}><p className={eyebrow}>{c.activity.toUpperCase()}</p><div className="mt-3 divide-y divide-border">{rows.slice(0, 12).map(r => <div key={r.id} className="flex items-center justify-between py-3"><div><p className="text-[13px] font-medium">{label(r)}</p><p className="text-[11px] text-muted-foreground">{new Date(r.created_at).toLocaleString()}</p></div><span className={`font-mono text-[12px] ${r.amount > 0 ? "text-primary" : "text-muted-foreground"}`}>{r.amount > 0 ? "+" : ""}{r.amount.toLocaleString()}</span></div>)}{rows.length === 0 && <p className="py-6 text-center text-[12px] text-muted-foreground">{c.noActivity}</p>}</div></div>;
}

function BalanceCard({ balance, totalIn, children }: { balance: number; totalIn: number; children?: React.ReactNode }) {
  const c = useCopy(); const pct = totalIn > 0 ? Math.max(0, Math.min(100, Math.round((balance / totalIn) * 100))) : 0;
  return <div className={card}><p className={eyebrow}>{c.balance.toUpperCase()}</p><p className="mt-2 font-display text-[32px] font-semibold leading-none">{balance.toLocaleString()} <span className="text-[14px] font-normal text-muted-foreground">{c.credits}</span></p>{children ?? <><div className="mt-5 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${pct}%` }} /></div><p className="mt-2 text-[11.5px] text-muted-foreground">{pct}% {c.remaining}</p></>}</div>;
}

const modeIcons = { eclair: faBolt, equilibre: faScaleBalanced, expert: faBrain } as const;

/** The three chat modes and the fixed-price creations (engines are never shown). */
export function ModelsPage() {
  const c = useCopy(); const navigate = useNavigate(); const { lang } = useDashboard(); const fr = lang === "fr"; const plan = usePlanTier() ?? 0;
  function open(tier: ChatTier) { savePref("technova-workspace-tier", tier); savePref("technova-workspace-mode", "chat"); void navigate({ to: "/dashboard/chat" }); }
  const cr = (n: number) => `${n.toLocaleString(fr ? "fr-FR" : "en-US")} ${fr ? "crédits" : "credits"}`;
  return <div><div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="font-display text-[26px] font-semibold leading-tight">{c.modelsTitle}</h1><p className="mt-1 text-[13px] text-muted-foreground">{c.modelsSub}</p></div>
      {/* The public catalogue lists every model, with the ones behind each mode tagged. */}
      <a href="/modeles" target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-[12.5px] font-semibold text-background transition hover:opacity-90"><Boxes className="size-4" />{fr ? "Voir tous les modèles" : "See all models"}<ArrowUpRight className="size-3.5" /></a></div>
    <div className="grid gap-4 md:grid-cols-3">{chatTierIds.map(id => { const t = chatTiers[id]; const locked = id === "expert" && plan < EXPERT_MIN_TIER; return <div key={id} className={`${card} flex flex-col`}>
      <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-full bg-secondary text-foreground" aria-hidden="true"><FontAwesomeIcon icon={modeIcons[id]} fixedWidth className="size-4" /></span><div className="min-w-0"><p className="text-[15px] font-semibold">{fr ? t.fr : t.en}</p><p className="text-[11.5px] text-muted-foreground">{fr ? t.hintFr : t.hintEn}</p></div></div>
      <div className="mt-4 grid grid-cols-2 border-t border-border pt-4 text-[12px]"><div><p className="text-muted-foreground">{fr ? "Par message" : "Per message"}</p><p className="mt-0.5 font-medium">{cr(chatTierCredits(id, false, plan))}</p></div><div><p className="text-muted-foreground">{fr ? "Avec un fichier" : "With a file"}</p><p className="mt-0.5 font-medium">{cr(chatTierCredits(id, true, plan))}</p></div></div>
      {id === "expert" && <p className="mt-3 text-[11px] text-muted-foreground">{fr ? "Avec le forfait Pro, le même bouton utilise un moteur plus puissant (60 crédits, 65 avec fichier)." : "With the Pro plan, the same button uses a stronger engine (60 credits, 65 with a file)."}</p>}
      <Button variant="outline" disabled={locked} className="mt-auto h-9 w-full rounded-full text-[12.5px] [&]:mt-4" onClick={() => open(id)}><MessageSquare className="size-4" />{locked ? (fr ? "À partir du forfait Creator" : "From the Creator plan") : c.chat}</Button>
    </div>; })}</div>
    <p className="mt-3 text-[11.5px] text-muted-foreground">{fr ? "Un échange très long (longue conversation, gros document) peut coûter un peu plus que ce prix de base." : "A very long exchange (long conversation, large document) can cost a little more than this base price."}</p>
    <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{(Object.keys(mediaTiers) as MediaTier[]).map(k => <div key={k} className={card}><p className="flex items-center gap-2 text-[13px] font-semibold"><FontAwesomeIcon icon={k.startsWith("image") ? faImage : k.startsWith("video") ? faFilm : faMusic} fixedWidth aria-hidden className="size-3.5 text-muted-foreground" />{fr ? mediaTiers[k].fr : mediaTiers[k].en}</p><p className="mt-1 text-[12px] text-muted-foreground">{cr(mediaTiers[k].credits)}{k.startsWith("video") ? (fr ? " · 5 s, puis au prorata jusqu'à 15 s" : " · 5 s, then pro rata up to 15 s") : ""}</p></div>)}</div>
    <p className="mt-3 text-[11.5px] text-muted-foreground">{fr ? "Dans le chat, demandez « génère une image… », « une vidéo… » ou « une musique… ». Les images sont toujours en HD ; pour une vidéo, ajoutez « qualité » pour la version supérieure. Une création qui échoue est remboursée." : "In the chat, ask “generate an image…”, “a video…” or “a song…”. Images are always HD; for a video, add “quality” for the higher version. A failed creation is refunded."}</p>
  </div>;
}

/** The monthly formula in progress: until when, and a renew button (no automatic charge). */
function MonthlyStatus({ lang, onRenew }: { lang: "fr" | "en"; onRenew: (slug: string) => void }) {
  const [plan, setPlan] = useState<{ slug: string; ends_at: string } | null>(null);
  useEffect(() => { void supabase.rpc("my_monthly_plan").then(({ data }) => setPlan(data?.[0] ?? null)); }, []);
  if (!plan) return null;
  const end = new Date(plan.ends_at);
  const days = Math.ceil((end.getTime() - Date.now()) / 86_400_000);
  const name = ({ "mensuel-pro": "Mensuel Pro", "mensuel-plus": "Mensuel Plus", team: "TechNova Team", entreprise: "TechNova Entreprise" } as Record<string, string>)[plan.slug] ?? plan.slug;
  const active = days > 0;
  const date = end.toLocaleDateString(lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric" });
  return <div className={`${card} flex flex-col gap-3 sm:flex-row sm:items-center ${active && days > 5 ? "" : "border-amber-500/50 ring-1 ring-amber-500/25"}`}>
    <div className="min-w-0 flex-1">
      <p className="text-[13.5px] font-semibold">{active ? (lang === "en" ? `${name} active until ${date}` : `${name} active jusqu'au ${date}`) : (lang === "en" ? `${name} ended on ${date}` : `${name} terminée le ${date}`)}</p>
      <p className="mt-0.5 text-[12px] text-muted-foreground">{active ? (lang === "en" ? `${days} day(s) left. This month's unused credits go back to zero on that date; renewing starts a new month at once with a fresh balance.` : `Encore ${days} jour(s). Les crédits du mois non utilisés repartent à zéro à cette date ; renouveler démarre aussitôt un nouveau mois avec un solde neuf.`) : (lang === "en" ? "Renew to get this month's credits; nothing is charged automatically." : "Renouvelez pour recevoir les crédits du mois ; rien n'est prélevé automatiquement.")}</p>
    </div>
    <Button className="h-9 shrink-0 rounded-full text-[12.5px]" onClick={() => onRenew(plan.slug)}>{lang === "en" ? "Renew" : "Renouveler"}</Button>
  </div>;
}

function Packs({ cur }: { cur: ReturnType<typeof useCurrency> }) {
  const c = useCopy(); const { lang } = useDashboard(); const check = useServerFn(checkPayment);
  const [packs, setPacks] = useState<Tables<"credit_packs">[]>([]);
  // Confirmed payment: celebrate, then reload so the balance and plan badge show the new pack.
  const [paid, setPaid] = useState<{ pack: string | null; credits: number | null } | null>(null);
  useEffect(() => { void supabase.from("credit_packs").select("*").eq("active", true).order("display_order").then(({ data }) => setPacks(data ?? [])); }, []);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search); const id = q.get("payment"); if (!id) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (q.get("cancelled")) { toast(c.payCancelled); return; }
    void check({ data: { id } }).then(r => { if (r.status === "success") setPaid({ pack: r.pack, credits: r.credits }); else if (r.status === "test_blocked") toast.error(c.testBlocked); else toast(c.payPending); }).catch(() => toast.error(c.payError));
  }, [check, c]);
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => { const s = localStorage.getItem(PENDING_PACK_KEY); if (s) { localStorage.removeItem(PENDING_PACK_KEY); setPending(s); } }, []);
  const pendingPack = packs.find(p => p.slug === pending);
  const unavailable = lang === "en" ? "This plan cannot be bought online yet. Please try again later or write to support@technovaihub.com." : "Ce forfait n'est pas encore disponible au paiement en ligne. Réessayez plus tard ou écrivez à support@technovaihub.com.";
  useEffect(() => { if (pending && packs.length && !pendingPack) { toast.error(unavailable); setPending(null); } }, [pending, packs, pendingPack, unavailable]);
  // Buying opens the checkout (card or Mobile Money); the server routes it to FeexPay or Nyole.
  const [checkout, setCheckout] = useState<Tables<"credit_packs"> | null>(null);
  const [mode, setMode] = useState<"once" | "monthly">("once");
  useEffect(() => { if (new URLSearchParams(window.location.search).get("formule") === "mensuelle") setMode("monthly"); }, []);
  const geo = useGeoPrice();
  function buy(slug: string) { const p = packs.find((x) => x.slug === slug); if (p) setCheckout(p); }
  return <div className="space-y-4"><PaymentCheckout pack={checkout} lang={lang === "en" ? "en" : "fr"} country={geo.country} onClose={() => setCheckout(null)} onPaid={(r) => { setCheckout(null); setPaid(r); }} /><PaymentSuccess open={!!paid} pack={paid?.pack ?? null} credits={paid?.credits ?? null} lang={lang === "en" ? "en" : "fr"} onClose={() => { setPaid(null); window.location.reload(); }} />{pendingPack && <div className={`${card} border-primary/60 ring-1 ring-primary/30`} role="region" aria-label={pendingPack.name}>
    <p className="text-[13.5px] font-semibold">{c.confirmPack}</p>
    <p className="mt-1 text-[13px]">{pendingPack.name} · {pendingPack.price_xof.toLocaleString("fr-FR")} FCFA → {pendingPack.credits.toLocaleString()} {c.credits}</p>
    <p className="mt-1 text-[11.5px] text-muted-foreground">{(pendingPack.metadata as { billing?: string } | null)?.billing === "monthly" ? (lang === "en" ? "Monthly plan: 30 days, credits reset at the end of the month, no automatic renewal." : "Formule mensuelle : 30 jours, crédits remis à zéro à la fin du mois, aucun renouvellement automatique.") : c.oneTime}</p>
    <div className="mt-3 flex gap-2"><Button className="h-9 rounded-full text-[12.5px]" onClick={() => buy(pendingPack.slug)}>{c.confirmPay}</Button><Button variant="ghost" className="h-9 rounded-full text-[12.5px]" onClick={() => setPending(null)}>{c.cancel}</Button></div>
  </div>}
  <MonthlyStatus lang={lang === "en" ? "en" : "fr"} onRenew={buy} />
  <div className="inline-flex rounded-full border border-border bg-card p-1" role="tablist">
    {(["once", "monthly"] as const).map((m) => <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition ${mode === m ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}>
      {m === "once" ? (lang === "en" ? "Packs · one-time" : "Packs · paiement unique") : (lang === "en" ? "Monthly plan" : "Formule mensuelle")}
    </button>)}
  </div>
  {mode === "monthly" && <NoCommitment lang={lang === "en" ? "en" : "fr"} compact />}
  <div className={`grid gap-4 sm:grid-cols-2 ${mode === "once" ? "xl:grid-cols-4" : "xl:grid-cols-2"}`}>{packs.filter((p) => (mode === "once" ? packCopy : monthlyCopy)[p.slug]).map(p => { const copy = (mode === "once" ? packCopy : monthlyCopy)[p.slug]?.[lang === "en" ? "en" : "fr"]; return <div key={p.id} className={`${card} flex flex-col ${p.featured ? "border-primary/60 ring-1 ring-primary/30" : ""}`}>
    <div className="flex items-center justify-between"><p className="text-[13.5px] font-semibold">{p.name}</p>{p.featured && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">{c.popular}</span>}</div>
    <p className="mt-2 font-display text-[24px] font-semibold">{cur.format(p.price_xof)}{mode === "monthly" && <span className="text-[13px] font-normal text-muted-foreground"> / {lang === "en" ? "month" : "mois"}</span>}</p>
    {cur.currency !== "XOF" && <p className="text-[11px] text-muted-foreground">{lang === "fr" ? "Facturé" : "Billed"} {p.price_xof.toLocaleString("fr-FR")} FCFA</p>}
    <p className="text-[12px] text-muted-foreground">{p.credits.toLocaleString()} {c.credits}</p>
    {copy && <p className="mt-2 text-[12px] text-muted-foreground">{copy.tagline}</p>}
    {copy && <ul className="mt-3 flex-1 space-y-2 text-[12.5px]">{copy.perks.map((perk) => perk.lead
      ? <li key={perk.text} className="font-semibold">{perk.text}</li>
      : <li key={perk.text} className="flex items-start gap-2"><FontAwesomeIcon icon={perk.icon} fixedWidth aria-hidden className={`mt-0.5 size-3.5 shrink-0 ${p.featured ? "text-primary" : "text-muted-foreground"}`} /><span>{perk.text}</span></li>)}</ul>}
    <Button variant={p.featured ? "default" : "outline"} className="mt-4 h-9 w-full rounded-full text-[12.5px]" onClick={() => buy(p.slug)}>{c.buy}</Button>
  </div>; })}</div><PricingBar lang={lang === "en" ? "en" : "fr"} onChooseOrg={(slug) => { const p = packs.find((x) => x.slug === slug); if (p) setCheckout(p); else toast.error(unavailable); }} /></div>;
}

export function CreditsPage() {
  const c = useCopy(); const cur = useCurrency(); const { rows, balance, totalIn } = useLedger();
  return <div className="space-y-4"><PageHead title={c.creditsTitle} sub={c.creditsSub} />
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]"><BalanceCard balance={balance} totalIn={totalIn} /><div className={card}><p className={eyebrow}>{c.currency.toUpperCase()}</p><div className="mt-4"><CurrencySwitch {...cur} /></div></div></div>
    <Packs cur={cur} /><ActivityList rows={rows} /></div>;
}

export function BillingPage() {
  const c = useCopy(); const { email } = useDashboard(); const cur = useCurrency(); const { rows, balance, totalIn } = useLedger();
  const [live, setLive] = useState(true);
  useEffect(() => { getPaymentMode().then((m) => setLive(m.live)).catch(() => setLive(true)); }, []);
  const methods = ["MTN MoMo", "Moov Money", "Orange Money", "Wave", "Visa", "Mastercard"];
  return <div className="space-y-4"><PageHead title={c.billingTitle} sub={c.billingSub} />
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]"><BalanceCard balance={balance} totalIn={totalIn}><p className="mt-3 text-[12px] text-muted-foreground">{email}</p></BalanceCard><div className={card}><p className={eyebrow}>{c.currency.toUpperCase()}</p><div className="mt-4"><CurrencySwitch {...cur} /></div></div></div>
    <div className={card}><p className={eyebrow}>{c.payWay.toUpperCase()}</p><div className="mt-4 flex flex-wrap gap-2">{methods.map(m => <span key={m} className="rounded-full border border-border px-3.5 py-1.5 text-[12px] text-muted-foreground">{m}</span>)}</div><p className="mt-4 text-[11.5px] text-muted-foreground">{c.payNotice}{!live && <strong className="block text-amber-600 dark:text-amber-400">{c.testMode}</strong>}</p><Button asChild className="mt-4 h-9 rounded-full text-[12.5px]"><Link to="/dashboard/credits"><Plus className="size-4" />{c.buy}</Link></Button></div>
    <ActivityList rows={rows} /></div>;
}

export function ApiKeysPage() {
  const c = useCopy(); const create = useServerFn(createApiKey); const { lang } = useDashboard(); const tier = usePlanTier(); const locked = tier !== null && tier < 3; const unknown = tier === null;
  const [keys, setKeys] = useState<Tables<"api_keys">[]>([]); const [name, setName] = useState(""); const [busy, setBusy] = useState(false); const [secret, setSecret] = useState(""); const [copied, setCopied] = useState(false);
  const load = useCallback(async () => { const { data } = await supabase.from("api_keys").select("*").order("created_at", { ascending: false }); setKeys(data ?? []); }, []);
  useEffect(() => { void load(); }, [load]);
  async function submit(e: React.FormEvent) { e.preventDefault(); if (!name.trim() || locked || unknown) return; setBusy(true); try { const r = await create({ data: { name } }); setSecret(r.secret); setName(""); setCopied(false); await load(); } catch (e) { const f = upgradeFeatureOf(e instanceof Error ? e.message : ""); toast.error(f ? upgradeSentence(f, lang !== "en") : "Error"); } finally { setBusy(false); } }
  async function revoke(id: string) { if (!(await confirmDialog({ title: c.revokeConfirm, tone: "danger", confirmLabel: c.revoke }))) return; await supabase.from("api_keys").delete().eq("id", id); await load(); }
  return <div className="space-y-4"><PageHead title={c.apiTitle} sub={c.apiSub} />
    {locked && <p className="rounded-xl border border-border bg-card px-4 py-3 text-[13px]">{upgradeSentence("api", lang !== "en")} <Link to="/dashboard/credits" className="font-medium text-primary hover:underline">{lang === "en" ? "See packs" : "Voir les packs"}</Link></p>}
    <div className={card}><form onSubmit={submit} className="flex gap-2"><Input value={name} onChange={e => setName(e.target.value)} maxLength={60} placeholder={c.keyName} aria-label={c.keyName} className="h-10 rounded-full bg-background px-4" /><Button type="submit" disabled={busy || locked || unknown || !name.trim()} className="h-10 shrink-0 rounded-full px-5"><Plus className="size-4" />{c.newKey}</Button></form>
      {secret ? <div className="mt-4 rounded-xl border border-primary/40 bg-secondary/60 p-4"><p className="text-[12px] font-medium">{c.copyOnce}</p><div className="mt-2 flex items-center gap-2"><code className="min-w-0 flex-1 truncate rounded-lg bg-background px-3 py-2 font-mono text-[12px]">{secret}</code><Button size="sm" variant="outline" className="rounded-full" onClick={() => { void navigator.clipboard.writeText(secret); setCopied(true); }}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? c.copied : ""}</Button></div><Button size="sm" variant="ghost" className="mt-2 rounded-full text-[12px]" onClick={() => setSecret("")}>{c.done}</Button></div>
      : <div className="mt-4 flex items-center gap-2 rounded-xl border border-border px-4 py-3 text-[12.5px] text-muted-foreground"><Check className="size-4 text-primary" />{c.keysActive}</div>}</div>
    {keys.length === 0 ? <p className="text-[12.5px] text-muted-foreground">{c.noKeys}</p> : <div className={`${card} divide-y divide-border p-0`}>{keys.map(k => <div key={k.id} className="flex items-center gap-3 px-5 py-4"><KeyRound className="size-4 text-muted-foreground" /><div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium">{k.name}</p><p className="font-mono text-[11px] text-muted-foreground">{k.prefix}••••••••</p></div><span className="hidden text-[11px] text-muted-foreground sm:block">{c.created} {new Date(k.created_at).toLocaleDateString()}</span><Button size="sm" variant="ghost" className="rounded-full text-destructive" onClick={() => void revoke(k.id)}><Trash2 className="size-4" />{c.revoke}</Button></div>)}</div>}
  </div>;
}

type SupaProject = { ref: string; name: string };

export function SupabaseCard() {
  const c = useCopy();
  const { lang } = useDashboard();
  const tier = usePlanTier();
  const supaLocked = tier !== null && tier < featureMinTier.supabase;
  const start = useServerFn(startSupabaseConnect);
  const complete = useServerFn(completeSupabaseConnect);
  const status = useServerFn(getSupabaseConnection);
  const loadProjects = useServerFn(listSupabaseProjects);
  const choose = useServerFn(selectSupabaseProject);
  const drop = useServerFn(disconnectSupabase);
  const [row, setRow] = useState({ connected: false, projectRef: "", projectName: "" });
  const [projects, setProjects] = useState<SupaProject[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await status({ data: {} });
      setRow({ connected: r.connected, projectRef: r.projectRef, projectName: r.projectName });
    } catch {
      /* signed out */
    }
  }, [status]);
  useEffect(() => { void load(); }, [load]);

  function wait(popup: Window) {
    return new Promise<{ ok: boolean; code?: string; error?: string }>(resolve => {
      const done = (v: { ok: boolean; code?: string; error?: string }) => {
        window.removeEventListener("message", onMsg);
        clearInterval(tick);
        clearTimeout(bomb);
        resolve(v);
      };
      const onMsg = (e: MessageEvent) => {
        if (e.origin !== window.location.origin || e.data?.type !== "technova-supabase-oauth") return;
        done({ ok: Boolean(e.data.ok), code: typeof e.data.code === "string" ? e.data.code : undefined, error: typeof e.data.error === "string" ? e.data.error : undefined });
      };
      const tick = setInterval(() => { if (popup.closed) done({ ok: false, error: "closed" }); }, 700);
      const bomb = setTimeout(() => done({ ok: false, error: "timeout" }), 300000);
      window.addEventListener("message", onMsg);
    });
  }

  async function connect() {
    const state = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    localStorage.setItem("technova-supabase-oauth-state", state);
    const popup = window.open("about:blank", "technova-supabase-oauth", "width=520,height=760");
    if (!popup) { localStorage.removeItem("technova-supabase-oauth-state"); toast.error(c.supaPopup); return; }
    setBusy(true);
    try {
      const r = await start({ data: { state } });
      if (!r.configured) { popup.close(); toast.error(c.supaNotReady); return; }
      popup.location.href = r.url;
      const res = await wait(popup);
      if (!res.ok || !res.code) { if (res.error !== "closed") toast.error(c.supaFailed); return; }
      const done = await complete({ data: { code: res.code } });
      setRow({ connected: true, projectRef: done.projectRef, projectName: done.projectName });
      setProjects(done.projects);
      toast.success(c.supaDone);
    } catch (e) {
      if (!popup.closed) popup.close();
      const feature = upgradeFeatureOf(e instanceof Error ? e.message : "");
      toast.error(feature ? upgradeSentence(feature, lang !== "en") : c.supaFailed);
    } finally {
      setBusy(false);
      localStorage.removeItem("technova-supabase-oauth-state");
    }
  }

  async function selectProject(ref: string) {
    setBusy(true);
    try {
      const r = await choose({ data: { ref } });
      setRow(v => ({ ...v, projectRef: r.projectRef, projectName: r.projectName }));
    } catch {
      toast.error(c.supaFailed);
    } finally {
      setBusy(false);
    }
  }

  async function pick() {
    setBusy(true);
    try {
      const r = await loadProjects({ data: {} });
      setProjects(r.projects);
      const first = r.projects[0];
      if (!r.projects.length) toast.error(c.supaNoProject);
      else if (!row.projectRef && r.projects.length === 1 && first) await selectProject(first.ref);
    } catch {
      toast.error(c.supaFailed);
    } finally {
      setBusy(false);
    }
  }

  async function forget() {
    if (!(await confirmDialog({ title: lang === "en" ? "Disconnect Supabase?" : "Déconnecter Supabase ?", description: c.supaConfirm.slice(c.supaConfirm.indexOf("?") + 1).trim(), tone: "danger", confirmLabel: lang === "en" ? "Disconnect" : "Déconnecter" }))) return;
    setBusy(true);
    try {
      await drop({ data: {} });
      setRow({ connected: false, projectRef: "", projectName: "" });
      setProjects(null);
    } catch {
      toast.error(c.supaFailed);
    } finally {
      setBusy(false);
    }
  }

  return <section className={`${card} p-5 sm:p-6`}>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-md border border-border bg-background"><img src={supabaseLogo} alt="" className="size-6" /></span><div><h2 className="font-display text-base font-semibold">Supabase</h2><p className="text-xs text-muted-foreground">{c.supaSub}</p></div></div>
      <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${row.connected ? "border-supabase/30 bg-supabase/10 text-supabase" : "border-border text-muted-foreground"}`}><span className={`size-1.5 rounded-full ${row.connected ? "bg-supabase" : "bg-muted-foreground"}`} />{row.connected ? c.supaConnected : c.supaConnect}</span>
    </div>
    {row.connected ? <div className="mt-6 grid gap-4 border-t border-border pt-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
      <div className="min-w-0"><label htmlFor="supa-project" className="text-xs font-semibold text-muted-foreground">{c.supaProject}</label>
        {projects && projects.length > 1 ? <select id="supa-project" value={row.projectRef} disabled={busy} onChange={e => { if (e.target.value) void selectProject(e.target.value); }} className="mt-2 h-10 w-full max-w-md rounded-md border border-border bg-background px-3 text-sm"><option value="">{c.supaNoProject}</option>{projects.map(p => <option key={p.ref} value={p.ref}>{p.name} · {p.ref}</option>)}</select>
          : <p className="mt-2 truncate text-sm font-medium">{row.projectName || c.supaNoProject}{row.projectRef && <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">{row.projectRef}</span>}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{projects === null && <Button size="sm" variant="outline" disabled={busy} onClick={() => void pick()}>{c.supaLoad}</Button>}
        <Button size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={() => void forget()}><Unlink className="size-4" />{c.supaDisconnect}</Button></div>
    </div> : <div className="mt-6 border-t border-border pt-5">{supaLocked
      ? <div className="flex flex-wrap items-center gap-3"><Button asChild className="h-9 px-5"><Link to="/dashboard/credits"><Lock className="size-4" />{lang === "en" ? "Upgrade to Pro" : "Passer au forfait Pro"}</Link></Button><span className="text-xs text-muted-foreground">{upgradeSentence("supabase", lang !== "en")}</span></div>
      : <Button className="h-9 px-5" disabled={busy || tier === null} onClick={() => void connect()}>{busy ? c.supaWait : c.supaConnect}</Button>}</div>}
    <p className="mt-5 text-xs leading-relaxed text-muted-foreground">{c.supaNote}</p>
  </section>;
}

/** "Supprimer mon compte": data kept 30 days (cancellable by signing in again), then deleted for good. */
function DeleteAccountCard() {
  const { lang } = useDashboard(); const fr = lang === "fr"; const navigate = useNavigate();
  const request = useServerFn(requestAccountDeletion);
  const [busy, setBusy] = useState(false);
  async function remove() {
    const ok = await confirmDialog({
      title: fr ? "Supprimer votre compte ?" : "Delete your account?",
      description: fr
        ? "Vous serez déconnecté. Vos conversations, apps, fichiers et crédits sont conservés 30 jours : reconnectez-vous avant la fin de ce délai pour annuler. Ensuite, tout est supprimé définitivement, crédits restants compris."
        : "You will be signed out. Your conversations, apps, files and credits are kept for 30 days: sign in again before then to cancel. After that, everything is deleted for good, remaining credits included.",
      tone: "danger",
      confirmLabel: fr ? "Supprimer mon compte" : "Delete my account",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const { purgeAfter } = await request();
      const date = new Date(purgeAfter).toLocaleDateString(fr ? "fr-FR" : "en-US", { day: "numeric", month: "long", year: "numeric" });
      toast.success(fr ? `Compte programmé pour suppression le ${date}.` : `Account scheduled for deletion on ${date}.`);
      await supabase.auth.signOut();
      void navigate({ to: "/" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }
  return <section className={`${card} border-destructive/30`}>
    <p className={`${eyebrow} text-destructive`}>{fr ? "ZONE SENSIBLE" : "DANGER ZONE"}</p>
    <h2 className="mt-2 text-[15px] font-semibold">{fr ? "Supprimer mon compte" : "Delete my account"}</h2>
    <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground">{fr ? "Vos données sont conservées 30 jours après la demande. Pendant ce délai, il suffit de vous reconnecter pour annuler. Passé ce délai, le compte et toutes ses données sont supprimés définitivement." : "Your data is kept for 30 days after the request. During that time, simply sign in again to cancel. After that, the account and all its data are deleted for good."}</p>
    <Button variant="destructive" disabled={busy} className="mt-4 h-9 rounded-full px-5" onClick={() => void remove()}><Trash2 className="size-4" />{fr ? "Supprimer mon compte" : "Delete my account"}</Button>
  </section>;
}

export function SettingsToolsPage() {
  const c = useCopy(); const { name, email, lang, setLang, theme, setTheme } = useDashboard(); const cur = useCurrency();
  const [value, setValue] = useState(name); const [busy, setBusy] = useState(false);
  useEffect(() => setValue(name), [name]);
  async function save(e: React.FormEvent) { e.preventDefault(); setBusy(true); const { data } = await supabase.auth.getUser(); if (data.user) { const { error } = await supabase.from("profiles").upsert({ id: data.user.id, display_name: value.trim().slice(0, 80) }); if (error) toast.error("Error"); else toast.success(c.saved); } setBusy(false); }
  const pill = (active: boolean) => `h-9 rounded-full px-4 text-[12px] font-semibold transition-colors ${active ? "bg-foreground text-background" : "border border-border text-muted-foreground hover:text-foreground"}`;
  return <div className="space-y-4"><PageHead title={c.settingsTitle} sub={email} />
    <div className="grid gap-4 lg:grid-cols-2">
      <form onSubmit={save} className={card}><p className={eyebrow}>{c.fullName.toUpperCase()}</p><Input value={value} onChange={e => setValue(e.target.value)} maxLength={80} className="mt-3 h-10 rounded-full bg-background px-4" aria-label={c.fullName} /><p className="mt-2 text-[11.5px] text-muted-foreground">{email}</p><div className="mt-4 flex flex-wrap gap-2"><Button type="submit" disabled={busy} className="h-9 rounded-full px-5">{c.save}</Button><Button asChild variant="outline" className="h-9 rounded-full px-5"><Link to="/dashboard/credits">{c.choosePlan}</Link></Button></div></form>
      <div className={`${card} space-y-5`}>
        <div><p className={eyebrow}>{c.currency.toUpperCase()}</p><div className="mt-3"><CurrencySwitch {...cur} /></div></div>
        <div><p className={eyebrow}>{c.language.toUpperCase()}</p><div className="mt-3 flex gap-2"><button type="button" className={pill(lang === "fr")} onClick={() => setLang("fr")} aria-label="Français" title="Français"><Flag code="fr" className="h-3.5 w-5" /></button><button type="button" className={pill(lang === "en")} onClick={() => setLang("en")} aria-label="English" title="English"><Flag code="en" className="h-3.5 w-5" /></button></div></div>
        <div><p className={eyebrow}>{c.theme.toUpperCase()}</p><div className="mt-3 flex gap-2"><button type="button" className={pill(theme === "light")} onClick={() => setTheme("light")}>{c.light}</button><button type="button" className={pill(theme === "dark")} onClick={() => setTheme("dark")}>{c.dark}</button></div></div>
      </div>
    </div>
    <EmailRemindersCard />
    <MemoryCard />
    <SupabaseCard />
    <DeleteAccountCard /></div>;
}

/** Chat memory (migration 0066, memory.server.ts): what TechNova remembers about the user across conversations,
 *  written by the server only; here it is shown, cleared, or switched off (profiles.chat_memory). */
function MemoryCard() {
  const { lang } = useDashboard(); const fr = lang !== "en";
  const [on, setOn] = useState<boolean | null>(null);
  const [content, setContent] = useState("");
  const load = useCallback(async () => {
    const { data } = await supabase.auth.getUser(); if (!data.user) return;
    const { data: row } = await supabase.from("profiles").select("chat_memory" as never).eq("id", data.user.id).maybeSingle();
    setOn((row as { chat_memory?: boolean } | null)?.chat_memory !== false);
    const { data: m } = await supabase.from("user_memories" as never).select("content").eq("owner_id", data.user.id).maybeSingle();
    setContent(((m as { content?: string } | null)?.content ?? "").trim());
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function toggle() {
    const { data } = await supabase.auth.getUser(); if (!data.user || on === null) return;
    const next = !on; setOn(next);
    const { error } = await supabase.from("profiles").update({ chat_memory: next } as never).eq("id", data.user.id);
    if (error) { setOn(!next); toast.error(fr ? "Enregistrement impossible." : "Could not save."); }
  }
  async function clear() {
    const ok = await confirmDialog({ title: fr ? "Effacer la mémoire ?" : "Erase the memory?", description: fr ? "TechNova oubliera tout ce qu'il a retenu sur vous. Vos conversations ne sont pas supprimées." : "TechNova will forget everything it remembered about you. Your conversations are not deleted.", confirmLabel: fr ? "Effacer" : "Erase", tone: "danger" });
    if (!ok) return;
    const { data } = await supabase.auth.getUser(); if (!data.user) return;
    const { error } = await supabase.from("user_memories" as never).delete().eq("owner_id", data.user.id);
    if (error) { toast.error(fr ? "Suppression impossible." : "Could not erase."); return; }
    setContent(""); toast.success(fr ? "Mémoire effacée." : "Memory erased.");
  }
  return <div className={`${card} space-y-3`}>
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className={eyebrow}>{fr ? "MÉMOIRE" : "MEMORY"}</p>
        <p className="mt-2 text-[13px] text-muted-foreground">{fr ? "TechNova retient ce que vous dites de vous (prénom, activité, pays, objectifs, style préféré) pour personnaliser ses réponses dans vos prochaines conversations. Jamais de mots de passe, de numéros ni de données sensibles. Inclus dans le prix des messages." : "TechNova remembers what you say about yourself (name, activity, country, goals, preferred style) to personalise its answers in your next conversations. Never passwords, numbers or sensitive data. Included in the message price."}</p>
      </div>
      <button type="button" role="switch" aria-checked={!!on} disabled={on === null} onClick={() => void toggle()} className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-foreground" : "bg-secondary"} disabled:opacity-50`}>
        <span className={`absolute top-1 size-5 rounded-full bg-background shadow transition-all ${on ? "left-6" : "left-1"}`} />
        <span className="sr-only">{fr ? "Mémoire des conversations" : "Conversation memory"}</span>
      </button>
    </div>
    <div className="rounded-xl border border-border bg-background/60 p-3">
      {content ? <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed">{content}</p>
        : <p className="text-[12.5px] text-muted-foreground">{fr ? "Rien pour l'instant. Parlez de vous dans le chat (« Je m'appelle… », « J'ai une boutique à Cotonou… ») ou dites « Souviens-toi que… »." : "Nothing yet. Talk about yourself in the chat (\"My name is…\", \"I run a shop in Lagos…\") or say \"Remember that…\"."}</p>}
    </div>
    {content && <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => void load()}>{fr ? "Actualiser" : "Refresh"}</Button>
      <Button type="button" variant="outline" size="sm" className="rounded-full text-destructive" onClick={() => void clear()}><Trash2 className="size-4" />{fr ? "Effacer la mémoire" : "Erase the memory"}</Button>
    </div>}
  </div>;
}

/** Reminder e-mails (migration 0059): on by default, switched off here or by the link in any reminder. */
function EmailRemindersCard() {
  const { lang } = useDashboard(); const fr = lang !== "en";
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: row } = await supabase.from("profiles").select("email_reminders" as never).eq("id", data.user.id).maybeSingle();
      const v = (row as { email_reminders?: boolean } | null)?.email_reminders;
      setOn(v !== false);
    });
  }, []);
  async function toggle() {
    const { data } = await supabase.auth.getUser(); if (!data.user || on === null) return;
    const next = !on; setOn(next);
    const { error } = await supabase.from("profiles").update({ email_reminders: next } as never).eq("id", data.user.id);
    if (error) { setOn(!next); toast.error(fr ? "Enregistrement impossible." : "Could not save."); }
  }
  return <div className={`${card} flex flex-col gap-3 sm:flex-row sm:items-center`}>
    <div className="min-w-0 flex-1">
      <p className={eyebrow}>{fr ? "RAPPELS PAR E-MAIL" : "E-MAIL REMINDERS"}</p>
      <p className="mt-2 text-[13px] text-muted-foreground">{fr ? "Fin de votre formule mensuelle, solde bas, crédits inutilisés : au plus quelques e-mails par mois, jamais de publicité." : "End of your monthly plan, low balance, unused credits: a few e-mails a month at most, never ads."}</p>
    </div>
    <button type="button" role="switch" aria-checked={!!on} disabled={on === null} onClick={() => void toggle()} className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-foreground" : "bg-secondary"} disabled:opacity-50`}>
      <span className={`absolute top-1 size-5 rounded-full bg-background shadow transition-all ${on ? "left-6" : "left-1"}`} />
      <span className="sr-only">{fr ? "Recevoir les rappels par e-mail" : "Receive e-mail reminders"}</span>
    </button>
  </div>;
}
