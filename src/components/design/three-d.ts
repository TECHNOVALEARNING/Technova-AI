// 3D objects for Créativité: a tiny ray-marcher in the browser draws glossy, matte, chrome or glass shapes (sphere,
// torus, ring, rounded cube, cylinder, cone, pill, diamond, blob, dome, arch) in the palette colours, lit from the top
// left, as transparent PNG pictures — TechNova's own renders, nothing downloaded. Distance functions after Inigo
// Quilez's public formulas. Pictures are cached per shape / colour / finish / size.

export type Finish = "brillant" | "mat" | "chrome" | "verre";
export const FINISHES: { id: Finish; fr: string; en: string }[] = [
  { id: "brillant", fr: "Brillant", en: "Glossy" }, { id: "mat", fr: "Mat", en: "Matte" },
  { id: "chrome", fr: "Chrome", en: "Chrome" }, { id: "verre", fr: "Verre", en: "Glass" },
];
export const SHAPES_3D: { id: string; fr: string; en: string }[] = [
  { id: "sphere", fr: "Sphère", en: "Sphere" }, { id: "donut", fr: "Tore", en: "Torus" }, { id: "anneau", fr: "Anneau", en: "Ring" },
  { id: "cube", fr: "Cube", en: "Cube" }, { id: "cylindre", fr: "Cylindre", en: "Cylinder" }, { id: "cone", fr: "Cône", en: "Cone" },
  { id: "pilule", fr: "Pilule", en: "Pill" }, { id: "diamant", fr: "Diamant", en: "Diamond" }, { id: "blob", fr: "Forme organique", en: "Blob" },
  { id: "dome", fr: "Dôme", en: "Dome" }, { id: "arche", fr: "Arche", en: "Arch" }, { id: "duo", fr: "Sphère et anneau", en: "Sphere and ring" },
];

type V3 = [number, number, number];
const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
const len2 = (x: number, y: number) => Math.sqrt(x * x + y * y);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Rotation (X then Y then Z), applied to the point before the distance function. */
function rot(ax: number, ay: number, az: number) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
  return (x: number, y: number, z: number): V3 => {
    let y1 = y * cx - z * sx, z1 = y * sx + z * cx;
    const x2 = x * cy + z1 * sy; z1 = -x * sy + z1 * cy;
    const x3 = x2 * cz - y1 * sz; y1 = x2 * sz + y1 * cz;
    return [x3, y1, z1];
  };
}
const torus = (x: number, y: number, z: number, R: number, r: number) => len2(len2(x, z) - R, y) - r;
const sphere = (x: number, y: number, z: number, r: number) => len3(x, y, z) - r;

