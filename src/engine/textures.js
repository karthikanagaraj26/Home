import * as THREE from 'three';
import { Noise, RECIPES } from './recipes.js';

export { RECIPES, Noise };

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

/** Canvas-drawn textures (art, rug, foliage alpha, etc.) */
export function drawCanvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

export const CANVASES = {
  rug: () => drawCanvas(1024, 1024, (g, w, h) => {
    const n = new Noise(11);
    g.fillStyle = '#d9d0c1'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7a6a58'; g.lineWidth = 18; g.strokeRect(40, 40, w - 80, h - 80);
    g.strokeStyle = '#a99a85'; g.lineWidth = 4; g.strokeRect(80, 80, w - 160, h - 160);
    g.globalAlpha = 0.5; g.strokeStyle = '#8c7b66'; g.lineWidth = 3;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(140 + i * 95, 140); g.bezierCurveTo(300 + i * 40, 500, i * 90, 600, 160 + i * 90, h - 140); g.stroke(); }
    g.globalAlpha = 1;
    const img = g.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4; const f = 0.88 + n.fbm(x / w, y / h, 128, 128, 2) * 0.2;
      img.data[k] *= f; img.data[k + 1] *= f; img.data[k + 2] *= f;
    }
    g.putImageData(img, 0, 0);
  }),
  art: (seed, palette) => drawCanvas(512, 640, (g, w, h) => {
    const r = rng(seed);
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, palette[0]); grd.addColorStop(1, palette[1]);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) {
      g.globalAlpha = 0.25 + r() * 0.5; g.fillStyle = palette[2 + (i % (palette.length - 2))];
      g.beginPath();
      if (r() > 0.5) g.arc(r() * w, r() * h, 40 + r() * 160, 0, Math.PI * 2);
      else { g.ellipse(r() * w, r() * h, 60 + r() * 200, 20 + r() * 80, r() * 3, 0, Math.PI * 2); }
      g.fill();
    }
    g.globalAlpha = 0.6; g.strokeStyle = palette[palette.length - 1]; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, h * (0.4 + r() * 0.3)); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * 0.55 + Math.sin(x / 50 + seed) * 40); g.stroke();
    g.globalAlpha = 1;
  }),
  leaf: () => drawCanvas(256, 512, (g, w, h) => {
    // a single broad tropical leaf with midrib (alpha)
    g.clearRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, '#2f5a1e'); grd.addColorStop(0.5, '#4f8a2c'); grd.addColorStop(1, '#2c5520');
    g.fillStyle = grd;
    g.beginPath(); g.moveTo(w / 2, h - 4); g.bezierCurveTo(-w * 0.15, h * 0.6, w * 0.1, h * 0.08, w / 2, 4); g.bezierCurveTo(w * 0.9, h * 0.08, w * 1.15, h * 0.6, w / 2, h - 4); g.fill();
    g.strokeStyle = 'rgba(200,230,150,0.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 10); g.stroke();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(180,220,140,0.3)';
    for (let i = 1; i < 12; i++) { const y = h - i * (h / 13); g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w * 0.3, y - 20, w * 0.12, y - 40); g.moveTo(w / 2, y); g.quadraticCurveTo(w * 0.7, y - 20, w * 0.88, y - 40); g.stroke(); }
  }),
  frond: () => drawCanvas(256, 1024, (g, w, h) => {
    // coconut palm frond: rachis + many leaflets (alpha)
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#6b6a2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
    for (let i = 0; i < 90; i++) {
      const y = h - 30 - i * ((h - 40) / 90); const L = (w / 2 - 4) * Math.sin(Math.PI * (0.15 + 0.85 * (i / 90)));
      for (const s of [-1, 1]) {
        g.strokeStyle = i % 3 ? '#3f6e22' : '#4d7f2a'; g.lineWidth = 11;
        g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * L * 0.5, y - 14, w / 2 + s * L, y - 26); g.stroke();
      }
    }
  }),
  foliage: () => drawCanvas(512, 512, (g, w, h) => {
    // cluster of small leaves for shrubs / tree canopies (alpha)
    const r = rng(77); g.clearRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * w * 0.45;
      const x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d;
      const s = 10 + r() * 16; const sh = 0.6 + r() * 0.4;
      g.fillStyle = `rgb(${(40 + r() * 30) * sh | 0},${(85 + r() * 60) * sh | 0},${(25 + r() * 20) * sh | 0})`;
      g.save(); g.translate(x, y); g.rotate(r() * Math.PI * 2); g.beginPath(); g.ellipse(0, 0, s, s * 0.45, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }),
  flowers: () => drawCanvas(256, 256, (g, w, h) => {
    const r = rng(5); g.clearRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgb(${(50 + r() * 40) | 0},${(100 + r() * 50) | 0},${(35 + r() * 20) | 0})`; g.beginPath(); g.ellipse(r() * w, r() * h, 12, 5, r() * 3, 0, Math.PI * 2); g.fill(); }
    const cols = ['#e8455b', '#f29c38', '#f5d33b', '#ffffff', '#d64bb0'];
    for (let i = 0; i < 26; i++) { g.fillStyle = cols[i % cols.length]; const x = r() * w, y = r() * h; for (let p = 0; p < 5; p++) { g.beginPath(); g.ellipse(x + Math.cos(p * 1.26) * 5, y + Math.sin(p * 1.26) * 5, 5, 3, p * 1.26, 0, Math.PI * 2); g.fill(); } }
  }),
  bark: () => drawCanvas(256, 512, (g, w, h) => {
    g.fillStyle = '#6d6150'; g.fillRect(0, 0, w, h);
    const r = rng(3);
    for (let y = 0; y < h; y += 14 + r() * 8) { g.fillStyle = `rgba(40,32,25,${0.4 + r() * 0.3})`; g.fillRect(0, y, w, 3 + r() * 3); }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${150 + r() * 60},${140 + r() * 50},${120 + r() * 40},0.15)`; g.fillRect(r() * w, r() * h, 2 + r() * 10, 1 + r() * 3); }
  }),
  tv: () => drawCanvas(512, 288, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#0b0d10'); grd.addColorStop(0.55, '#14181d'); grd.addColorStop(1, '#07080a');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  }),
  louver: () => drawCanvas(512, 512, (g, w, h) => {
    const n = new Noise(21);
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4; const gr = n.fbm(x / w, y / h, 4, 50, 4); const b = 0.5 + gr * 0.15;
      img.data[k] = b * 255 * 0.95; img.data[k + 1] = b * 255 * 0.66; img.data[k + 2] = b * 255 * 0.42; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }),
  frosted: () => drawCanvas(128, 128, (g, w, h) => {
    const n = new Noise(31); const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4; const c = 200 + n.fbm(x / w, y / h, 16, 16, 3) * 55; img.data[k] = img.data[k + 1] = img.data[k + 2] = c; img.data[k + 3] = 255; }
    g.putImageData(img, 0, 0);
  }),
};

export function toTexture(canvas, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
