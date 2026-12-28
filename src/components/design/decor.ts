// Decorative background motifs for Créativité (Style step and the editor's « Motif » tab): the pattern families seen
// in today's presentation design — dot grids, lines, waves, topographic contours, Memphis, terrazzo, honeycomb,
// chevrons, graph paper, isometric cubes, organic blobs, low poly, confetti, sparkles, soft halos — plus West-African
// textile inspirations (kente bands, bogolan marks) and Art Deco scallops. All drawn here in SVG from the palette
// (TechNova's own drawings, nothing copied), transparent so the page colour shows through, kept clear of the page
// centre when the motif is scattered. The picture sits under every text as a locked motif element (ImageEl.motif),
// recoloured like any motif and baked to PNG for the PowerPoint export (motif.ts).

import type { DesignDoc, ImageEl } from "./doc";
type DesignPage = DesignDoc["pages"][number];
import { uid } from "./doc";
import { render3D, type Finish } from "./three-d";

export type PatternId =
  | "points" | "diagonales" | "vagues" | "topo" | "memphis" | "terrazzo" | "hexagones" | "chevrons" | "grille" | "plus"
  | "cercles" | "confettis" | "cubes" | "organique" | "lowpoly" | "kente" | "bogolan" | "deco" | "damier" | "etincelles" | "halo";

export const PATTERNS: { id: PatternId; fr: string; en: string }[] = [
  { id: "halo", fr: "Halo doux", en: "Soft halo" },
  { id: "organique", fr: "Formes organiques", en: "Organic shapes" },
  { id: "points", fr: "Points", en: "Dots" },
  { id: "vagues", fr: "Vagues", en: "Waves" },
  { id: "topo", fr: "Topographique", en: "Topographic" },
  { id: "memphis", fr: "Memphis", en: "Memphis" },
  { id: "terrazzo", fr: "Terrazzo", en: "Terrazzo" },
  { id: "confettis", fr: "Confettis", en: "Confetti" },
  { id: "etincelles", fr: "Étincelles", en: "Sparkles" },
  { id: "cercles", fr: "Cercles", en: "Circles" },
  { id: "hexagones", fr: "Nid d'abeille", en: "Honeycomb" },
  { id: "cubes", fr: "Cubes isométriques", en: "Isometric cubes" },
  { id: "lowpoly", fr: "Facettes", en: "Low poly" },
  { id: "diagonales", fr: "Rayures", en: "Stripes" },
  { id: "chevrons", fr: "Chevrons", en: "Chevrons" },
  { id: "grille", fr: "Papier quadrillé", en: "Graph paper" },
  { id: "plus", fr: "Croix", en: "Crosses" },
  { id: "damier", fr: "Damier", en: "Checkerboard" },
  { id: "deco", fr: "Art déco", en: "Art Deco" },
  { id: "kente", fr: "Kente", en: "Kente" },
  { id: "bogolan", fr: "Bogolan", en: "Mud cloth" },
];

export type Colors = { ink: string; accent: string; soft: string; bg: string };

