import { previewDoc } from "@/lib/studio";

// Shared by the Templates page (RegistryPage), the admin console (AdminWebTemplates) and the full-screen template
// viewer (/apercu-modele/$id): the categories of web templates and the safe way to preview their HTML.

export const REGISTRY_CATS = ["landing", "dashboard", "ui_kit", "template", "component", "animation", "font", "prompt", "workflow"] as const;
export type RegistryCat = (typeof REGISTRY_CATS)[number];
export const REGISTRY_CAT_LABELS: Record<RegistryCat, [string, string]> = {
  landing: ["Landing pages", "Landing pages"], dashboard: ["Consoles", "Dashboards"], ui_kit: ["Kits UI & UX", "UI & UX kits"],
  template: ["Modèles", "Templates"], component: ["Composants", "Components"], animation: ["Animations", "Animations"],
  font: ["Polices", "Fonts"], prompt: ["Prompts", "Prompts"], workflow: ["Workflows", "Workflows"],
};
export const REGISTRY_EXTS = ["html", "css", "js", "tsx", "json", "md", "txt", "sql"] as const;

/** Sandbox flags of every live template preview: scripts, forms (answered by the bridge), pop-ups for external links. */
export const REGISTRY_SANDBOX = "allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox";

/** A template's HTML with the Studio preview bridge first in <head>: "#section" links scroll inside the page,
 *  links to other pages are reported to the viewer, external links open in a new tab — in a srcdoc frame they would
 *  otherwise resolve against TechNova's own address and show a blank page. */
export function registryDoc(html: string) {
  return previewDoc([{ path: "index.html", content: html, done: true }], "index.html") ?? html;
}

/** Whether a link reported by the bridge points back at the template itself (its only page). */
export function isSamePage(path: string) {
  const p = path.split(/[?#]/)[0]!.replace(/^\.?\//, "");
  return !p || p === "index.html" || p === "index.htm";
}
