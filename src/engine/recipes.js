/** Procedural, tileable PBR texture recipes — pure functions, no DOM / three.js (runs in Web Workers). */

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

export class Noise {
  constructor(seed = 1) {
    const r = rng(seed * 9973 + 17);
    this.p = new Float32Array(256 * 256);
    for (let i = 0; i < this.p.length; i++) this.p[i] = r();
  }
  // tileable value noise: period = lattice cells across the texture (integer)
  v(x, y, px, py = px) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px;
    const y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
    const p = this.p;
    const a = p[(y0 & 255) * 256 + (x0 & 255)], b = p[(y0 & 255) * 256 + (x1 & 255)];
    const c = p[(y1 & 255) * 256 + (x0 & 255)], d = p[(y1 & 255) * 256 + (x1 & 255)];
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  }
  // u,v in [0,1); fx,fy = base frequency (cells across)
  fbm(u, v, fx, fy = fx, oct = 4) {
    let s = 0, amp = 0.5, f = 1, n = 0;
    for (let o = 0; o < oct; o++) {
      s += amp * this.v(u * fx * f, v * fy * f, fx * f, fy * f);
      n += amp; amp *= 0.5; f *= 2;
    }
    return s / n;
  }
}

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const mix = (a, b, t) => a + (b - a) * t;
const hash2 = (i, j, s = 0) => {
  const h = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453;
  return h - Math.floor(h);
};

/**
 * Generate pixel data for a recipe. Returns RGBA colour and a packed map:
 * R = height (bump), G = roughness — matching what three.js samples for bumpMap (.x) and roughnessMap (.g).
 */
export function genPixels(size, fn) {
  const n = size * size; const color = new Uint8Array(n * 4); const rb = new Uint8Array(n * 4);
  const out = [0, 0, 0, 0.5, 0.5];
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      out[3] = 0.5; out[4] = 0.5;
      fn(x / size, v, out, x, y);
      const k = (y * size + x) * 4;
      color[k] = clamp01(out[0]) * 255; color[k + 1] = clamp01(out[1]) * 255; color[k + 2] = clamp01(out[2]) * 255; color[k + 3] = 255;
      rb[k] = clamp01(out[4]) * 255; rb[k + 1] = clamp01(out[3]) * 255; rb[k + 2] = 0; rb[k + 3] = 255;
    }
  }
  return { color, rb };
}

/** Tile grid helper: returns cell indices, local coords and grout flag. */
function grid(u, v, cols, rows, grout, stagger = 0) {
  let gy = v * rows;
  const j = Math.floor(gy);
  let gx = u * cols + (j % 2 ? stagger : 0);
  gx = ((gx % cols) + cols) % cols;
  const i = Math.floor(gx);
  const fu = gx - i, fv = gy - j;
  const gu = grout * cols, gv = grout * rows;
  const ed = Math.min(fu / gu, (1 - fu) / gu, fv / gv, (1 - fv) / gv); // >1 inside tile
  return { i, j, fu, fv, isGrout: ed < 1, edge: ed };
}

// ------------------------------------------------------------------------------- texture recipes
const N1 = new Noise(1), N2 = new Noise(2), N3 = new Noise(3), N4 = new Noise(4), N5 = new Noise(5);