function sdf(shape: string): (x: number, y: number, z: number) => number {
  switch (shape) {
    case "donut": { const R = rot(1.05, 0, 0.25); return (x, y, z) => { const p = R(x, y, z); return torus(p[0], p[1], p[2], 0.7, 0.34); }; }
    case "anneau": { const R = rot(1.2, 0, 0.45); return (x, y, z) => { const p = R(x, y, z); return torus(p[0], p[1], p[2], 0.84, 0.13); }; }
    case "cube": { const R = rot(0.55, 0.72, 0); return (x, y, z) => { const p = R(x, y, z); const b = 0.6, rr = 0.14; const qx = Math.abs(p[0]) - b, qy = Math.abs(p[1]) - b, qz = Math.abs(p[2]) - b; return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - rr; }; }
    case "cylindre": { const R = rot(0.5, 0, 0.3); return (x, y, z) => { const p = R(x, y, z); const dx = len2(p[0], p[2]) - 0.52, dy = Math.abs(p[1]) - 0.6; return Math.min(Math.max(dx, dy), 0) + len2(Math.max(dx, 0), Math.max(dy, 0)) - 0.1; }; }
    case "cone": {
      const R = rot(-0.38, 0, 0.22); const r1 = 0.72, r2 = 0.06, h = 1.45, b = (r1 - r2) / h, a = Math.sqrt(1 - b * b);
      return (x, y, z) => { const p = R(x, y, z); const qx = len2(p[0], p[2]), qy = p[1] + 0.62; const k = -b * qx + a * qy; if (k < 0) return len2(qx, qy) - r1; if (k > a * h) return len2(qx, qy - h) - r2; return qx * a + qy * b - r1; };
    }
    case "pilule": { const R = rot(0.3, 0.4, 0.62); return (x, y, z) => { const p = R(x, y, z); const t = clamp(p[0], -0.55, 0.55); return len3(p[0] - t, p[1], p[2]) - 0.42; }; }
    case "diamant": { const R = rot(0.28, 0.5, 0); return (x, y, z) => { const p = R(x, y, z); return (Math.abs(p[0]) + Math.abs(p[1]) * 0.85 + Math.abs(p[2]) - 1.02) * 0.577 - 0.03; }; }
    case "blob": return (x, y, z) => (len3(x, y, z) - 0.86 - 0.13 * Math.sin(3.1 * x + 0.5) * Math.sin(2.7 * y + 0.3) * Math.sin(3.3 * z + 1)) * 0.7;
    case "dome": { const R = rot(0.42, 0, 0.1); return (x, y, z) => { const p = R(x, y, z); const yy = p[1] + 0.35; return Math.max(len3(p[0], yy, p[2]) - 1, -yy) - 0.0; }; }
    case "arche": { const R = rot(0.15, 0.55, 0); return (x, y, z) => { const p = R(x, y, z); const yy = p[1] + 0.35; return Math.max(len2(len2(p[0], yy) - 0.72, p[2]) - 0.26, -yy); }; }
    case "duo": { const R = rot(1.25, 0, -0.35); return (x, y, z) => { const p = R(x, y, z); return Math.min(sphere(x, y, z, 0.62), torus(p[0], p[1], p[2], 0.98, 0.07)); }; }
    default: return (x, y, z) => sphere(x, y, z, 1);
  }
}

const hex = (h: string): V3 => { const m = /^#?([0-9a-f]{6})$/i.exec(h); const s = m ? m[1]! : "6366f1"; return [parseInt(s.slice(0, 2), 16) / 255, parseInt(s.slice(2, 4), 16) / 255, parseInt(s.slice(4, 6), 16) / 255]; };
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Second colour of the gradient: the accent turned 22° and a little lighter. */
function partner(c: V3): V3 {
  const [r, g, b] = c; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; const l = (mx + mn) / 2; const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 22 + 360) % 360; const L = clamp(l + 0.14, 0.1, 0.85), S = clamp(Math.max(s, 0.35));
  const C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs(((h / 60) % 2) - 1)), m = L - C / 2;
  const [R, G, B] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
  return [R + m, G + m, B + m];
}

const cache = new Map<string, string>();

