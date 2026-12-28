/** Reads the JSON object of a model answer: plain, wrapped in a ```json fence or text, or cut off by the token
 *  limit. A cut answer is repaired by dropping the unfinished last value and closing the open strings, arrays and
 *  objects, so every complete cell of a big fill is kept. Returns null when nothing usable is found. */
export function parseLooseJson(text: string): unknown {
  const start = text.indexOf("{");
  if (start < 0) return null;
  const body = text.slice(start);
  const end = body.lastIndexOf("}");
  if (end >= 0) { try { return JSON.parse(body.slice(0, end + 1)); } catch { /* cut or noisy: repair below */ } }
  // Walk the text, remember the open brackets and the last point where a value was complete.
  const stack: string[] = [];
  let inStr = false, esc = false, lastSafe = -1, safeStack: string[] = [];
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]!;
    if (inStr) {
      if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") stack.push(ch === "{" ? "}" : "]");
    else if (ch === "}" || ch === "]") { stack.pop(); lastSafe = i; safeStack = [...stack]; if (!stack.length) break; }
    else if (ch === ",") { lastSafe = i - 1; safeStack = [...stack]; }
  }
  if (lastSafe < 0) return null;
  const repaired = body.slice(0, lastSafe + 1).replace(/,\s*$/, "") + safeStack.reverse().join("");
  try { return JSON.parse(repaired); } catch { return null; }
}