/** Seeded random numbers: a motif looks the same every time it is drawn. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f1 = (n: number) => Math.round(n * 10) / 10;

export function hexRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim()) ?? /^#?([0-9a-f]{3})$/i.exec(hex.trim());
  if (!m) return [128, 128, 128];
  const s = m[1]!.length === 3 ? m[1]!.split("").map((c) => c + c).join("") : m[1]!;
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}
export const luminance = (hex: string) => { const [r, g, b] = hexRgb(hex); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
export function shiftHue(hex: string, deg: number, light = 0): string {
  const [r, g, b] = hexRgb(hex).map((v) => v / 255) as [number, number, number];
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0; const l = (mx + mn) / 2; const d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + deg + 360) % 360; const L = Math.min(0.95, Math.max(0.05, l + light));
  const c = (1 - Math.abs(2 * L - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m0 = L - c / 2;
  const [R, G, B] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + [R, G, B].map((v) => Math.round((v + m0) * 255).toString(16).padStart(2, "0")).join("");
}

/** The motif as an SVG document of the page size. level: 0.6 discreet, 1 normal, 1.6 marked. */
export function patternSvg(id: PatternId, w: number, h: number, c: Colors, level = 1): string {
  const u = Math.min(w, h) / 720;
  const o = (x: number) => Math.min(1, x * level).toFixed(3);
  const r = rng([...id].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7));
  const a = c.accent, ink = c.ink, soft = c.soft, a2 = shiftHue(c.accent, 24, 0.08);
  /** Scattered motifs stay clear of the centre, where titles usually sit. */
  const edge = () => { for (;;) { const x = r() * w, y = r() * h; if (Math.abs(x - w / 2) > w * 0.3 || Math.abs(y - h / 2) > h * 0.3 || r() < 0.12) return [x, y] as const; } };
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)]!;
  let body = "", defs = "";
  switch (id) {
    case "points": { const s = f1(28 * u); defs = `<pattern id="p" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><circle cx="${s / 2}" cy="${s / 2}" r="${f1(2.3 * u)}" fill="${a}" fill-opacity="${o(0.38)}"/></pattern>`; body = `<rect width="${w}" height="${h}" fill="url(#p)"/>`; break; }
    case "diagonales": { const s = f1(22 * u); defs = `<pattern id="p" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="${s}" stroke="${a}" stroke-opacity="${o(0.2)}" stroke-width="${f1(1.6 * u)}"/></pattern>`; body = `<rect width="${w}" height="${h}" fill="url(#p)"/>`; break; }
    case "grille": { const s = f1(24 * u), S = f1(120 * u); defs = `<pattern id="p" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><path d="M ${s} 0 L 0 0 0 ${s}" fill="none" stroke="${ink}" stroke-opacity="${o(0.07)}" stroke-width="${f1(u)}"/></pattern><pattern id="q" width="${S}" height="${S}" patternUnits="userSpaceOnUse"><path d="M ${S} 0 L 0 0 0 ${S}" fill="none" stroke="${a}" stroke-opacity="${o(0.18)}" stroke-width="${f1(1.4 * u)}"/></pattern>`; body = `<rect width="${w}" height="${h}" fill="url(#p)"/><rect width="${w}" height="${h}" fill="url(#q)"/>`; break; }
    case "plus": { const s = f1(44 * u), l = 5 * u; defs = `<pattern id="p" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><path d="M ${f1(s / 2 - l)} ${s / 2} H ${f1(s / 2 + l)} M ${s / 2} ${f1(s / 2 - l)} V ${f1(s / 2 + l)}" stroke="${a}" stroke-opacity="${o(0.34)}" stroke-width="${f1(1.8 * u)}" stroke-linecap="round"/></pattern>`; body = `<rect width="${w}" height="${h}" fill="url(#p)"/>`; break; }
    case "damier": { const s = f1(40 * u); defs = `<pattern id="p" width="${2 * s}" height="${2 * s}" patternUnits="userSpaceOnUse"><rect width="${s}" height="${s}" fill="${a}" fill-opacity="${o(0.07)}"/><rect x="${s}" y="${s}" width="${s}" height="${s}" fill="${a}" fill-opacity="${o(0.07)}"/></pattern>`; body = `<rect width="${w}" height="${h}" fill="url(#p)"/>`; break; }
    case "vagues": {
      const step = 34 * u, amp = 9 * u, per = 46 * u;
      for (let y = step / 2, i = 0; y < h + step; y += step, i++) {
        let d = `M ${f1(-per)} ${f1(y)}`;
        for (let x = -per; x < w + per; x += per) d += ` Q ${f1(x + per / 4)} ${f1(y - amp)} ${f1(x + per / 2)} ${f1(y)} T ${f1(x + per)} ${f1(y)}`;
        body += `<path d="${d}" fill="none" stroke="${i % 3 === 1 ? a2 : a}" stroke-opacity="${o(i % 3 === 1 ? 0.16 : 0.24)}" stroke-width="${f1(1.8 * u)}"/>`;
      }
      break;
    }
    case "chevrons": {
      const step = 30 * u, amp = 10 * u, per = 30 * u;
      for (let y = step / 2; y < h + step; y += step) {
        let d = `M ${f1(-per)} ${f1(y)}`;
        for (let x = -per, k = 0; x < w + per; x += per / 2, k++) d += ` L ${f1(x + per / 2)} ${f1(y + (k % 2 ? 0 : -amp))}`;
        body += `<path d="${d}" fill="none" stroke="${a}" stroke-opacity="${o(0.22)}" stroke-width="${f1(1.8 * u)}" stroke-linejoin="round"/>`;
      }
      break;
    }
    case "topo": {
      const centres = [[w * 0.88, h * 0.12, 1.1], [w * 0.06, h * 0.96, 2.3], [w * 0.55, h * 1.25, 4.1]] as const;
      for (const [cx, cy, ph] of centres) {
        for (let rad = 34 * u; rad < Math.max(w, h) * 0.75; rad += 26 * u) {
          let d = "";
          for (let k = 0; k <= 72; k++) {
            const t = (k / 72) * Math.PI * 2;
            const rr = rad * (1 + 0.13 * Math.sin(3 * t + ph) + 0.07 * Math.sin(5 * t + ph * 2 + rad * 0.004) + 0.04 * Math.sin(7 * t + rad * 0.01));
            d += `${k ? "L" : "M"} ${f1(cx + rr * Math.cos(t))} ${f1(cy + rr * Math.sin(t))} `;
          }
          body += `<path d="${d}Z" fill="none" stroke="${ink}" stroke-opacity="${o(0.1)}" stroke-width="${f1(1.2 * u)}"/>`;
        }
      }
      break;
    }
    case "memphis": {
      for (let i = 0; i < 30; i++) {
        const [x, y] = edge(); const s = (16 + r() * 26) * u; const col = pick([a, a, a2, ink]); const op = col === ink ? o(0.32) : o(0.55);
        const rot = Math.round(r() * 360); const kind = Math.floor(r() * 7);
        const g = (inner: string) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot})">${inner}</g>`;
        const st = `fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="${f1(2.6 * u)}" stroke-linecap="round" stroke-linejoin="round"`;
        if (kind === 0) body += g(`<circle r="${f1(s / 2)}" fill="${col}" fill-opacity="${op}"/>`);
        else if (kind === 1) body += g(`<circle r="${f1(s / 2)}" ${st}/>`);
        else if (kind === 2) body += g(`<path d="M 0 ${f1(-s / 2)} L ${f1(s / 2)} ${f1(s / 2)} L ${f1(-s / 2)} ${f1(s / 2)} Z" ${st}/>`);
        else if (kind === 3) { let d = `M ${f1(-s)} 0`; for (let k = 0; k < 4; k++) d += ` q ${f1(s / 4)} ${f1(k % 2 ? s / 3 : -s / 3)} ${f1(s / 2)} 0`; body += g(`<path d="${d}" ${st}/>`); }
        else if (kind === 4) body += g(`<path d="M ${f1(-s / 2)} 0 H ${f1(s / 2)} M 0 ${f1(-s / 2)} V ${f1(s / 2)}" ${st}/>`);
        else if (kind === 5) body += g(`<path d="M ${f1(-s / 2)} 0 A ${f1(s / 2)} ${f1(s / 2)} 0 0 1 ${f1(s / 2)} 0 Z" fill="${col}" fill-opacity="${op}"/>`);
        else { let dots = ""; for (let gx = 0; gx < 3; gx++) for (let gy = 0; gy < 3; gy++) dots += `<circle cx="${f1((gx - 1) * s / 3)}" cy="${f1((gy - 1) * s / 3)}" r="${f1(1.8 * u)}" fill="${col}" fill-opacity="${op}"/>`; body += g(dots); }
      }
      break;
    }
    case "terrazzo": {
      for (let i = 0; i < 150; i++) {
        const x = r() * w, y = r() * h, rad = (3 + r() * 11) * u, n = 3 + Math.floor(r() * 4), col = pick([a, a, a2, ink, soft]);
        const op = col === ink ? o(0.16) : col === soft ? o(0.9) : o(0.34);
        let d = ""; const t0 = r() * Math.PI;
        for (let k = 0; k < n; k++) { const t = t0 + (k / n) * Math.PI * 2 + r() * 0.5; const rr = rad * (0.6 + r() * 0.5); d += `${k ? "L" : "M"} ${f1(x + rr * Math.cos(t))} ${f1(y + rr * Math.sin(t))} `; }
        body += `<path d="${d}Z" fill="${col}" fill-opacity="${op}"/>`;
      }
      break;
    }
    case "confettis": {
      for (let i = 0; i < 64; i++) {
        const [x, y] = edge(); const col = pick([a, a2, ink, a]); const op = col === ink ? o(0.28) : o(0.55);
        const lw = (4 + r() * 3) * u, lh = (11 + r() * 9) * u;
        body += `<rect x="${f1(-lw / 2)}" y="${f1(-lh / 2)}" width="${f1(lw)}" height="${f1(lh)}" rx="${f1(lw / 2)}" fill="${col}" fill-opacity="${op}" transform="translate(${f1(x)} ${f1(y)}) rotate(${Math.round(r() * 360)})"/>`;
      }
      break;
    }
    case "etincelles": {
      for (let i = 0; i < 30; i++) {
        const [x, y] = edge(); const s = (6 + r() * 16) * u, k = s * 0.22; const col = r() < 0.7 ? a : ink;
        body += `<path d="M ${f1(x)} ${f1(y - s)} Q ${f1(x + k)} ${f1(y - k)} ${f1(x + s)} ${f1(y)} Q ${f1(x + k)} ${f1(y + k)} ${f1(x)} ${f1(y + s)} Q ${f1(x - k)} ${f1(y + k)} ${f1(x - s)} ${f1(y)} Q ${f1(x - k)} ${f1(y - k)} ${f1(x)} ${f1(y - s)} Z" fill="${col}" fill-opacity="${col === ink ? o(0.25) : o(0.5)}"/>`;
      }
      break;
    }
    case "cercles": {
      for (const [cx, cy] of [[w, 0], [0, h]] as const) for (let rad = 40 * u; rad < h * 0.62; rad += 22 * u) body += `<circle cx="${cx}" cy="${cy}" r="${f1(rad)}" fill="none" stroke="${a}" stroke-opacity="${o(0.24)}" stroke-width="${f1(1.6 * u)}"/>`;
      break;
    }
    case "hexagones": {
      const R = 26 * u, dy = Math.sqrt(3) * R;
      for (let col = 0; col * 1.5 * R < w + R; col++) for (let row = -1; row * dy < h + dy; row++) {
        const cx = col * 1.5 * R, cy = row * dy + (col % 2 ? dy / 2 : 0);
        let d = ""; for (let k = 0; k < 6; k++) { const t = (k / 6) * Math.PI * 2; d += `${k ? "L" : "M"} ${f1(cx + R * 0.94 * Math.cos(t))} ${f1(cy + R * 0.94 * Math.sin(t))} `; }
        body += `<path d="${d}Z"/>`;
      }
      body = `<g fill="none" stroke="${a}" stroke-opacity="${o(0.2)}" stroke-width="${f1(1.4 * u)}">${body}</g>`;
      break;
    }
    case "cubes": {
      const s = 30 * u, dx = Math.sqrt(3) * s, dyy = 1.5 * s; let top = "", left = "", right = "";
      for (let row = -1; row * dyy < h + s; row++) for (let col = -1; col * dx < w + dx; col++) {
        const cx = col * dx + (row % 2 ? dx / 2 : 0), cy = row * dyy; const hx = dx / 2;
        top += `M ${f1(cx)} ${f1(cy - s)} L ${f1(cx + hx)} ${f1(cy - s / 2)} L ${f1(cx)} ${f1(cy)} L ${f1(cx - hx)} ${f1(cy - s / 2)} Z `;
        left += `M ${f1(cx - hx)} ${f1(cy - s / 2)} L ${f1(cx)} ${f1(cy)} L ${f1(cx)} ${f1(cy + s)} L ${f1(cx - hx)} ${f1(cy + s / 2)} Z `;
        right += `M ${f1(cx + hx)} ${f1(cy - s / 2)} L ${f1(cx)} ${f1(cy)} L ${f1(cx)} ${f1(cy + s)} L ${f1(cx + hx)} ${f1(cy + s / 2)} Z `;
      }
      body = `<path d="${top}" fill="${a}" fill-opacity="${o(0.04)}"/><path d="${left}" fill="${a}" fill-opacity="${o(0.1)}"/><path d="${right}" fill="${a}" fill-opacity="${o(0.17)}"/>`;
      break;
    }
    case "lowpoly": {
      const s = 64 * u, th = s * 0.866;
      for (let row = 0; row * th < h + th; row++) for (let col = -1; col * s < w + s; col++) {
        const x = col * s + (row % 2 ? s / 2 : 0), y = row * th;
        const op1 = r() * 0.15, op2 = r() * 0.15;
        body += `<path d="M ${f1(x)} ${f1(y)} L ${f1(x + s)} ${f1(y)} L ${f1(x + s / 2)} ${f1(y + th)} Z" fill="${a}" fill-opacity="${o(op1)}"/><path d="M ${f1(x + s)} ${f1(y)} L ${f1(x + s * 1.5)} ${f1(y + th)} L ${f1(x + s / 2)} ${f1(y + th)} Z" fill="${a2}" fill-opacity="${o(op2)}"/>`;
      }
      break;
    }
    case "organique": {
      const blob = (cx: number, cy: number, R: number, fill: string, op: string) => {
        const n = 8, pts: [number, number][] = [];
        for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2; const rr = R * (0.78 + r() * 0.4); pts.push([cx + rr * Math.cos(t), cy + rr * Math.sin(t)]); }
        let d = `M ${f1(pts[0]![0])} ${f1(pts[0]![1])}`;
        for (let k = 0; k < n; k++) {
          const p0 = pts[(k - 1 + n) % n]!, p1 = pts[k]!, p2 = pts[(k + 1) % n]!, p3 = pts[(k + 2) % n]!;
          d += ` C ${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
        }
        return `<path d="${d} Z" fill="${fill}" fill-opacity="${op}"/>`;
      };
      const R = Math.min(w, h);
      body = blob(w * 0.96, h * 0.04, R * 0.36, a, o(0.13)) + blob(w * 0.03, h * 0.98, R * 0.32, a2, o(0.12)) + blob(w * 1.02, h * 0.92, R * 0.2, soft, o(0.85)) + blob(w * 0.12, h * 0.06, R * 0.14, soft, o(0.85));
      break;
    }
    case "halo": {
      defs = `<radialGradient id="g1"><stop offset="0" stop-color="${a}" stop-opacity="${o(0.26)}"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient><radialGradient id="g2"><stop offset="0" stop-color="${a2}" stop-opacity="${o(0.22)}"/><stop offset="1" stop-color="${a2}" stop-opacity="0"/></radialGradient><radialGradient id="g3"><stop offset="0" stop-color="${soft}" stop-opacity="${o(0.9)}"/><stop offset="1" stop-color="${soft}" stop-opacity="0"/></radialGradient>`;
      const R = Math.max(w, h);
      body = `<circle cx="${f1(w * 0.92)}" cy="${f1(h * 0.08)}" r="${f1(R * 0.42)}" fill="url(#g1)"/><circle cx="${f1(w * 0.05)}" cy="${f1(h * 0.95)}" r="${f1(R * 0.38)}" fill="url(#g2)"/><circle cx="${f1(w * 0.6)}" cy="${f1(h * 1.05)}" r="${f1(R * 0.3)}" fill="url(#g3)"/>`;
      break;
    }
    case "kente": {
      const s = f1(96 * u), q = (n: number) => f1(n * u);
      defs = `<pattern id="p" width="${s}" height="${s}" patternUnits="userSpaceOnUse">
<rect width="${s}" height="${q(10)}" fill="${a}" fill-opacity="${o(0.22)}"/><rect y="${q(12)}" width="${s}" height="${q(3)}" fill="${ink}" fill-opacity="${o(0.16)}"/>
<g fill="${a2}" fill-opacity="${o(0.2)}"><rect x="0" y="${q(20)}" width="${q(12)}" height="${q(12)}"/><rect x="${q(24)}" y="${q(20)}" width="${q(12)}" height="${q(12)}"/><rect x="${q(48)}" y="${q(20)}" width="${q(12)}" height="${q(12)}"/><rect x="${q(72)}" y="${q(20)}" width="${q(12)}" height="${q(12)}"/></g>
<rect x="${q(44)}" y="${q(40)}" width="${q(8)}" height="${q(56)}" fill="${ink}" fill-opacity="${o(0.1)}"/><rect x="${q(4)}" y="${q(40)}" width="${q(4)}" height="${q(56)}" fill="${a}" fill-opacity="${o(0.14)}"/>
<path d="M ${q(56)} ${q(76)} l ${q(8)} ${q(-8)} l ${q(8)} ${q(8)} l ${q(8)} ${q(-8)} l ${q(8)} ${q(8)}" fill="none" stroke="${a}" stroke-opacity="${o(0.26)}" stroke-width="${q(2.4)}"/></pattern>`;
      body = `<rect width="${w}" height="${h}" fill="url(#p)"/>`;
      break;
    }
    case "bogolan": {
      const s = f1(84 * u), q = (n: number) => f1(n * u);
      defs = `<pattern id="p" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><g fill="${ink}" fill-opacity="${o(0.17)}">${[10, 31, 52, 73].map((x) => `<circle cx="${q(x)}" cy="${q(9)}" r="${q(2.6)}"/>`).join("")}</g>
<path d="M 0 ${q(30)} l ${q(10.5)} ${q(-8)} l ${q(10.5)} ${q(8)} l ${q(10.5)} ${q(-8)} l ${q(10.5)} ${q(8)} l ${q(10.5)} ${q(-8)} l ${q(10.5)} ${q(8)} l ${q(10.5)} ${q(-8)} l ${q(10.5)} ${q(8)}" fill="none" stroke="${ink}" stroke-opacity="${o(0.17)}" stroke-width="${q(2.2)}"/>
<path d="M ${q(14)} ${q(46)} l ${q(12)} ${q(12)} M ${q(26)} ${q(46)} l ${q(-12)} ${q(12)} M ${q(56)} ${q(46)} l ${q(12)} ${q(12)} M ${q(68)} ${q(46)} l ${q(-12)} ${q(12)}" stroke="${a}" stroke-opacity="${o(0.24)}" stroke-width="${q(2.2)}" stroke-linecap="round"/>
<path d="M ${q(4)} ${q(72)} h ${q(14)} M ${q(25)} ${q(72)} h ${q(14)} M ${q(46)} ${q(72)} h ${q(14)} M ${q(67)} ${q(72)} h ${q(14)}" stroke="${ink}" stroke-opacity="${o(0.15)}" stroke-width="${q(3)}" stroke-linecap="round"/></pattern>`;
      body = `<rect width="${w}" height="${h}" fill="url(#p)"/>`;
      break;
    }
    case "deco": {
      const R = 30 * u;
      for (let row = -1, y = -R; y < h + R; row++, y += R / 2) for (let x = (row % 2 ? R : 0) - 2 * R; x < w + 2 * R; x += 2 * R) {
        body += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(R)}" fill="${c.bg}" stroke="${a}" stroke-opacity="${o(0.26)}" stroke-width="${f1(1.4 * u)}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(R * 0.7)}" fill="none" stroke="${a}" stroke-opacity="${o(0.2)}" stroke-width="${f1(1.2 * u)}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(R * 0.4)}" fill="none" stroke="${a}" stroke-opacity="${o(0.16)}" stroke-width="${f1(u)}"/>`;
      }
      break;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>`;
}

export const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** The colour a page really shows behind its content: a full-page shape or picture, else the page colour. */
export function pageTone(doc: DesignDoc, page: DesignPage): string {
  let tone = /^#[0-9a-f]{3,6}$/i.test(page.bg) ? page.bg : "#ffffff";
  for (const e of page.elements) if (covers(doc, e) && e.type === "shape" && /^#[0-9a-f]{3,6}$/i.test(e.fill) && e.opacity > 0.9) tone = e.fill;
  return tone;
}
const covers = (doc: DesignDoc, e: { x: number; y: number; w: number; h: number; rot?: number }) => !e.rot && e.x <= 2 && e.y <= 2 && e.x + e.w >= doc.w - 2 && e.y + e.h >= doc.h - 2;
/** Index right above the page's full-page background shapes / pictures: where a motif or a 3D decor goes. */
export function decorIndex(doc: DesignDoc, page: DesignPage): number {
  let at = 0;
  page.elements.forEach((e, i) => { if ((e.type === "shape" || e.type === "image") && covers(doc, e)) at = i + 1; });
  return at;
}

/** Colours of a motif on a given page: lines turn light on a dark page. */
export function colorsFor(doc: DesignDoc, page: DesignPage, base: { ink: string; accent: string; soft: string }): Colors {
  const bg = pageTone(doc, page); const dark = luminance(bg) < 0.45;
  return dark ? { ink: "#ffffff", accent: luminance(base.accent) < 0.35 ? shiftHue(base.accent, 0, 0.3) : base.accent, soft: shiftHue(bg, 0, 0.08), bg } : { ink: base.ink, accent: base.accent, soft: base.soft, bg };
}

/** main / second: the user's own colours for the motif (« Couleurs du motif »), else the palette's. */
export type PatternRef = { id: PatternId; level: number; main?: string; second?: string };
/** The page colours with the motif's own colours on top: main = shapes and fills, second = lines and dots. */
export function patternColors(c: Colors, ref: { main?: string; second?: string }): Colors {
  const dark = luminance(c.bg) < 0.45;
  return {
    ...c,
    ...(ref.main ? { accent: ref.main, soft: shiftHue(ref.main, 0, dark ? 0.12 : 0.38) } : {}),
    ...(ref.second ? { ink: ref.second } : {}),
  };
}
/** Puts (or replaces) the pattern motif on the given pages. */
export function setPattern(doc: DesignDoc, pages: DesignPage[], ref: PatternRef, base: { ink: string; accent: string; soft: string }) {
  for (const p of pages) {
    const src = svgUrl(patternSvg(ref.id, doc.w, doc.h, patternColors(colorsFor(doc, p, base), ref), ref.level));
    const cur = p.elements.find((e): e is ImageEl => e.type === "image" && !!e.motif);
    if (cur) { cur.src = src; cur.fit = "fill"; cur.pattern = ref; delete cur.filter; }
    else p.elements.splice(decorIndex(doc, p), 0, { id: uid(), type: "image", x: 0, y: 0, w: doc.w, h: doc.h, src, radius: 0, motif: true, fit: "fill", pattern: ref });
  }
}

export type Decor = { pattern: PatternId | null; level: number; obj: string | null; finish: Finish; main?: string; second?: string };
export const NO_DECOR: Decor = { pattern: null, level: 1.15, obj: null, finish: "brillant" };

/** The 3D object shown with a chosen one, for a second, smaller decoration. */
const companion = (obj: string) => (obj === "sphere" ? "donut" : "sphere");

/** Adds the Style step's decor to a freshly built document: the motif on every page, 3D objects on the cover (a large
 *  one and a small one) and one small object on the other pages, all under the template's texts and pictures. */
export async function applyDecor(doc: DesignDoc, decor: Decor, base: { ink: string; accent: string; soft: string }): Promise<DesignDoc> {
  if (!decor.pattern && !decor.obj) return doc;
  const next: DesignDoc = JSON.parse(JSON.stringify(doc)) as DesignDoc;
  if (decor.pattern) setPattern(next, next.pages, { id: decor.pattern, level: decor.level, ...(decor.main ? { main: decor.main } : {}), ...(decor.second ? { second: decor.second } : {}) }, base);
  if (decor.obj) {
    const m = Math.min(next.w, next.h);
    const big = await render3D(decor.obj, base.accent, decor.finish, 560);
    const small = await render3D(companion(decor.obj), shiftHue(base.accent, 14, 0.1), decor.finish, 320);
    next.pages.forEach((p, i) => {
      const at = decorIndex(next, p);
      const els: ImageEl[] = [];
      if (i === 0) {
        const S = m * 0.5, s = m * 0.17;
        els.push({ id: uid(), type: "image", x: Math.round(next.w - S * 0.78), y: Math.round(next.h - S * 0.8), w: Math.round(S), h: Math.round(S), src: big, radius: 0 });
        els.push({ id: uid(), type: "image", x: Math.round(next.w - s * 1.5), y: Math.round(s * 0.35), w: Math.round(s), h: Math.round(s), src: small, radius: 0 });
      } else {
        const s = m * 0.2, right = i % 2 === 1;
        els.push({ id: uid(), type: "image", x: Math.round(right ? next.w - s * 0.72 : -s * 0.28), y: Math.round(next.h - s * 0.75), w: Math.round(s), h: Math.round(s), src: i % 2 ? big : small, radius: 0 });
      }
      // Right above the motif (or the full-page background): under every text of the template.
      const motifAt = p.elements.findIndex((e) => e.type === "image" && e.motif);
      p.elements.splice(motifAt >= 0 ? motifAt + 1 : at, 0, ...els);
    });
  }
  return next;
}
