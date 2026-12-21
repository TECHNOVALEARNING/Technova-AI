// Uploads the original .pptx files of templates-pptx/ to the private « pptx-templates » bucket (migration 0063),
// named <slug>.pptx as listed in src/lib/pptx-templates.json (written by scripts/import-pptx-templates.ps1).
//
//   node --env-file=.env scripts/upload-pptx-templates.mjs   (or SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node …)
//
// (in PowerShell: $env:SUPABASE_URL="…"; $env:SUPABASE_SERVICE_ROLE_KEY="…"; node scripts/upload-pptx-templates.mjs)
// The service role key stays on your computer; files already uploaded are replaced, and files of decks no longer
// listed in the manifest are deleted from the bucket (with an empty manifest, the bucket is emptied).
import { readFileSync, readdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const root = new URL("../", import.meta.url);
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Définissez SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY."); process.exit(1); }

const manifest = JSON.parse(readFileSync(new URL("src/lib/pptx-templates.json", root), "utf8"));
const catalogUrl = new URL("templates-pptx/catalog.json", root);
let catalog = [];
try { catalog = JSON.parse(readFileSync(catalogUrl, "utf8")); } catch { /* optional */ }
const slugOf = (name) => name.replace(/\.pptx$/i, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
const files = readdirSync(new URL("templates-pptx/", root)).filter((f) => /\.pptx$/i.test(f) && !f.startsWith("~$"));
const bucket = createClient(url, key, { auth: { persistSession: false } }).storage.from("pptx-templates");

let done = 0;
for (const t of manifest) {
  const file = files.find((f) => (catalog.find((c) => c.file === f)?.slug ?? slugOf(f)) === t.slug);
  if (!file) { console.warn(`✗ ${t.slug} : aucun fichier .pptx correspondant dans templates-pptx/`); continue; }
  const body = readFileSync(new URL(`templates-pptx/${file}`, root));
  const { error } = await bucket.upload(`${t.slug}.pptx`, body, { upsert: true, contentType: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
  if (error) { console.error(`✗ ${t.slug} : ${error.message}`); continue; }
  done++; console.log(`✓ ${t.slug}.pptx (${(body.length / 1024 / 1024).toFixed(1)} Mo)`);
}
console.log(`${done} / ${manifest.length} fichier(s) envoyé(s).`);

// Files of decks no longer in the catalogue are deleted, so old and new templates never mix.
const keep = new Set(manifest.map((t) => `${t.slug}.pptx`));
const { data: stored, error: listError } = await bucket.list("", { limit: 1000 });
if (listError) { console.error(`Liste du stockage impossible : ${listError.message}`); process.exit(1); }
const stale = (stored ?? []).map((o) => o.name).filter((n) => n.endsWith(".pptx") && !keep.has(n));
if (stale.length) {
  const { error } = await bucket.remove(stale);
  if (error) console.error(`✗ suppression : ${error.message}`);
  else { stale.forEach((n) => console.log(`✗ retiré du stockage : ${n}`)); console.log(`${stale.length} ancien(s) fichier(s) supprimé(s).`); }
}
