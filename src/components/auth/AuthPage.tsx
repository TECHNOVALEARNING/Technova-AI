import { useEffect, useState, type FormEvent } from "react";
import { afterSignInPath } from "@/lib/public-pricing";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Globe, LoaderCircle, MailCheck, RotateCw, Ticket } from "lucide-react";
import { Flag } from "@/components/site/Flag";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { content, type Lang } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { isPromoCode, keptPromoCode, savePromoCode } from "@/lib/referral";
import artifact from "@/assets/auth-artifact.jpg";

type Mode = "login" | "signup" | "forgot" | "reset";
type Field = "name" | "email" | "password" | "confirm";

function GoogleMark() {
  return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>;
}

// Sign-in hardening: messages never reveal whether an account exists, passwords need letters and digits,
// and repeated failed sign-ins pause the form (Supabase also limits attempts on its side).
const MAX_FAILED = 5;
const LOCK_MS = 60_000;
const strongEnough = (p: string) => p.length >= 8 && p.length <= 128 && /[A-Za-z]/.test(p) && /\d/.test(p);
/** 0–4: length, mixed case, digits, symbols. */
function strength(p: string) {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(4, s);
}
const secText = {
  fr: { wrong: "E-mail ou mot de passe incorrect.", tooMany: "Trop de tentatives. Patientez quelques minutes puis réessayez.", locked: (s: number) => `Trop d'essais : réessayez dans ${s} s.`, unconfirmed: "Confirmez d'abord votre adresse e-mail (lien reçu par e-mail).", weak: "Choisissez un mot de passe d'au moins 8 caractères avec des lettres et des chiffres.", levels: ["Trop faible", "Faible", "Correct", "Bon", "Excellent"],
    mailSend: "Nous n'avons pas pu vous envoyer l'e-mail de confirmation. Réessayez dans quelques minutes, ou continuez avec Google.",
    mailNotAllowed: "L'envoi de l'e-mail de confirmation n'est pas encore ouvert à cette adresse. Continuez avec Google en attendant, ou réessayez plus tard.",
    badEmail: "Cette adresse e-mail n'est pas acceptée. Vérifiez-la ou utilisez une autre adresse.",
    captcha: "La vérification anti-robot a échoué. Rechargez la page puis réessayez.",
    closed: "Les inscriptions par e-mail sont momentanément fermées. Continuez avec Google." },
  en: { wrong: "Wrong e-mail or password.", tooMany: "Too many attempts. Wait a few minutes and try again.", locked: (s: number) => `Too many attempts: try again in ${s}s.`, unconfirmed: "Please confirm your e-mail address first (link sent by e-mail).", weak: "Choose a password of at least 8 characters with letters and digits.", levels: ["Too weak", "Weak", "Fair", "Good", "Excellent"],
    mailSend: "We could not send you the confirmation e-mail. Try again in a few minutes, or continue with Google.",
    mailNotAllowed: "Confirmation e-mails cannot be sent to this address yet. Continue with Google for now, or try again later.",
    badEmail: "This e-mail address is not accepted. Check it or use another address.",
    captcha: "The anti-robot check failed. Reload the page and try again.",
    closed: "E-mail sign-ups are temporarily closed. Continue with Google." },
};

