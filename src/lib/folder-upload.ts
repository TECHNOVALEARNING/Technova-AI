import { checkFile } from "@/lib/file-types";

// Knowledge bases → a whole project folder (test report 2026-12-07: « la majorité des fichiers n'a pas été lue »).
// A dropped folder only gave its top-level files, and dozens of separate uploads ran into the "files" rate limit.
// Now a dropped or picked folder is walked entirely (build and dependency folders skipped), and a project — a folder
// or more than a dozen files — is packed in the browser into ONE zip that the server reads entry by entry
// (files.server.ts archive: every supported text, document and code file, 500 entries at most).

export type PickedFile = { file: File; path: string };

/** Folders that only hold generated or third-party files: never worth reading. */
const SKIP_DIRS = new Set(["node_modules", ".git", ".svn", "__pycache__", ".venv", "venv", "env", "dist", "build", ".next", ".nuxt", ".turbo", ".cache", "coverage", ".idea", ".vscode", "vendor", "target", ".gradle", "Pods"]);
/** Above this many files at once, they travel as one zip (one upload, one rate-limit hit). */
export const BUNDLE_FROM = 12;
const ZIP_MAX = 25 * 1024 * 1024;

const skipPath = (path: string) => path.split("/").slice(0, -1).some((d) => SKIP_DIRS.has(d));

function readAll(dir: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = dir.createReader();
  const out: FileSystemEntry[] = [];
  return new Promise((resolve) => {
    const next = () => reader.readEntries((batch) => { if (!batch.length) resolve(out); else { out.push(...batch); next(); } }, () => resolve(out));
    next();
  });
}
async function walk(entry: FileSystemEntry, prefix: string, out: PickedFile[]) {
  if (out.length >= 2000) return;
  if (entry.isFile) {
    const file = await new Promise<File | null>((res) => (entry as FileSystemFileEntry).file(res, () => res(null)));
    if (file) out.push({ file, path: prefix + entry.name });
  } else if (entry.isDirectory && !SKIP_DIRS.has(entry.name)) {
    for (const child of await readAll(entry as FileSystemDirectoryEntry)) await walk(child, `${prefix}${entry.name}/`, out);
  }
}

/** Files of a drop, folders included (with their relative paths). `folder` names the first dropped folder. */
export async function filesFromDrop(dt: DataTransfer): Promise<{ files: PickedFile[]; folder: string | null }> {
  const entries = [...dt.items].map((i) => (i.kind === "file" ? i.webkitGetAsEntry?.() : null)).filter((e): e is FileSystemEntry => Boolean(e));
  if (!entries.length) return { files: [...dt.files].map((file) => ({ file, path: file.name })), folder: null };
  const files: PickedFile[] = [];
  for (const e of entries) await walk(e, "", files);
  return { files, folder: entries.find((e) => e.isDirectory)?.name ?? null };
}

/** Files of an <input webkitdirectory> or a plain multiple picker. */
export function filesFromInput(list: FileList): { files: PickedFile[]; folder: string | null } {
  const files = [...list].map((file) => ({ file, path: file.webkitRelativePath || file.name })).filter((f) => !skipPath(f.path));
  const folder = files.find((f) => f.path.includes("/"))?.path.split("/")[0] ?? null;
  return { files, folder };
}

/** Splits what can be indexed from what cannot, and packs a project into one zip when it is worth it. */
export async function prepareUpload(picked: PickedFile[], folder: string | null): Promise<{ uploads: File[]; skipped: string[]; tooBig: boolean }> {
  const usable = picked.filter((p) => checkFile(p.path, p.file.size).ok);
  const skipped = picked.filter((p) => !checkFile(p.path, p.file.size).ok).map((p) => p.path);
  if (!folder && usable.length <= BUNDLE_FROM) return { uploads: usable.map((p) => p.file), skipped, tooBig: false };
  const { zipSync } = await import("fflate");
  const entries: Record<string, Uint8Array> = {};
  let total = 0;
  for (const p of usable.slice(0, 500)) {
    total += p.file.size;
    if (total > ZIP_MAX * 4) break;
    entries[p.path] = new Uint8Array(await p.file.arrayBuffer());
  }
  const zip = zipSync(entries, { level: 6 });
  if (zip.byteLength > ZIP_MAX) return { uploads: [], skipped, tooBig: true };
  const name = `${(folder ?? "fichiers").replace(/[^\w.\- ]+/g, "_").slice(0, 60) || "projet"}.zip`;
  return { uploads: [new File([zip], name, { type: "application/zip" })], skipped, tooBig: false };
}
