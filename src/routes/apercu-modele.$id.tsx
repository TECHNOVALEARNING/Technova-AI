import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { isSamePage, REGISTRY_SANDBOX, registryDoc } from "@/lib/registry-shared";

// « Plein écran » of a web template (Templates page → a landing page, a console…): the page alone in the whole
// browser tab, like a real website — no TechNova bar. It still runs in a sandboxed frame without same-origin
// behind the Studio preview bridge, so a template's scripts never reach TechNova (sign-in, credits).
// The row is read with the visitor's own session: the same rules as the Templates page (public items, own items,
// official designs only for the plans that open them).

export const Route = createFileRoute("/apercu-modele/$id")({
  head: () => ({ meta: [
    { title: "Aperçu du modèle | TechNova AI Hub" },
    { name: "robots", content: "noindex" },
  ] }),
  component: TemplateFullView,
});

function TemplateFullView() {
  const { id } = Route.useParams();
  const [item, setItem] = useState<{ title: string; content: string } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: auth } = await supabase.auth.getSession();
      if (!auth.session) { if (active) setError("Connectez-vous à TechNova pour voir ce modèle."); return; }
      const { data } = await supabase.from("registry_items").select("title, content, file_ext").eq("id", id).maybeSingle();
      if (!active) return;
      if (!data || !data.content) setError("Modèle introuvable, ou réservé aux forfaits Creator et Pro.");
      else if (data.file_ext !== "html" && !/<(html|body|div|section)\b/i.test(data.content)) setError("Ce modèle n'est pas une page web.");
      else { setItem({ title: data.title, content: data.content }); document.title = data.title; }
    })();
    return () => { active = false; };
  }, [id]);

  const doc = useMemo(() => (item ? registryDoc(item.content) : null), [item]);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== document.querySelector<HTMLIFrameElement>("iframe[data-template-full]")?.contentWindow) return;
      const type = e.data?.type;
      if (type === "technova-preview-navigate") { const p = String(e.data.path ?? ""); if (!isSamePage(p)) setNotice(`Ce modèle tient sur une seule page : « ${p} » n'en fait pas partie.`); }
      else if (type === "technova-preview-form") setNotice("Formulaire de démonstration : rien n'est envoyé.");
      else if (type === "technova-preview-escape") setReload((n) => n + 1);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(""), 4000); return () => window.clearTimeout(t); }, [notice]);

  return <div className="h-svh w-full bg-white text-foreground">
    {doc ? <iframe key={reload} data-template-full title={item?.title ?? "Aperçu"} sandbox={REGISTRY_SANDBOX} srcDoc={doc} className="h-full w-full border-0" />
      : <p className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">{error || "Chargement…"}</p>}
    {notice && <p role="status" className="fixed inset-x-0 bottom-4 mx-auto w-fit max-w-[90vw] rounded-full bg-foreground px-4 py-2 text-center text-xs text-background shadow-lg">{notice}</p>}
  </div>;
}