export function AuthPage({ mode }: { mode: Mode }) {
  const [lang, setLang] = useState<Lang>("fr");
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [message, setMessage] = useState("");
  // E-mail sign-up waiting for confirmation: many people never opened the e-mail, so their 50 credits never came.
  // The form gives way to an explicit notice (animated attention mark, inbox and spam steps, resend).
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [resendNote, setResendNote] = useState("");
  async function resend() {
    if (!sentTo || Date.now() < resendAt) return;
    setResendAt(Date.now() + 60_000); setNow(Date.now());
    const { error } = await supabase.auth.resend({ type: "signup", email: sentTo, options: { emailRedirectTo: `${window.location.origin}/connexion` } });
    setResendNote(error ? (lang === "fr" ? "L'envoi n'a pas pu être fait pour le moment. Réessayez dans une minute." : "The e-mail could not be sent right now. Try again in a minute.") : (lang === "fr" ? "Un nouvel e-mail vient d'être envoyé." : "A new e-mail has just been sent."));
  }
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [pw, setPw] = useState("");
  const [failed, setFailed] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  // Optional promo code (a friend's referral code): kept on the device and claimed once the e-mail is confirmed,
  // for e-mail and Google sign-ups alike.
  const [promo, setPromo] = useState("");
  useEffect(() => { const kept = keptPromoCode(); if (kept) setPromo(kept); }, []);
  const promoValid = !promo.trim() || isPromoCode(promo);
  const [now, setNow] = useState(() => Date.now());
  const navigate = useNavigate();
  const t = content[lang].auth;
  const sec = secText[lang === "en" ? "en" : "fr"];
  const lockLeft = Math.max(0, Math.ceil((lockedUntil - now) / 1000));
  useEffect(() => {
    if (!lockedUntil) return;
    const timer = window.setInterval(() => { setNow(Date.now()); if (Date.now() >= lockedUntil) { setLockedUntil(0); setFailed(0); } }, 1000);
    return () => window.clearInterval(timer);
  }, [lockedUntil]);
  // Countdown of the « Renvoyer l'e-mail » button.
  useEffect(() => {
    if (!sentTo || resendAt <= Date.now()) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [sentTo, resendAt]);
  /** Only safe, generic messages reach the screen (no raw provider text, no hint that an account exists). */
  function safeMessage(error: unknown) {
    const raw = `${(error as { code?: string })?.code ?? ""} ${error instanceof Error ? error.message : ""}`.toLowerCase();
    // The technical reason goes to the browser console only (support can read it); the screen gets a safe message
    // that never tells whether an account exists.
    console.warn("[auth]", (error as { status?: number })?.status ?? "", (error as { code?: string })?.code ?? "", error instanceof Error ? error.message : error);
    if (/rate|too many|over_request|over_email/.test(raw)) return sec.tooMany;
    if (/email_address_not_authorized|not authorized/.test(raw)) return sec.mailNotAllowed;
    if (/sending|confirmation email|smtp|mail.*(fail|error)|unexpected_failure/.test(raw)) return sec.mailSend;
    if (/email_address_invalid|invalid.*email|email.*invalid/.test(raw)) return sec.badEmail;
    if (/captcha/.test(raw)) return sec.captcha;
    if (/signup_disabled|signups not allowed|email_provider_disabled/.test(raw)) return sec.closed;
    if (/not confirmed|email_not_confirmed/.test(raw)) return sec.unconfirmed;
    if (/weak|pwned|password/.test(raw) && !isLogin) return sec.weak;
    if (isLogin) return sec.wrong;
    return t.authError;
  }
  const isSignup = mode === "signup";
  const isLogin = mode === "login";
  const isReset = mode === "reset";

  useEffect(() => setReady(true), []);

  useEffect(() => {
    if (isReset) {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const search = new URLSearchParams(window.location.search);
      setRecovery(hash.get("type") === "recovery" || search.get("type") === "recovery" || hash.has("access_token") || search.has("code"));
      const { data: listener } = supabase.auth.onAuthStateChange((event) => {
        if (event === "PASSWORD_RECOVERY") setRecovery(true);
      });
      return () => listener.subscription.unsubscribe();
    }
    const check = async () => {
      const { data } = await supabase.auth.getUser();
      if (data.user) navigate({ to: afterSignInPath(), replace: true });
    };
    void check();
    return undefined;
  }, [isReset, navigate]);

  const clear = (field: Field) => {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFailure("");
  };

  async function handleGoogle() {
    setBusy(true);
    setFailure("");
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/connexion` } });
      if (error) throw error;
    } catch {
      setFailure(t.googleError);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || lockLeft > 0) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const confirm = String(data.get("confirm") ?? "");
    const next: Partial<Record<Field, string>> = {};
    if (isSignup && !z.string().min(2).max(100).safeParse(name).success) next.name = t.invalidName;
    if (!isReset && !z.string().email().max(255).safeParse(email).success) next.email = t.invalidEmail;
    if (mode !== "forgot" && !z.string().min(8).max(128).safeParse(password).success) next.password = t.invalidPassword;
    else if ((isSignup || isReset) && !strongEnough(password)) next.password = sec.weak;
    if (isReset && confirm !== password) next.confirm = t.mismatch;
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setFailure("");
    setMessage("");
    try {
      if (isSignup) {
        const { data: result, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/connexion`, data: { display_name: name } } });
        if (error) throw error;
        if (result.session) navigate({ to: afterSignInPath() });
        else { setSentTo(email); setResendAt(Date.now() + 60_000); setNow(Date.now()); }
      } else if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          const count = failed + 1;
          setFailed(count);
          if (count >= MAX_FAILED) { setLockedUntil(Date.now() + LOCK_MS); setNow(Date.now()); }
          throw error;
        }
        navigate({ to: afterSignInPath() });
      } else if (isReset) {
        if (!recovery) { setFailure(t.invalidLink); return; }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        await supabase.auth.signOut();
        setMessage(t.passwordSaved);
        // Test report: after a new password nothing happened. Go to the sign-in page once the message has been read.
        window.setTimeout(() => void navigate({ to: "/connexion" }), 2500);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        // Same answer whether or not the address has an account; only a rate limit is reported.
        if (error && /rate|too many|over_email/i.test(`${error.code ?? ""} ${error.message}`)) throw error;
        setMessage(t.resetSent);
      }
    } catch (error) {
      setFailure(safeMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const title = isSignup ? t.signupTitle : isLogin ? t.loginTitle : isReset ? t.newPasswordTitle : t.resetTitle;
  const sub = isSignup ? t.signupSub : isLogin ? t.loginSub : isReset ? t.newPasswordSub : t.resetSub;
  return <main className="auth-layout min-h-svh bg-background px-0 py-0 text-foreground lg:grid lg:place-items-center lg:px-6 lg:py-6">
    <div className="auth-shell mx-auto grid w-full max-w-[940px] overflow-hidden lg:min-h-[min(620px,calc(100svh-48px))] lg:grid-cols-2">
      <section className="auth-visual relative hidden min-h-[480px] flex-col justify-between overflow-hidden p-9 lg:flex" aria-label="TechNova AI Hub">
        <img src={artifact} alt="" width={1024} height={1280} className="auth-artifact absolute inset-0 h-full w-full object-cover" />
        <Link to="/" className="relative z-10 w-fit font-display text-lg font-bold text-foreground" aria-label="TechNova — accueil">TECH<span className="opacity-60">NOVA</span><span className="ml-2 align-top text-[10px] font-medium text-muted-foreground">AI HUB</span></Link>
        <div className="relative z-10 max-w-[420px]">
          <span className="mb-4 inline-flex items-center gap-2 text-[11px] font-bold uppercase text-muted-foreground"><img src="/favicon.svg" alt="" width={16} height={16} className="size-4 rounded-[4px]" />{t.visualTag}</span>
          <h2 className="font-display text-[28px] font-semibold leading-[1.2] text-foreground">{t.visualTitle}</h2>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">{t.visualSub}</p>
        </div>
      </section>
      <section className="flex min-w-0 flex-col px-5 pb-9 pt-5 sm:px-10 lg:px-10 lg:py-7">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />{t.back}</Link>
          <Button type="button" variant="ghost" size="sm" onClick={() => setLang(lang === "fr" ? "en" : "fr")} aria-label={lang === "fr" ? "Switch to English" : "Passer en français"} className="gap-2 rounded-full border border-border px-3 text-xs font-bold"><Flag code={lang === "fr" ? "en" : "fr"} className="h-3.5 w-5" /></Button>
        </div>
        <div className="mx-auto flex w-full max-w-[360px] flex-1 flex-col justify-center py-8 lg:py-4">
          <Link to="/" className="mb-7 w-fit font-display text-lg font-bold lg:hidden">TECH<span className="opacity-60">NOVA</span></Link>
          <div className="mb-6">
            <p className="mb-3 text-[11px] font-bold uppercase text-muted-foreground">TECHNOVA / {isSignup ? t.signup : isLogin ? t.login : t.password}</p>
            <h1 className="font-display text-[26px] font-semibold leading-tight">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{sub}</p>
          </div>
          {isSignup && <div className={`auth-promo mb-5 rounded-2xl border p-3.5 ${promoValid ? "border-border" : "border-destructive/60"}`}>
            <label htmlFor="auth-promo" className="flex items-center gap-2 text-[13px] font-semibold"><Ticket className="size-4 text-[#1e3a8a] dark:text-blue-300" />{lang === "fr" ? "Code promo" : "Promo code"}<span className="font-normal text-muted-foreground">{lang === "fr" ? "· facultatif" : "· optional"}</span></label>
            <Input id="auth-promo" value={promo} maxLength={20} placeholder={lang === "fr" ? "Ex. : AWA2026" : "e.g. AWA2026"} autoComplete="off" spellCheck={false} aria-invalid={!promoValid} onChange={(e) => { const v = e.target.value.toUpperCase(); setPromo(v); savePromoCode(v); }} className="auth-input mt-2 h-10 font-mono tracking-[0.12em]" />
            <p className={`mt-1.5 text-[11.5px] ${promoValid ? "text-muted-foreground" : "text-destructive"}`}>{promoValid ? (lang === "fr" ? "Reçu d'un ami ? Vous gagnez chacun des crédits dès la confirmation de votre e-mail." : "From a friend? You each get credits once your e-mail is confirmed.") : (lang === "fr" ? "Ce code ne semble pas valide (4 à 20 lettres ou chiffres)." : "This code does not look valid (4 to 20 letters or digits).")}</p>
          </div>}
          {(isSignup || isLogin) && <><Button type="button" variant="outline" disabled={busy || !ready} onClick={handleGoogle} className="auth-google h-11 w-full gap-3 font-semibold"><GoogleMark />{t.google}</Button><div className="my-5 flex items-center gap-4 text-[11px] font-semibold text-muted-foreground"><span className="h-px flex-1 bg-border" />{t.orEmail}<span className="h-px flex-1 bg-border" /></div></>}
          {sentTo ? <ConfirmNotice lang={lang} email={sentTo} resendLeft={Math.max(0, Math.ceil((resendAt - now) / 1000))} onResend={() => void resend()} note={resendNote} onChange={() => { setSentTo(null); setResendNote(""); }} /> : <>
          <form noValidate method="post" onSubmit={handleSubmit} className="space-y-4">
            {isSignup && <div className="space-y-1.5"><Label htmlFor="auth-name">{t.name}</Label><Input id="auth-name" name="name" autoComplete="name" placeholder={t.namePlaceholder} maxLength={100} aria-invalid={!!errors.name} onChange={() => clear("name")} className="auth-input" />{errors.name && <p className="text-xs text-destructive">{errors.name}</p>}</div>}
            {!isReset && <div className="space-y-1.5"><Label htmlFor="auth-email">{t.email}</Label><Input id="auth-email" name="email" type="email" autoComplete="email" placeholder={t.emailPlaceholder} maxLength={255} aria-invalid={!!errors.email} onChange={() => clear("email")} className="auth-input" />{errors.email && <p className="text-xs text-destructive">{errors.email}</p>}</div>}
            {mode !== "forgot" && <div className="space-y-1.5"><div className="flex items-center justify-between gap-2"><Label htmlFor="auth-password">{t.password}</Label>{isLogin && <Link to="/mot-de-passe-oublie" className="text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">{t.forgot}</Link>}</div><div className="relative"><Input id="auth-password" name="password" type={visible ? "text" : "password"} autoComplete={isLogin ? "current-password" : "new-password"} maxLength={128} aria-invalid={!!errors.password} onChange={(e) => { clear("password"); setPw(e.target.value); }} className="auth-input pr-12" /><Button type="button" variant="ghost" size="icon" className="absolute right-1 top-0.5 size-10 text-muted-foreground" onClick={() => setVisible(!visible)} aria-label={visible ? t.hidePassword : t.showPassword} title={t.eye}>{visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</Button></div>{errors.password ? <p className="text-xs text-destructive">{errors.password}</p> : (isSignup || isReset) && (pw
              ? <div className="flex items-center gap-2" aria-live="polite"><div className="flex flex-1 gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < strength(pw) ? ["bg-destructive", "bg-orange-500", "bg-yellow-500", "bg-emerald-500"][strength(pw) - 1] : "bg-border"}`} />)}</div><span className="w-20 text-right text-[11px] text-muted-foreground">{sec.levels[strength(pw)]}</span></div>
              : <p className="text-xs text-muted-foreground">{t.passwordHint}</p>)}</div>}
            {isReset && <div className="space-y-1.5"><Label htmlFor="auth-confirm">{t.confirm}</Label><Input id="auth-confirm" name="confirm" type={visible ? "text" : "password"} autoComplete="new-password" maxLength={128} aria-invalid={!!errors.confirm} onChange={() => clear("confirm")} className="auth-input" />{errors.confirm && <p className="text-xs text-destructive">{errors.confirm}</p>}</div>}
            <Button type="submit" disabled={!ready || busy || lockLeft > 0 || (isReset && !recovery)} className="auth-submit mt-2 h-11 w-full gap-2 text-sm font-bold">{busy ? <LoaderCircle className="size-4 animate-spin" /> : null}{busy ? t.working : isSignup ? t.submitSignup : isLogin ? t.submitLogin : isReset ? t.savePassword : t.resetSubmit}{!busy && <ArrowRight className="size-4" />}</Button>
            {message && <p role="status" className="border-l-2 border-foreground bg-secondary px-4 py-3 text-sm leading-relaxed">{message}</p>}
            {lockLeft > 0 ? <p role="alert" className="text-sm text-destructive">{sec.locked(lockLeft)}</p> : failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
            {isReset && !recovery && !message && <p role="alert" className="text-sm text-destructive">{t.invalidLink}</p>}
          </form></>}
          <div className={`${isSignup ? "mt-5 pt-4" : "mt-7 pt-6"} border-t border-border text-center text-sm text-muted-foreground`}>{isSignup ? t.hasAccount : isLogin ? t.noAccount : null} <Link to={isSignup || !isLogin ? "/connexion" : "/inscription"} className="font-bold text-foreground underline underline-offset-4">{isSignup || !isLogin ? t.switchLogin : t.switchSignup}</Link></div>
          {isSignup && <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">{lang === "fr" ? <>En créant un compte, vous acceptez nos <a href="/conditions-utilisation" target="_blank" rel="noreferrer" className="font-medium text-foreground underline underline-offset-2">conditions d'utilisation</a> et notre <a href="/confidentialite" target="_blank" rel="noreferrer" className="font-medium text-foreground underline underline-offset-2">politique de confidentialité</a>.</> : <>By creating an account, you accept our <a href="/conditions-utilisation" target="_blank" rel="noreferrer" className="font-medium text-foreground underline underline-offset-2">terms of use</a> and our <a href="/confidentialite" target="_blank" rel="noreferrer" className="font-medium text-foreground underline underline-offset-2">privacy policy</a>.</>}</p>}
        </div>
      </section>
    </div>
  </main>;
}

/** Shown after an e-mail sign-up: the account works only once the address is confirmed, and so do the 50 free credits. */
export function ConfirmNotice({ lang, email, resendLeft, onResend, note, onChange }: { lang: Lang; email: string; resendLeft: number; onResend: () => void; note: string; onChange: () => void }) {
  const fr = lang === "fr";
  return <div role="status" aria-live="polite" className="auth-confirm rounded-2xl border p-5">
    <div className="flex items-start gap-3.5">
      <span className="auth-attn" aria-hidden="true"><span className="auth-attn-mark">!</span></span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold leading-snug">{fr ? "Dernière étape : confirmez votre adresse e-mail" : "Last step: confirm your e-mail address"}</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{fr ? "Nous venons d'envoyer un lien de confirmation à" : "We have just sent a confirmation link to"} <strong className="break-all font-semibold text-foreground">{email}</strong>. {fr ? "Pour recevoir vos 50 crédits offerts et continuer à utiliser TechNova, confirmez votre adresse." : "To receive your 50 free credits and keep using TechNova, confirm your address."}</p>
      </div>
    </div>
    <ol className="mt-4 space-y-2.5 text-[13px] leading-relaxed">
      {(fr ? [
        ["Ouvrez votre boîte de réception", "et l'e-mail de confirmation envoyé par TechNova."],
        ["Vous ne le voyez pas ?", "Vérifiez les dossiers Spam, Courrier indésirable ou Promotions : il arrive en général en moins de 2 minutes."],
        ["Cliquez sur le lien de confirmation", "puis connectez-vous : vos 50 crédits sont ajoutés automatiquement."],
      ] : [
        ["Open your inbox", "and the confirmation e-mail sent by TechNova."],
        ["Can't see it?", "Check your Spam, Junk or Promotions folders: it usually arrives within 2 minutes."],
        ["Click the confirmation link", "then sign in: your 50 credits are added automatically."],
      ]).map(([a, b], i) => <li key={i} className="flex gap-3"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-foreground text-[11px] font-bold text-background">{i + 1}</span><span><strong className="font-semibold">{a}</strong> <span className="text-muted-foreground">{b}</span></span></li>)}
    </ol>
    <div className="mt-5 flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" disabled={resendLeft > 0} onClick={onResend} className="h-9 gap-1.5 rounded-full text-[12.5px]"><RotateCw className="size-3.5" />{resendLeft > 0 ? (fr ? `Renvoyer l'e-mail (${resendLeft} s)` : `Resend the e-mail (${resendLeft} s)`) : (fr ? "Renvoyer l'e-mail" : "Resend the e-mail")}</Button>
      <Button type="button" size="sm" asChild className="h-9 gap-1.5 rounded-full text-[12.5px]"><Link to="/connexion"><MailCheck className="size-3.5" />{fr ? "J'ai confirmé, me connecter" : "I've confirmed, sign in"}</Link></Button>
    </div>
    {note && <p className="mt-3 text-[12px] text-muted-foreground">{note}</p>}
    <button type="button" onClick={onChange} className="mt-3 text-[12px] font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">{fr ? "Ce n'est pas la bonne adresse ? La modifier" : "Wrong address? Change it"}</button>
  </div>;
}