export const RECIPES = {
  plaster: { size: 256, fn(u, v, o) {
    const n = N1.fbm(u, v, 8, 8, 5);
    const c = 0.93 + n * 0.07;
    o[0] = o[1] = o[2] = c; o[3] = 0.88 + n * 0.1; o[4] = 0.5 + (n - 0.5) * 0.6;
  } },
  extPaint: { size: 256, fn(u, v, o) {
    const n = N2.fbm(u, v, 16, 16, 5), m = N3.fbm(u, v, 4, 4, 3);
    const c = 0.9 + n * 0.08 + (m - 0.5) * 0.04;
    o[0] = o[1] = o[2] = c; o[3] = 0.92; o[4] = n;
  } },
  vitrified: { size: 1024, fn(u, v, o) {
    // 2 × 2 tiles of 600 mm (texture spans 1.2 m), soft-beige marble look
    const g = grid(u, v, 2, 2, 0.0022);
    if (g.isGrout) { o[0] = 0.72; o[1] = 0.69; o[2] = 0.64; o[3] = 0.85; o[4] = 0.2; return; }
    const s = g.i * 2 + g.j;
    const n = N1.fbm(u + s * 0.37, v + s * 0.21, 6, 6, 5);
    const vein = Math.pow(1 - Math.abs(Math.sin((u * 3 + v * 1.4 + n * 2.6 + s) * 3.1)), 18);
    const cloud = N2.fbm(u, v, 3, 3, 4);
    const b = 0.9 + cloud * 0.06;
    o[0] = b - vein * 0.18; o[1] = b * 0.975 - vein * 0.18; o[2] = b * 0.93 - vein * 0.16;
    o[3] = 0.12 + cloud * 0.06; o[4] = 0.6;
  } },
  kitchenFloor: { size: 512, fn(u, v, o) {
    const g = grid(u, v, 2, 2, 0.003);
    if (g.isGrout) { o[0] = o[1] = o[2] = 0.38; o[3] = 0.9; o[4] = 0.2; return; }
    const s = g.i * 2 + g.j;
    const n = N3.fbm(u + s * 0.3, v, 10, 10, 5);
    const c = 0.6 + n * 0.12 + hash2(g.i, g.j) * 0.03;
    o[0] = c; o[1] = c * 0.97; o[2] = c * 0.92; o[3] = 0.32 + n * 0.1; o[4] = 0.6;
  } },
  woodFloor: { size: 1024, fn(u, v, o) {
    // engineered oak planks 200 mm × 1200 mm, staggered (texture spans 1.2 m)
    const cols = 6; const pi = Math.floor(u * cols); const fu = u * cols - pi;
    const off = hash2(pi, 7) * 1.0; const pv = (v + off) % 1; const pj = Math.floor((v + off) * 1.0);
    const seam = fu < 0.012 || fu > 0.988 || pv < 0.004 || pv > 0.996;
    const tone = hash2(pi, pj, 3);
    const grain = N1.fbm(u * 0.25 + pi * 0.13, v, 6, 90, 4);
    const ring = Math.pow(Math.abs(Math.sin((grain * 7 + fu * 3) * 3.14)), 0.6);
    const base = 0.5 + tone * 0.12;
    let r = base * 1.0, gg = base * 0.72, b = base * 0.5;
    const d = 0.86 + ring * 0.14;
    r *= d; gg *= d; b *= d;
    if (seam) { r *= 0.55; gg *= 0.55; b *= 0.55; }
    o[0] = r; o[1] = gg; o[2] = b; o[3] = seam ? 0.9 : 0.42 + grain * 0.15; o[4] = seam ? 0.1 : 0.5 + ring * 0.2;
  } },
  deckFloor: { size: 512, fn(u, v, o) {
    const cols = 8; const pi = Math.floor(u * cols); const fu = u * cols - pi;
    const seam = fu < 0.03 || fu > 0.97;
    const grain = N4.fbm(u * 0.3 + pi * 0.2, v, 8, 60, 4);
    const tone = hash2(pi, 3);
    const base = 0.36 + tone * 0.06 + grain * 0.08;
    o[0] = base; o[1] = base * 0.74; o[2] = base * 0.56;
    if (seam) { o[0] *= 0.5; o[1] *= 0.5; o[2] *= 0.5; }
    o[3] = 0.6; o[4] = seam ? 0.1 : 0.5 + grain * 0.3;
  } },
  stoneFloor: { size: 512, fn(u, v, o) {
    // natural Kota-type limestone 600 × 600, greenish grey
    const g = grid(u, v, 2, 2, 0.004);
    if (g.isGrout) { o[0] = 0.3; o[1] = 0.31; o[2] = 0.3; o[3] = 0.95; o[4] = 0.1; return; }
    const s = hash2(g.i, g.j, 9);
    const n = N5.fbm(u, v, 12, 12, 5), m = N2.fbm(u + s, v, 3, 3, 3);
    const c = 0.46 + n * 0.12 + m * 0.08 + s * 0.05;
    o[0] = c * 0.92; o[1] = c * 0.98; o[2] = c * 0.9; o[3] = 0.55 + n * 0.2; o[4] = 0.45 + n * 0.25;
  } },
  terraceFloor: { size: 512, fn(u, v, o) {
    const g = grid(u, v, 4, 4, 0.006);
    if (g.isGrout) { o[0] = o[1] = o[2] = 0.45; o[3] = 1; o[4] = 0.1; return; }
    const n = N3.fbm(u, v, 20, 20, 4);
    const c = 0.78 + n * 0.1 - hash2(g.i, g.j) * 0.05;
    o[0] = c; o[1] = c * 0.98; o[2] = c * 0.95; o[3] = 0.85; o[4] = 0.4 + n * 0.3;
  } },
  bathFloor: { size: 512, fn(u, v, o) {
    const g = grid(u, v, 4, 4, 0.006);
    if (g.isGrout) { o[0] = o[1] = o[2] = 0.55; o[3] = 0.9; o[4] = 0.2; return; }
    const n = N4.fbm(u, v, 24, 24, 4);
    const c = 0.42 + n * 0.1 + hash2(g.i, g.j) * 0.03;
    o[0] = c; o[1] = c * 0.98; o[2] = c * 0.96; o[3] = 0.55 + n * 0.2; o[4] = 0.4 + n * 0.4;
  } },
  bathWall: { size: 512, fn(u, v, o) {
    // 300 × 600 glossy wall tiles (texture spans 1.2 m): 4 cols × 2 rows
    const g = grid(u, v, 4, 2, 0.0035);
    if (g.isGrout) { o[0] = o[1] = o[2] = 0.86; o[3] = 0.8; o[4] = 0.2; return; }
    const n = N1.fbm(u, v, 8, 8, 4);
    const vein = Math.pow(1 - Math.abs(Math.sin((u * 2 - v + n * 2) * 6)), 30);
    const c = 0.92 + n * 0.04 - hash2(g.i, g.j) * 0.03;
    o[0] = c - vein * 0.08; o[1] = c - vein * 0.08; o[2] = c * 0.99 - vein * 0.06; o[3] = 0.08; o[4] = 0.6;
  } },
  bathAccent: { size: 512, fn(u, v, o) {
    // dark stone-look feature wall in showers
    const g = grid(u, v, 2, 4, 0.004);
    if (g.isGrout) { o[0] = o[1] = o[2] = 0.25; o[3] = 0.8; o[4] = 0.2; return; }
    const n = N2.fbm(u, v, 6, 6, 5);
    const vein = Math.pow(1 - Math.abs(Math.sin((u + v * 2 + n * 3) * 5)), 24);
    const c = 0.2 + n * 0.06;
    o[0] = c + vein * 0.35; o[1] = c * 0.97 + vein * 0.33; o[2] = c * 0.93 + vein * 0.3; o[3] = 0.15; o[4] = 0.6;
  } },
  backsplash: { size: 512, fn(u, v, o) {
    // subway tiles 75 × 300 (texture spans 0.6 m): 2 cols × 8 rows, staggered
    const g = grid(u, v, 2, 8, 0.004, 0.5);
    if (g.isGrout) { o[0] = o[1] = o[2] = 0.7; o[3] = 0.8; o[4] = 0.1; return; }
    const bevel = clamp01((g.edge - 1) / 4);
    const c = 0.88 + hash2(g.i, g.j) * 0.05;
    o[0] = c * 0.86; o[1] = c * 0.92; o[2] = c * 0.9; o[3] = 0.06; o[4] = 0.3 + bevel * 0.5;
  } },
  marble: { size: 1024, fn(u, v, o) {
    const n = N3.fbm(u, v, 4, 4, 6), n2 = N4.fbm(u, v, 12, 12, 4);
    const vein = Math.pow(1 - Math.abs(Math.sin((u * 2.2 + v * 0.8 + n * 3.5) * 4)), 14);
    const vein2 = Math.pow(1 - Math.abs(Math.sin((u * 0.6 - v * 1.7 + n2 * 2) * 9)), 30);
    const c = 0.94 + n2 * 0.04;
    o[0] = c - vein * 0.32 - vein2 * 0.1; o[1] = c - vein * 0.32 - vein2 * 0.1; o[2] = c * 0.99 - vein * 0.29 - vein2 * 0.09;
    o[3] = 0.1; o[4] = 0.5;
  } },
  granite: { size: 512, fn(u, v, o) {
    const n = N5.fbm(u, v, 64, 64, 3), m = N1.fbm(u, v, 8, 8, 4);
    const fleck = hash2(Math.floor(u * 512), Math.floor(v * 512));
    let c = 0.07 + m * 0.05;
    if (fleck > 0.985) c += 0.35; else if (n > 0.62) c += 0.08;
    o[0] = c; o[1] = c * 0.98; o[2] = c * 1.02; o[3] = 0.16; o[4] = 0.5;
  } },
  graniteLight: { size: 512, fn(u, v, o) {
    const n = N2.fbm(u, v, 48, 48, 3), m = N3.fbm(u, v, 6, 6, 4);
    const fl = hash2(Math.floor(u * 512), Math.floor(v * 512), 4);
    let c = 0.62 + m * 0.1;
    if (n > 0.6) c -= 0.25; if (fl > 0.97) c -= 0.3;
    o[0] = c; o[1] = c * 0.95; o[2] = c * 0.9; o[3] = 0.25; o[4] = 0.5;
  } },
  fabric: { size: 256, fn(u, v, o, x, y) {
    const weave = ((x % 4 < 2) ^ (y % 4 < 2)) ? 1 : 0;
    const n = N1.fbm(u, v, 32, 32, 3);
    const c = 0.82 + weave * 0.06 + n * 0.12;
    o[0] = o[1] = o[2] = c; o[3] = 0.95; o[4] = 0.4 + weave * 0.3 + n * 0.2;
  } },
  linen: { size: 256, fn(u, v, o) {
    const sl = N2.fbm(u, v, 4, 128, 3) * 0.6 + N3.fbm(u, v, 128, 4, 3) * 0.4;
    const c = 0.86 + sl * 0.12;
    o[0] = o[1] = o[2] = c; o[3] = 0.95; o[4] = sl;
  } },
  wood: { size: 512, fn(u, v, o) {
    // teak / walnut furniture grain (along v)
    const g = N4.fbm(u, v, 4, 40, 5);
    const ring = Math.pow(Math.abs(Math.sin((g * 9 + u * 2) * 3.14)), 0.5);
    const b = 0.42 + ring * 0.12 + g * 0.06;
    o[0] = b; o[1] = b * 0.66; o[2] = b * 0.42; o[3] = 0.5 + ring * 0.1; o[4] = 0.4 + ring * 0.3;
  } },
  woodLight: { size: 512, fn(u, v, o) {
    const g = N5.fbm(u, v, 3, 36, 5);
    const ring = Math.pow(Math.abs(Math.sin((g * 8 + u * 1.5) * 3.14)), 0.5);
    const b = 0.72 + ring * 0.08 + g * 0.05;
    o[0] = b; o[1] = b * 0.8; o[2] = b * 0.62; o[3] = 0.55; o[4] = 0.4 + ring * 0.2;
  } },
  brushed: { size: 256, fn(u, v, o) {
    const n = N1.fbm(u, v, 2, 200, 2);
    const c = 0.78 + n * 0.12;
    o[0] = o[1] = o[2] = c; o[3] = 0.3 + n * 0.12; o[4] = n;
  } },
  stoneCladding: { size: 512, fn(u, v, o) {
    // stacked ledgestone strips (texture spans 1.2 m)
    const rows = 14; const j = Math.floor(v * rows); const fv = v * rows - j;
    const len = 2 + Math.floor(hash2(j, 1) * 3);
    const gx = u * len + hash2(j, 2); const i = Math.floor(gx); const fu = gx - i;
    const joint = fv < 0.06 || fu < 0.012;
    const t = hash2(i % len, j, 5);
    const n = N2.fbm(u, v, 30, 30, 4);
    const base = 0.38 + t * 0.2 + n * 0.12;
    const warm = hash2(i, j, 8);
    o[0] = base * (0.95 + warm * 0.12); o[1] = base * 0.93; o[2] = base * (0.88 - warm * 0.05);
    if (joint) { o[0] *= 0.35; o[1] *= 0.35; o[2] *= 0.35; }
    o[3] = 0.85; o[4] = joint ? 0.05 : 0.45 + n * 0.4 + (fv - 0.5) * 0.1;
  } },
  plinthStone: { size: 256, fn(u, v, o) {
    const n = N3.fbm(u, v, 16, 16, 4);
    const c = 0.24 + n * 0.1;
    o[0] = c; o[1] = c; o[2] = c * 1.02; o[3] = 0.6; o[4] = n;
  } },
  concrete: { size: 256, fn(u, v, o) {
    const n = N4.fbm(u, v, 12, 12, 5), m = N5.fbm(u, v, 3, 3, 3);
    const c = 0.6 + n * 0.12 + m * 0.06;
    o[0] = c; o[1] = c * 0.99; o[2] = c * 0.97; o[3] = 0.9; o[4] = n;
  } },
  grass: { size: 512, fn(u, v, o) {
    const n = N1.fbm(u, v, 64, 64, 3), m = N2.fbm(u, v, 6, 6, 4), k = N3.fbm(u, v, 20, 20, 3);
    const b = 0.22 + n * 0.18;
    o[0] = b * (0.5 + m * 0.3); o[1] = b * (1.0 + k * 0.25); o[2] = b * 0.32; o[3] = 0.95; o[4] = n;
  } },
  paver: { size: 512, fn(u, v, o) {
    // 200 × 100 running-bond concrete pavers (texture spans 1.2 m)
    const g = grid(u, v, 6, 12, 0.003, 0.5);
    const n = N4.fbm(u, v, 24, 24, 3);
    if (g.isGrout) { o[0] = 0.28; o[1] = 0.27; o[2] = 0.25; o[3] = 1; o[4] = 0.05; return; }
    const t = hash2(g.i, g.j, 2);
    const c = 0.48 + t * 0.12 + n * 0.08;
    const warm = t > 0.7 ? 0.06 : 0;
    o[0] = c + warm; o[1] = c * 0.97; o[2] = c * 0.92 - warm; o[3] = 0.85; o[4] = 0.4 + n * 0.3;
  } },
  asphalt: { size: 512, fn(u, v, o) {
    const n = N5.fbm(u, v, 80, 80, 3), m = N1.fbm(u, v, 5, 5, 3);
    const c = 0.16 + n * 0.08 + m * 0.04 + (hash2(Math.floor(u * 512), Math.floor(v * 512)) > 0.97 ? 0.12 : 0);
    o[0] = c; o[1] = c; o[2] = c * 1.03; o[3] = 0.92; o[4] = n;
  } },
  soil: { size: 256, fn(u, v, o) {
    const n = N2.fbm(u, v, 40, 40, 4);
    const c = 0.2 + n * 0.15;
    o[0] = c * 1.1; o[1] = c * 0.8; o[2] = c * 0.6; o[3] = 1; o[4] = n;
  } },
  pebbles: { size: 512, fn(u, v, o) {
    const cells = 28; const gx = u * cells, gy = v * cells; const ix = Math.floor(gx), iy = Math.floor(gy);
    let best = 9, bi = 0, bj = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const cx = ix + a + hash2(ix + a, iy + b, 1), cy = iy + b + hash2(ix + a, iy + b, 2);
      const d = (gx - cx) ** 2 + (gy - cy) ** 2; if (d < best) { best = d; bi = ix + a; bj = iy + b; }
    }
    const t = hash2(bi, bj, 3); const c = 0.55 + t * 0.35; const sh = clamp01(1 - best * 2.2);
    o[0] = c * (0.6 + sh * 0.5); o[1] = c * (0.58 + sh * 0.48); o[2] = c * (0.55 + sh * 0.45); o[3] = 0.5; o[4] = sh;
  } },
  rattan: { size: 256, fn(u, v, o, x, y) {
    const a = Math.sin((u + v) * 80 * Math.PI), b = Math.sin((u - v) * 80 * Math.PI);
    const w = (a > 0) ^ (b > 0) ? 1 : 0;
    const n = N3.fbm(u, v, 30, 30, 2);
    const c = 0.45 + w * 0.15 + n * 0.1;
    o[0] = c; o[1] = c * 0.75; o[2] = c * 0.5; o[3] = 0.8; o[4] = 0.3 + w * 0.5;
  } },
};