/** Renders a shape as a square transparent PNG (data URL), size px. */
export async function render3D(shape: string, color: string, finish: Finish, size: number): Promise<string> {
  const key = `${shape}|${color}|${finish}|${size}`;
  const hit = cache.get(key); if (hit) return hit;
  await new Promise((r) => setTimeout(r, 0));
  const ss = size <= 160 ? 2 : 1.5; // supersampling
  const N = Math.round(size * ss);
  const big = document.createElement("canvas"); big.width = N; big.height = N;
  const ctx = big.getContext("2d")!;
  const img = ctx.createImageData(N, N); const px = img.data;
  const f = sdf(shape);
  const c1 = hex(color), c2 = partner(c1), dark = mix(c1, [0, 0, 0], 0.45);
  const L: V3 = (() => { const v: V3 = [-0.55, 0.72, -0.62]; const l = len3(...v); return [v[0] / l, v[1] / l, v[2] / l]; })();
  const H: V3 = (() => { const v: V3 = [L[0], L[1], L[2] - 1]; const l = len3(...v); return [v[0] / l, v[1] / l, v[2] / l]; })();
  const E = 1.32; // half of the view
  const eps = 0.0015;
  for (let j = 0; j < N; j++) {
    const y = E - (2 * E * (j + 0.5)) / N;
    for (let i = 0; i < N; i++) {
      const x = -E + (2 * E * (i + 0.5)) / N;
      if (x * x + y * y > 1.62) continue;
      let t = 0, hit = false; let z = -1.7;
      for (let k = 0; k < 96; k++) { z = -1.7 + t; const d = f(x, y, z); if (d < 0.0008) { hit = true; break; } t += d; if (t > 3.4) break; }
      if (!hit) continue;
      const nx = f(x + eps, y, z) - f(x - eps, y, z), ny = f(x, y + eps, z) - f(x, y - eps, z), nz = f(x, y, z + eps) - f(x, y, z - eps);
      const nl = len3(nx, ny, nz) || 1; const n: V3 = [nx / nl, ny / nl, nz / nl];
      const ndl = n[0] * L[0] + n[1] * L[1] + n[2] * L[2];
      const ndv = clamp(-n[2]);
      const spec = Math.pow(clamp(n[0] * H[0] + n[1] * H[1] + n[2] * H[2]), finish === "mat" ? 12 : 64);
      const rim = Math.pow(1 - ndv, 2.6);
      // Ambient occlusion: how buried the point is along its normal.
      let ao = 1; for (let s = 1; s <= 3; s++) { const hh = 0.06 * s; ao -= (hh - f(x + n[0] * hh, y + n[1] * hh, z + n[2] * hh)) * (0.9 / s); }
      ao = clamp(ao, 0.45, 1);
      const g = clamp(0.5 + 0.45 * n[1] - 0.25 * n[0]);
      const albedo = mix(dark, mix(c1, c2, clamp(g * 1.2 - 0.1)), clamp(0.35 + g));
      let col: V3; let alpha = 1;
      if (finish === "chrome") {
        const ry = -2 * n[2] * n[1]; // reflected ray's height (view along +z)
        const sky = mix(mix(c2, [1, 1, 1], 0.55), mix(c1, [1, 1, 1], 0.2), clamp(ry));
        const ground = mix(mix(dark, [0, 0, 0], 0.35), c1, clamp(1 + ry * 1.6));
        const env = ry > 0 ? sky : ground; const band = Math.exp(-Math.pow((ry - 0.06) * 9, 2)) * 0.55;
        col = mix(env, [1, 1, 1], band); col = mix(col, [1, 1, 1], spec * 0.9); col = col.map((v) => v * (0.75 + 0.25 * ao)) as V3;
      } else {
        const wrap = clamp((ndl + 0.45) / 1.45);
        const amb = 0.3 + 0.16 * (n[1] * 0.5 + 0.5);
        const k = (amb + 0.78 * wrap) * ao;
        col = albedo.map((v) => v * k) as V3;
        col = mix(col, mix(c2, [1, 1, 1], 0.5), rim * (finish === "mat" ? 0.12 : 0.38));
        col = mix(col, [1, 1, 1], spec * (finish === "mat" ? 0.1 : finish === "verre" ? 0.95 : 0.7));
        if (finish === "verre") { alpha = clamp(0.22 + rim * 0.7 + spec * 0.8); col = mix(mix(c1, c2, g), [1, 1, 1], 0.25 + spec * 0.7); }
      }
      const o = (j * N + i) * 4;
      px[o] = Math.round(clamp(col[0]) * 255); px[o + 1] = Math.round(clamp(col[1]) * 255); px[o + 2] = Math.round(clamp(col[2]) * 255); px[o + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const out = document.createElement("canvas"); out.width = size; out.height = size;
  const octx = out.getContext("2d")!; octx.imageSmoothingQuality = "high"; octx.drawImage(big, 0, 0, size, size);
  const url = out.toDataURL("image/png");
  cache.set(key, url);
  return url;
}
