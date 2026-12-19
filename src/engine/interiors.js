import * as THREE from 'three';
import { Placer } from './batcher.js';
import { LEVEL_Y, ROOF_Y, H, WALLS, ROOMS, roomAt, CUTOUT, SLAB_HOLES } from './plan.js';

const PI = Math.PI;
const FX = { pz: 0, nz: PI, px: PI / 2, nx: -PI / 2 }; // facing directions

// ------------------------------------------------------------------ shared geometries
const GEO = {};
function leafGeo() {
  if (!GEO.leaf) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 6); g.translate(0, 0.5, 0);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, y * y * 0.35); }
    g.computeVertexNormals(); GEO.leaf = g;
  }
  return GEO.leaf;
}
function frondGeo() {
  if (!GEO.frond) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 10); g.translate(0, 0.5, 0);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, y * y * 0.9); }
    g.computeVertexNormals(); GEO.frond = g;
  }
  return GEO.frond;
}
function curtainGeo(w, h) {
  const key = `c${w.toFixed(2)}_${h.toFixed(2)}`;
  if (!GEO[key]) {
    const g = new THREE.PlaneGeometry(w, h, Math.max(6, Math.round(w * 24)), 1); g.translate(0, h / 2, 0);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 38) * 0.035); }
    g.computeVertexNormals(); GEO[key] = g;
  }
  return GEO[key];
}
const taper = (rt, rb, h, seg = 24) => { const k = `t${rt}_${rb}_${h}_${seg}`; if (!GEO[k]) GEO[k] = new THREE.CylinderGeometry(rt, rb, h, seg); return GEO[k]; };
const torus = (r, t) => { const k = `to${r}_${t}`; if (!GEO[k]) GEO[k] = new THREE.TorusGeometry(r, t, 8, 24); return GEO[k]; };
const faucetGeo = (reach = 0.2, h = 0.3) => {
  const k = `f${reach}_${h}`;
  if (!GEO[k]) {
    const c = new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h * 1.25, 0), new THREE.Vector3(0, h * 1.25, reach), new THREE.Vector3(0, h * 0.75, reach));
    GEO[k] = new THREE.TubeGeometry(c, 20, 0.012, 10, false);
  }
  return GEO[k];
};
const domeGeo = () => { if (!GEO.dome) GEO.dome = new THREE.SphereGeometry(0.5, 24, 12, 0, PI * 2, 0, PI / 2); return GEO.dome; };

// ------------------------------------------------------------------ furniture pieces
function sofa(P, w = 2.1, d = 0.9, fab = 'fabricSofa', c1 = 'fabricCushion', c2 = 'fabricCushion3') {
  for (const [x, z] of [[-w / 2 + 0.1, -d / 2 + 0.1], [w / 2 - 0.1, -d / 2 + 0.1], [-w / 2 + 0.1, d / 2 - 0.1], [w / 2 - 0.1, d / 2 - 0.1]]) P.cyl('woodDark', 0.022, 0.12, x, 0, z, 10);
  P.rbox(fab, w, 0.24, d, 0.03, 0, 0.12, 0);
  const n = w > 1.8 ? 3 : 2, sw = (w - 0.36) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.18 + sw * (i + 0.5);
    P.rbox(fab, sw - 0.01, 0.16, d - 0.26, 0.06, x, 0.35, 0.1);
    P.rbox(fab, sw - 0.02, 0.44, 0.2, 0.08, x, 0.44, -d / 2 + 0.22, 0, -0.16);
  }
  P.rbox(fab, w - 0.04, 0.52, 0.16, 0.04, 0, 0.36, -d / 2 + 0.08);
  for (const s of [-1, 1]) P.rbox(fab, 0.18, 0.4, d, 0.06, s * (w / 2 - 0.09), 0.34, 0);
  P.rbox(c1, 0.44, 0.44, 0.13, 0.07, -w / 2 + 0.42, 0.5, -d / 2 + 0.36, 0.25, -0.3);
  P.rbox(c2, 0.42, 0.42, 0.13, 0.07, w / 2 - 0.42, 0.5, -d / 2 + 0.36, -0.2, -0.3);
  if (n === 3) P.rbox(c2, 0.4, 0.4, 0.12, 0.07, 0, 0.5, -d / 2 + 0.36, 0.05, -0.3);
  P.collide(w, d);
}

function armchair(P, fab = 'fabricChair', cushion = 'fabricCushion2') {
  const w = 0.82, d = 0.82;
  for (const [x, z] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) P.cyl('woodDark', 0.02, 0.16, x, 0, z, 10);
  P.rbox(fab, w, 0.22, d, 0.04, 0, 0.16, 0);
  P.rbox(fab, w - 0.3, 0.14, d - 0.2, 0.06, 0, 0.38, 0.08);
  P.rbox(fab, w, 0.5, 0.16, 0.06, 0, 0.36, -d / 2 + 0.08, 0, -0.08);
  for (const s of [-1, 1]) P.rbox(fab, 0.14, 0.32, d, 0.05, s * (w / 2 - 0.07), 0.36, 0);
  P.rbox(cushion, 0.4, 0.38, 0.12, 0.06, 0, 0.5, -d / 2 + 0.26, 0, -0.3);
  P.collide(w, d);
}

function coffeeTable(P, w = 1.1, d = 0.6) {
  P.rbox('marble', w, 0.035, d, 0.012, 0, 0.38, 0);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.box('blackMetal', 0.025, 0.38, 0.025, x * (w / 2 - 0.08), 0, z * (d / 2 - 0.08));
  P.box('blackMetal', w - 0.14, 0.02, d - 0.14, 0, 0.12, 0);
  // decor: books + bowl
  P.box('fabricCushion', 0.26, 0.03, 0.2, -0.2, 0.415, 0.02, 0.2);
  P.box('fabricCushion3', 0.24, 0.025, 0.18, -0.2, 0.445, 0.02, 0.35);
  P.geom('ceramic', domeGeo(), 0.22, 0.415, 0, PI, 0, 0, 0.22);
  P.collide(w, d);
}

function rug(P, w, d) { P.box('rug', w, 0.012, d, 0, 0.004, 0); }

function tvWall(P, w = 2.4, tvW = 1.42, tvH = 0.8, unitW = 1.8) {
  // fluted wood panel on wall, floating media unit, TV
  P.box('woodDark', w, 2.6, 0.018, 0, 0.1, 0.009);
  for (let x = -w / 2 + 0.03; x < w / 2; x += 0.055) P.box('wood', 0.035, 2.6, 0.018, x + 0.0175, 0.1, 0.027);
  P.box('woodDark', unitW, 0.36, 0.42, 0, 0.3, 0.25);
  for (let i = 1; i < 3; i++) P.box('blackMetal', 0.004, 0.32, 0.002, -unitW / 2 + (unitW * i) / 3, 0.32, 0.462);
  P.box('plasticBlack', tvW, tvH, 0.03, 0, 1.0, 0.06);
  P.box('tvScreen', tvW - 0.02, tvH - 0.02, 0.002, 0, 1.01, 0.076);
  P.box('plasticBlack', 0.9, 0.07, 0.1, 0, 0.665, 0.2);
  // decor on media unit
  P.geom('potWhite', taper(0.05, 0.07, 0.3), 0.62, 0.81, 0.25);
  P.box('fabricCushion2', 0.18, 0.12, 0.15, -0.6, 0.66, 0.25);
  P.collide(unitW, 0.5, 0, 0.25, 0.25, 0.7);
}

function floorLamp(P, lights, h = 1.6) {
  P.cyl('blackMetal', 0.15, 0.02, 0, 0, 0, 24);
  P.cyl('blackMetal', 0.012, h - 0.2, 0, 0.02, 0, 8);
  P.geom('lampShade', taper(0.16, 0.22, 0.3, 32), 0, h - 0.07, 0);
  lights.push(worldPoint(P, 0, h - 0.1, 0, 'lamp'));
  P.collide(0.35, 0.35);
}

function tableLamp(P, lights, x, y, z) {
  P.sphere('ceramic', 0.08, 0.1, 0.08, x, y + 0.1, z);
  P.cyl('brass', 0.008, 0.12, x, y + 0.18, z, 8);
  P.geom('lampShade', taper(0.1, 0.14, 0.18, 28), x, y + 0.35, z);
  lights.push(worldPoint(P, x, y + 0.34, z, 'lamp'));
}

function plant(P, s = 1, pot = 'terracotta', leaves = 14, seed = 1) {
  P.geom(pot, taper(0.17 * s, 0.13 * s, 0.38 * s), 0, 0.19 * s, 0);
  P.cyl('soilDark', 0.16 * s, 0.01, 0, 0.36 * s, 0, 16);
  let r = seed * 9301 + 49297;
  const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * PI * 2 + rnd() * 0.6, tilt = 0.25 + rnd() * 0.7, L = (0.55 + rnd() * 0.45) * s;
    const m = P._mat(Math.cos(a) * 0.03, 0.36 * s, Math.sin(a) * 0.03, 0.22 * s, L, 1, tilt, a, 0);
    P.b.add(leafGeo(), 'leaf', m);
  }
  P.collide(0.36 * s, 0.36 * s);
}

function bed(P, w, l, duvet = 'fabricDuvet', head = 'fabricHeadboard', lights = null, sideTables = [1, 1]) {
  P.box('plasticBlack', w - 0.2, 0.1, l - 0.2, 0, 0, 0);
  P.rbox('woodDark', w, 0.24, l, 0.02, 0, 0.1, 0);
  P.rbox('fabricBed', w - 0.04, 0.22, l - 0.06, 0.06, 0, 0.33, 0.0);
  P.rbox(duvet, w + 0.04, 0.3, l * 0.68, 0.06, 0, 0.27, l * 0.16);
  P.rbox(duvet, w + 0.02, 0.1, 0.22, 0.05, 0, 0.5, l * 0.16 - l * 0.34 + 0.05, 0, -0.05);
  P.rbox('fabricThrow', w + 0.08, 0.035, 0.45, 0.015, 0, 0.575, l / 2 - 0.33);
  const np = w > 1.7 ? 2 : 2, pw = (w - 0.2) / np;
  for (let i = 0; i < np; i++) {
    const x = -w / 2 + 0.1 + pw * (i + 0.5);
    P.rbox('fabricBed', pw - 0.04, 0.16, 0.42, 0.08, x, 0.53, -l / 2 + 0.3, 0, -0.45);
    P.rbox(head === 'fabricHeadboard' ? 'fabricCushion' : 'fabricCushion2', pw * 0.55, 0.32, 0.12, 0.06, x * 0.6, 0.56, -l / 2 + 0.52, 0, -0.35);
  }
  P.rbox(head, w + 0.3, 1.0, 0.1, 0.03, 0, 0.3, -l / 2 - 0.05);
  P.collide(w + 0.1, l + 0.1, 0, 0);
  // bedside tables
  [-1, 1].forEach((s, i) => {
    if (!sideTables[i]) return;
    const x = s * (w / 2 + 0.32);
    P.box('woodDark', 0.45, 0.48, 0.4, x, 0.06, -l / 2 + 0.2);
    P.box('blackMetal', 0.4, 0.06, 0.36, x, 0, -l / 2 + 0.2);
    P.box('blackMetal', 0.3, 0.004, 0.002, x, 0.32, -l / 2 + 0.401);
    if (lights) tableLamp(P, lights, x, 0.54, -l / 2 + 0.2);
    P.collide(0.45, 0.4, x, -l / 2 + 0.2);
  });
}

function wardrobe(P, w, h = 2.3, d = 0.6, key = 'laminate') {
  P.box('plasticBlack', w - 0.02, 0.1, d - 0.05, 0, 0, -0.02);
  P.box(key, w, h - 0.1, d - 0.02, 0, 0.1, -0.01);
  const n = Math.max(2, Math.round(w / 0.5)), sw = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + sw * (i + 0.5);
    P.box(key, sw - 0.006, h - 0.12, 0.02, x, 0.11, d / 2 - 0.01);
    const hs = i % 2 ? -1 : 1;
    P.box('brass', 0.015, 0.5, 0.02, x + hs * (sw / 2 - 0.05), 0.9, d / 2 + 0.01);
  }
  P.collide(w, d);
}

function chair(P, fab = 'fabricChair') {
  for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) P.box('woodDark', 0.035, 0.44, 0.035, x, 0, z);
  P.rbox(fab, 0.46, 0.07, 0.46, 0.025, 0, 0.43, 0);
  P.box('woodDark', 0.035, 0.45, 0.035, -0.19, 0.48, -0.21, 0, -0.08);
  P.box('woodDark', 0.035, 0.45, 0.035, 0.19, 0.48, -0.21, 0, -0.08);
  P.rbox(fab, 0.42, 0.3, 0.05, 0.02, 0, 0.6, -0.23, 0, -0.1);
}

function pendant(P, lights, x, z, yTop, drop, type = 'dome') {
  P.cyl('blackMetal', 0.004, drop, x, yTop - drop, z, 6);
  P.cyl('blackMetal', 0.05, 0.02, x, yTop - 0.02, z, 16);
  if (type === 'dome') {
    P.geom('brass', domeGeo(), x, yTop - drop - 0.12, z, 0, 0, 0, 0.36);
    P.sphere('lightWarm', 0.05, 0.05, 0.05, x, yTop - drop - 0.11, z, 12);
  } else {
    P.sphere('lightWarm', 0.11, 0.11, 0.11, x, yTop - drop - 0.1, z, 20);
  }
  lights.push(worldPoint(P, x, yTop - drop - 0.18, z, 'pendant'));
}

function art(P, key, w, h, lx, ly, lz) {
  P.box('blackMetal', w + 0.04, h + 0.04, 0.03, lx, ly - 0.02, lz + 0.015);
  P.box(key, w, h, 0.004, lx, ly, lz + 0.031);
}

function wc(P) {
  P.rbox('ceramic', 0.26, 0.32, 0.36, 0.08, 0, 0, 0.12);
  P.rbox('ceramic', 0.38, 0.16, 0.56, 0.12, 0, 0.26, 0.12);
  P.rbox('ceramic', 0.39, 0.025, 0.52, 0.06, 0, 0.42, 0.13);
  P.rbox('ceramic', 0.42, 0.36, 0.17, 0.05, 0, 0.36, -0.17);
  P.box('chrome', 0.1, 0.012, 0.04, 0, 0.72, -0.17);
  P.collide(0.42, 0.62, 0, 0.05);
}

function vanity(P, w = 0.6, lights = null) {
  P.box('woodDark', w, 0.42, 0.44, 0, 0.42, 0.0);
  P.box('marble', w + 0.02, 0.03, 0.46, 0, 0.84, 0.0);
  P.cyl('ceramic', 0.19, 0.12, 0, 0.87, 0.04, 32);
  P.cyl('plasticBlack', 0.16, 0.002, 0, 0.99, 0.04, 24);
  P.geom('chrome', faucetGeo(0.14, 0.22), 0, 0.87, -0.17);
  P.box('mirror', w, 0.8, 0.012, 0, 1.15, -0.215);
  P.box('ledStrip', w - 0.04, 0.015, 0.01, 0, 1.13, -0.2);
  P.box('towel', 0.3, 0.42, 0.04, w / 2 + 0.25, 0.75, -0.2);
  P.cyl('chrome', 0.01, 0.4, w / 2 + 0.25, 1.17, -0.19, 8, 0, PI / 2);
  P.collide(w, 0.46);
  if (lights) lights.push(worldPoint(P, 0, 1.6, 0.2, 'vanity'));
}

/** shower: glass panel along local x from 0 to len, at local z=0; head on back wall. */
function showerGlass(P, len, h = 2.0) {
  P.box('glassShower', len, h, 0.008, len / 2, 0.02, 0);
  P.box('chrome', len, 0.02, 0.02, len / 2, 0, 0);
  P.box('chrome', 0.02, h, 0.03, len, 0.02, 0);
  P.collide(len, 0.06, len / 2, 0, 0, 2);
}

/** P origin on the wall face, local +z into the room */
function rainShower(P, armLen = 0.35) {
  P.cylAt('chrome', 0.01, armLen, 0, 2.14, armLen / 2, 8, PI / 2);
  P.cyl('chrome', 0.12, 0.012, 0, 2.1, armLen, 32);
  P.box('chrome', 0.14, 0.22, 0.02, 0, 1.0, 0.01);
  P.cylAt('chrome', 0.02, 0.05, 0, 1.11, 0.04, 12, PI / 2);
}

function worldPoint(P, lx, ly, lz, kind) {
  const c = Math.cos(P.rot), s = Math.sin(P.rot);
  return { x: P.x + lx * c + lz * s, y: P.y + ly, z: P.z - lx * s + lz * c, kind };
}

function counterRun(P, len, { d = 0.6, top = 'granite', doors = true } = {}) {
  P.box('plasticBlack', len, 0.1, d - 0.06, len / 2, 0, -0.03);
  P.box('kitchenLower', len, 0.74, d - 0.03, len / 2, 0.1, -0.015);
  if (doors) {
    const n = Math.max(1, Math.round(len / 0.5)), sw = len / n;
    for (let i = 0; i < n; i++) {
      P.box('kitchenLower', sw - 0.006, 0.72, 0.018, sw * (i + 0.5), 0.11, d / 2 - 0.01);
      P.box('steel', sw * 0.6, 0.012, 0.014, sw * (i + 0.5), 0.8, d / 2 + 0.006);
    }
  }
  P.box(top, len + 0.01, 0.04, d + 0.02, len / 2, 0.84, 0.01);
  P.box('ledStrip', len - 0.04, 0.006, 0.01, len / 2, 0.1, d / 2 - 0.035); // plinth glow
}

// ------------------------------------------------------------------ curtains on windows
function curtains(B, level, lights) {
  for (const w of WALLS[level] || []) {
    const [ax, az] = w.a, [bx, bz] = w.b; const L = Math.hypot(bx - ax, bz - az);
    const dx = (bx - ax) / L, dz = (bz - az) / L, nx = dz, nz = -dx;
    for (const o of w.openings) {
      if (o.kind !== 'window' || (o.sill ?? 0.9) > 1.2) continue;
      for (const s of [1, -1]) {
        const px = ax + dx * o.at + nx * s * 0.4, pz = az + dz * o.at + nz * s * 0.4;
        const room = roomAt(level, px, pz);
        if (!room || !room.curtains) continue;
        const head = o.head ?? 2.1;
        const off = w.t / 2 + 0.1;
        const theta = Math.atan2(-dz, dx);
        // local frame: x along wall, z = -normal*s (towards the room for s)
        const P = new Placer(B, ax + nx * s * off, LEVEL_Y[level], az + nz * s * off, theta);
        const ch = Math.min(head + 0.35, H.clear - 0.05) - 0.03;
        const pw = 0.42;
        const lzs = -s; // into the room = -s along local z? (normal side s => local z = -s)
        P.cylAt('blackMetal', 0.012, o.w + 0.9, o.at, ch + 0.02, 0, 8, 0, 0, PI / 2);
        for (const e of [-1, 1]) {
          const cx = o.at + e * (o.w / 2 + pw / 2 - 0.12);
          P.b.add(curtainGeo(pw, ch - 0.02), 'curtain', P._mat(cx, 0.02, lzs * 0.01, 1, 1, 1, 0, 0, 0));
        }
      }
    }
  }
}

// ------------------------------------------------------------------ ceiling lighting (cove + downlights)
function ceilings(Bc, level, lights) {
  const y = LEVEL_Y[level], top = y + H.clear;
  const holes = SLAB_HOLES[level + 1] || [];
  for (const room of ROOMS) {
    if (room.level !== level || room.outdoor) continue;
    const r = room.rects[0];
    const [x0, z0, x1, z1] = r;
    let ylow = top;
    if (room.ceil === 'cove') {
      const bw = 0.45, yb = top - 0.28, th = 0.1;
      const bands = [[x0, z0, x1, z0 + bw], [x0, z1 - bw, x1, z1], [x0, z0 + bw, x0 + bw, z1 - bw], [x1 - bw, z0 + bw, x1, z1 - bw]];
      for (const [a, b, c, d] of bands) Bc.boxMinMax('ceiling', a, yb, b, c, yb + th, d);
      // upstand lip + hidden LED strip
      const lip = [[x0 + bw, z0 + bw - 0.02, x1 - bw, z0 + bw], [x0 + bw, z1 - bw, x1 - bw, z1 - bw + 0.02], [x0 + bw - 0.02, z0 + bw, x0 + bw, z1 - bw], [x1 - bw, z0 + bw, x1 - bw + 0.02, z1 - bw]];
      for (const [a, b, c, d] of lip) Bc.boxMinMax('ceiling', a, yb + th, b, c, yb + th + 0.06, d);
      const led = [[x0 + bw - 0.08, z0 + bw - 0.06, x1 - bw + 0.08, z0 + bw - 0.04], [x0 + bw - 0.08, z1 - bw + 0.04, x1 - bw + 0.08, z1 - bw + 0.06], [x0 + bw - 0.06, z0 + bw, x0 + bw - 0.04, z1 - bw], [x1 - bw + 0.04, z0 + bw, x1 - bw + 0.06, z1 - bw]];
      for (const [a, b, c, d] of led) Bc.boxMinMax('ledStrip', a, yb + th + 0.001, b, c, yb + th + 0.012, d);
      // downlights in the band
      const pts = [];
      for (let x = x0 + 0.8; x < x1 - 0.5; x += 1.0) pts.push([x, z0 + bw / 2], [x, z1 - bw / 2]);
      for (const [px, pz] of pts) { Bc.boxMinMax('downlight', px - 0.04, yb - 0.004, pz - 0.04, px + 0.04, yb, pz + 0.04); }
      ylow = yb;
    } else {
      const w = x1 - x0, d = z1 - z0;
      const nx = Math.max(1, Math.round(w / 1.6)), nz = Math.max(1, Math.round(d / 1.6));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const px = x0 + (w * (i + 0.5)) / nx, pz = z0 + (d * (j + 0.5)) / nz;
        if (holes.some((h) => px > h[0] && px < h[2] && pz > h[1] && pz < h[3])) continue;
        Bc.boxMinMax('downlight', px - 0.05, top - 0.008, pz - 0.05, px + 0.05, top - 0.001, pz + 0.05);
      }
    }
    // one soft fill light per room (and a second one for long rooms)
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const long = Math.max(x1 - x0, z1 - z0) > 4;
    if (long && (x1 - x0) < (z1 - z0)) {
      lights.push({ x: cx, y: ylow - 0.35, z: z0 + (z1 - z0) * 0.3, kind: 'room', room: room.id, area: (x1 - x0) * (z1 - z0) / 2 });
      lights.push({ x: cx, y: ylow - 0.35, z: z0 + (z1 - z0) * 0.72, kind: 'room', room: room.id, area: (x1 - x0) * (z1 - z0) / 2 });
    } else lights.push({ x: cx, y: ylow - 0.35, z: cz, kind: 'room', room: room.id, area: (x1 - x0) * (z1 - z0) });
  }
}

// ================================================================== ROOM LAYOUTS
const XR_IN = 5.867; // inner face of the right external wall

export function buildInteriors(groups, colliders) {
  const lights = [];
  const B0 = groups.L0, B1 = groups.L1, C0 = groups.ceil0, C1 = groups.ceil1, R = groups.roof;
  const y1 = LEVEL_Y[1];
  const P0 = (x, z, rot = 0) => new Placer(B0, x, 0, z, rot, colliders, 0);
  const P1 = (x, z, rot = 0) => new Placer(B1, x, y1, z, rot, colliders, 1);

  // ======================== GROUND FLOOR
  // ---- Living hall (x 0.229–5.867, z 3.505–8.382; stair on the left & rear)
  tvWall(P0(5.867, 6.1, FX.nx), 2.3, 1.42, 0.8, 1.8);
  rug(P0(3.55, 6.1), 2.2, 2.6);
  coffeeTable(P0(3.85, 6.1, FX.px), 1.1, 0.6);
  floorLamp(P0(2.2, 4.75), lights);
  plant(P0(5.45, 3.95), 1.25, 'potBlack', 16, 3);
  plant(P0(0.68, 6.2), 0.9, 'terracotta', 12, 7); // under-stair pebble bed
  plant(P0(0.68, 5.0), 0.75, 'potWhite', 10, 9);
  // chandelier in the double-height cut-out (hangs from the roof slab)
  {
    const cx = (CUTOUT[0] + CUTOUT[2]) / 2, cz = (CUTOUT[1] + CUTOUT[3]) / 2;
    const PR = new Placer(R, cx, 0, cz, 0);
    PR.cyl('brass', 0.12, 0.02, 0, ROOF_Y - H.slab - 0.02, 0, 24);
    const drops = [[0, 0, 2.3], [0.35, 0.2, 1.9], [-0.3, 0.3, 2.05], [0.2, -0.38, 2.15], [-0.35, -0.25, 1.8], [0.05, 0.5, 2.4], [-0.1, -0.55, 1.95]];
    for (const [dx, dz, dr] of drops) {
      const yt = ROOF_Y - H.slab;
      PR.cyl('blackMetal', 0.003, dr, dx, yt - dr, dz, 6);
      PR.sphere('lightWarm', 0.1, 0.1, 0.1, dx, yt - dr - 0.08, dz, 20);
      PR.sphere('glass', 0.13, 0.13, 0.13, dx, yt - dr - 0.08, dz, 20);
    }
    lights.push({ x: cx, y: ROOF_Y - H.slab - 2.4, z: cz, kind: 'chandelier' });
  }

  // ---- Dining (x 0.229–2.692, z 0.229–3.277)
  {
    // 4-seater (0.85 × 1.35 m) sized to the 8′1″ × 10′0″ room: ≥0.65 m clear behind chairs, open ends for the rear door and kitchen door
    const cx = 1.46, cz = 1.55;
    const P = P0(cx, cz, 0);
    P.box('wood', 0.85, 0.045, 1.35, 0, 0.73, 0);
    for (const s of [-1, 1]) { P.box('woodDark', 0.07, 0.73, 0.07, -0.33, 0, s * 0.56); P.box('woodDark', 0.07, 0.73, 0.07, 0.33, 0, s * 0.56); }
    P.box('fabricCushion3', 0.32, 0.004, 1.1, 0, 0.775, 0);
    P.geom('potWhite', taper(0.06, 0.09, 0.22), 0, 0.89, 0);
    P.collide(0.85, 1.35);
    for (const z of [-0.34, 0.34]) { chair(P0(cx - 0.6, cz + z, FX.px)); chair(P0(cx + 0.6, cz + z, FX.nx)); }
    for (const z of [-0.45, 0.45]) pendant(new Placer(C0, cx, 0, cz, 0), lights, 0, z, H.clear, 0.75, 'dome');
    // wash-basin niche on the living-side wall (common in Indian dining rooms)
    vanity(P0(0.62, 3.277 - 0.23, FX.nz), 0.6);
    plant(P0(0.5, 0.5), 0.8, 'terracotta', 10, 11);
  }

  // ---- Kitchen (x 2.807–5.867, z 0.229–3.277): L-shaped modular kitchen
  {
    const zr = 0.229, xr = 5.867;
    const Pr = P0(2.86, zr + 0.3, 0); // rear run (local x along +x)
    counterRun(Pr, xr - 2.86, { top: 'marble' });
    colliders.push({ x0: 2.86, z0: zr, x1: xr, z1: zr + 0.62, y0: 0, y1: 1 });
    counterRun(new Placer(B0, xr - 0.3, 0, 0.829, -PI / 2), 1.57, { top: 'marble' }); // right run: local x along +z
    colliders.push({ x0: xr - 0.62, z0: 0.829, x1: xr, z1: 2.4, y0: 0, y1: 1 });
    // backsplash on walls
    B0.boxMinMax('backsplash', 2.86, 0.88, zr, 3.73, 1.55, zr + 0.008);
    B0.boxMinMax('backsplash', 4.94, 0.88, zr, xr, 1.55, zr + 0.008);
    B0.boxMinMax('backsplash', 3.73, 0.88, zr, 4.94, 1.04, zr + 0.008);
    B0.boxMinMax('backsplash', xr - 0.008, 0.88, zr, xr, 1.04, 2.4);
    B0.boxMinMax('backsplash', xr - 0.008, 0.88, zr, xr, 1.55, 1.15);
    // sink under the window
    const S = P0(4.334, zr + 0.32, 0);
    S.box('steel', 0.78, 0.006, 0.46, 0, 0.88, 0);
    S.box('blackMetal', 0.7, 0.002, 0.38, 0, 0.886, 0);
    S.geom('chrome', faucetGeo(0.2, 0.32), 0, 0.88, -0.2);
    // hob + chimney
    const Hh = P0(3.35, zr + 0.32, 0);
    Hh.box('blackGlass', 0.76, 0.012, 0.5, 0, 0.88, 0);
    for (const [x, z] of [[-0.2, -0.1], [0.2, -0.1], [-0.2, 0.12], [0.2, 0.12]]) Hh.geom('steel', torus(0.06, 0.012), x, 0.9, z, PI / 2, 0, 0, 1);
    Hh.box('blackGlass', 0.9, 0.42, 0.04, 0, 1.6, 0.18, 0, -0.5);
    Hh.box('steel', 0.9, 0.1, 0.5, 0, 1.55, 0.0);
    Hh.box('steel', 0.3, H.clear - 1.95, 0.25, 0, 1.95, -0.12);
    // upper cabinets (right of the window)
    B0.boxMinMax('kitchenUpper', 4.98, 1.5, zr, xr, 2.25, zr + 0.35);
    for (let x = 4.98; x < xr - 0.1; x += 0.445) B0.boxMinMax('blackMetal', x + 0.43, 1.52, zr + 0.35, x + 0.434, 2.23, zr + 0.352);
    B0.boxMinMax('ledStrip', 4.98, 1.495, zr + 0.25, xr, 1.5, zr + 0.28);
    // refrigerator (front-right corner)
    const F = P0(xr - 0.38, 2.83, FX.nx);
    F.rbox('steel', 0.72, 1.8, 0.7, 0.02, 0, 0.02, 0);
    F.box('blackMetal', 0.72, 0.006, 0.002, 0, 1.15, 0.352);
    F.box('blackMetal', 0.003, 1.78, 0.002, 0.08, 0.03, 0.352);
    for (const x of [0.03, 0.13]) F.box('steel', 0.02, 0.5, 0.04, x, 0.95, 0.37);
    F.collide(0.75, 0.72);
    // microwave + jars
    const M = P0(xr - 0.3, 1.25, FX.nx);
    M.box('plasticBlack', 0.5, 0.3, 0.38, 0, 0.88, 0);
    M.box('blackGlass', 0.34, 0.22, 0.004, -0.05, 0.92, 0.19);
    for (let i = 0; i < 3; i++) P0(3.9 + i * 0.12, zr + 0.12).cyl('glass', 0.045, 0.18 - i * 0.02, 0, 0.88, 0, 16);
    pendant(new Placer(C0, 4.3, 0, 1.6, 0), lights, 0, 0, H.clear, 0.9, 'globe');
    // open-plan edge: slim beam where the wall was + flush granite threshold between the two floor finishes
    B0.boxMinMax('paint', 2.806, H.clear - 0.3, 3.277, XR_IN, H.clear, 3.505);
    B0.boxMinMax('ledStrip', 2.9, H.clear - 0.305, 3.37, XR_IN - 0.1, H.clear - 0.3, 3.41);
    B0.boxMinMax('granite', 2.806, 0.0005, 3.29, XR_IN, 0.0135, 3.49);
    // dining side: same beam + threshold along the removed partition, marble waterfall end on the exposed counter
    B0.boxMinMax('paint', 2.692, H.clear - 0.3, 0.229, 2.807, H.clear, 3.505);
    B0.boxMinMax('ledStrip', 2.73, H.clear - 0.305, 0.33, 2.77, H.clear - 0.3, 3.2);
    B0.boxMinMax('granite', 2.69, 0.0005, 0.229, 2.81, 0.0135, 3.49);
    B0.boxMinMax('marble', 2.82, 0, 0.229, 2.86, 0.88, 0.84);
  }

  // ---- Foyer (x 0.229–2.286, z 8.611–10.567)
  {
    const S = P0(0.72, 8.611 + 0.18, 0); // shoe cabinet as marked on plan (top-left)
    S.box('woodDark', 0.95, 0.1, 0.32, 0, 0, 0);
    S.box('woodLight', 0.95, 0.75, 0.34, 0, 0.1, 0);
    for (let i = 0; i < 3; i++) S.box('woodDark', 0.004, 0.7, 0.004, -0.31 + i * 0.315, 0.12, 0.171);
    S.box('marble', 0.97, 0.025, 0.36, 0, 0.85, 0);
    S.geom('brass', taper(0.04, 0.06, 0.25), 0.3, 0.875, 0);
    S.collide(0.95, 0.36);
    const C = P0(2.286 - 0.17, 9.75, FX.nx); // console + round mirror
    C.box('woodDark', 0.9, 0.03, 0.3, 0, 0.8, 0);
    for (const x of [-0.42, 0.42]) C.box('blackMetal', 0.025, 0.8, 0.28, x, 0, 0);
    C.cylAt('brass', 0.33, 0.02, 0, 1.5, -0.145, 48, PI / 2);
    C.cylAt('mirror', 0.3, 0.012, 0, 1.5, -0.13, 48, PI / 2);
    C.collide(0.9, 0.3);
    plant(P0(0.5, 10.3), 0.85, 'potBlack', 12, 13);
  }

  // ---- Sit-out (x 0–2.286, z 10.795–12.624, open front)
  {
    const t = P0(1.25, 11.9, 0);
    t.cyl('blackMetal', 0.025, 0.45, 0, 0, 0, 10); t.cyl('blackMetal', 0.18, 0.015, 0, 0, 0, 20); t.cyl('teakDoor', 0.28, 0.03, 0, 0.45, 0, 32);
    t.collide(0.56, 0.56);
    for (const [x, rot] of [[0.6, FX.px - 0.3], [1.9, FX.nx + 0.3]]) {
      const P = P0(x, 11.75, rot);
      P.rbox('rattan', 0.7, 0.35, 0.7, 0.08, 0, 0.05, 0); P.rbox('rattan', 0.7, 0.45, 0.14, 0.06, 0, 0.35, -0.28, 0, -0.1);
      P.rbox('fabricCushion3', 0.55, 0.1, 0.55, 0.05, 0, 0.4, 0.04);
      for (const [lx, lz] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) P.cyl('blackMetal', 0.015, 0.06, lx, 0, lz, 8);
      P.collide(0.7, 0.7);
    }
    plant(P0(2.0, 11.05), 1.1, 'terracotta', 16, 17);
    // wall sconces either side of the main door + name plate
    for (const x of [0.4, 2.12]) {
      const P = new Placer(B0, x, 0, 10.681 + 0.115, 0);
      P.box('blackMetal', 0.1, 0.28, 0.1, 0, 1.95, 0.05); P.box('lightWarm', 0.06, 0.2, 0.02, 0, 1.99, 0.1);
      lights.push({ x, y: 2.05, z: 10.95, kind: 'sconce' });
    }
    new Placer(B0, 2.286 - 0.006, 0, 11.6, FX.nx).box('brass', 0.32, 0.14, 0.012, 0, 1.45, 0.0);
  }

  // ---- Passage & C.Toilet
  art(P0(2.515, 9.25, FX.px), 'art2', 0.5, 0.65, 0, 1.3, 0);
  {
    vanity(P0(4.15, 9.83 - 0.22, FX.nz), 0.55, lights);
    wc(P0(4.95, 8.611 + 0.3, 0));
    showerGlass(P0(5.28, 8.611, FX.nx), 0.75);
    B0.boxMinMax('bathAccent', 5.858, 0, 8.611, 5.867, 2.1, 9.83);
    rainShower(P0(5.867, 9.2, FX.nx));
  }

  // ---- Guest bedroom (x 2.515–5.867, z 9.944–12.99)
  bed(P0(5.867 - 0.99, 11.45, FX.nx), 1.52, 1.98, 'fabricDuvet2', 'fabricHeadboard', lights, [1, 0]);
  wardrobe(P0(2.515 + 0.3, 12.12, FX.px), 1.5);
  art(P0(5.867, 11.45, FX.nx), 'art3', 1.0, 0.6, 0, 1.55, 0);
  rug(P0(3.5, 11.45), 0.7, 1.5);
  plant(P0(5.55, 12.7), 0.8, 'potWhite', 10, 19);

  // ======================== FIRST FLOOR
  // ---- Upper hall (sitting area overlooking the cut-out)
  sofa(P1(5.867 - 0.45, 6.0, FX.nx), 2.0, 0.85, 'fabricSofa2', 'fabricCushion2', 'fabricCushion3');
  coffeeTable(P1(4.55, 6.0, FX.nx), 0.95, 0.55);
  rug(P1(4.7, 6.0), 1.9, 2.4);
  floorLamp(P1(5.55, 4.75), lights);
  plant(P1(5.5, 7.95), 1.1, 'potBlack', 14, 23);
  art(P1(3.9, 3.505), 'art1', 0.7, 0.9, 0, 1.25, 0);

  // ---- Bedroom (rear-right, x 2.324–5.867, z 0.229–3.277)
  bed(P1(5.867 - 0.99, 1.06, FX.nx), 1.52, 1.98, 'fabricDuvet', 'fabricHeadboard2', lights, [0, 1]); // pushed to the rear: 0.9 m path between bed and wardrobe
  wardrobe(P1(3.55, 3.277 - 0.275, FX.nz), 1.2, 2.3, 0.55);
  {
    const D = P1(3.35, 0.229 + 0.3, 0); // study desk under the rear window
    D.box('woodLight', 0.8, 0.03, 0.55, 0, 0.73, 0);
    for (const x of [-0.37, 0.37]) D.box('blackMetal', 0.03, 0.73, 0.5, x, 0, 0);
    D.box('plasticBlack', 0.34, 0.015, 0.24, 0.1, 0.76, 0);
    tableLamp(D, lights, -0.28, 0.76, -0.1);
    D.collide(0.8, 0.55);
    chair(P1(3.35, 1.0, FX.nz));
  }
  art(P1(5.867, 1.06, FX.nx), 'art2', 0.9, 0.6, 0, 1.55, 0);

  // ---- Rear balcony
  plant(P1(0.35, 0.35), 1.0, 'terracotta', 14, 31);
  plant(P1(1.9, 0.35), 0.8, 'potBlack', 10, 37);
  {
    const P = P1(1.0, 0.95, FX.nz);
    P.rbox('rattan', 0.65, 0.35, 0.65, 0.08, 0, 0.05, 0); P.rbox('rattan', 0.65, 0.42, 0.12, 0.05, 0, 0.35, -0.26);
    P.rbox('fabricCushion3', 0.5, 0.1, 0.5, 0.05, 0, 0.4, 0.04); P.collide(0.65, 0.65);
  }

  // ---- Attached toilet (rear, x 0.229–2.21, z 1.867–3.277)
  {
    wc(P1(1.2, 1.867 + 0.3, 0));
    vanity(P1(1.72, 3.277 - 0.22, FX.nz), 0.55, lights);
    showerGlass(P1(0.95, 1.867, FX.nx), 0.83);
    B1.boxMinMax('bathAccent', 0.229, y1, 1.867, 0.238, y1 + 2.1, 3.277);
    rainShower(P1(0.229, 2.3, FX.px));
  }

  // ---- Master bedroom (x 2.515–5.867, z 8.611–12.99)
  bed(P1(4.867, 11.35, FX.nx), 1.8, 2.0, 'fabricDuvet3', 'fabricHeadboard', lights, [1, 1]);
  wardrobe(P1(4.65, 8.611 + 0.3, FX.pz), 1.9);
  {
    const D = P1(2.515 + 0.22, 10.72, FX.px); // dresser with mirror
    D.box('woodDark', 0.7, 0.75, 0.42, 0, 0, 0);
    D.box('marble', 0.72, 0.02, 0.44, 0, 0.75, 0);
    D.box('mirror', 0.55, 0.85, 0.01, 0, 0.95, -0.2);
    D.box('brass', 0.6, 0.9, 0.008, 0, 0.925, -0.21);
    D.collide(0.7, 0.42);
  }
  rug(P1(3.45, 11.35), 1.0, 1.9);
  art(P1(5.867, 11.35, FX.nx), 'art0', 1.2, 0.55, 0, 1.6, 0);
  plant(P1(2.85, 12.7), 0.95, 'potWhite', 12, 41);

  // ---- Master toilet (x 0.229–2.286, z 8.611–10.44)
  {
    wc(P1(1.35, 8.611 + 0.3, 0));
    vanity(P1(1.75, 10.44 - 0.22, FX.nz), 0.55, lights);
    showerGlass(P1(1.0, 8.611, FX.nx), 1.24);
    B1.boxMinMax('bathAccent', 0.229, y1, 8.611, 0.238, y1 + 2.1, 10.44);
    rainShower(P1(0.229, 9.2, FX.px));
  }

  // ---- Front balcony (x 0–2.286, z 10.554–13.233)
  {
    for (const [x, z, rot] of [[0.6, 12.4, FX.px + 0.5], [1.7, 12.45, FX.nx - 0.5]]) {
      const P = P1(x, z, rot);
      P.rbox('rattan', 0.65, 0.35, 0.65, 0.08, 0, 0.05, 0); P.rbox('rattan', 0.65, 0.42, 0.12, 0.05, 0, 0.35, -0.26);
      P.rbox('fabricCushion2', 0.5, 0.1, 0.5, 0.05, 0, 0.4, 0.04); P.collide(0.65, 0.65);
    }
    const t = P1(1.15, 12.75); t.cyl('teakDoor', 0.22, 0.03, 0, 0.42, 0, 28); t.cyl('blackMetal', 0.02, 0.42, 0, 0, 0, 8); t.collide(0.44, 0.44);
    plant(P1(0.35, 10.9), 1.1, 'terracotta', 16, 43);
    plant(P1(1.95, 10.9), 0.9, 'potBlack', 12, 47);
    // planter box along the front railing
    B1.boxMinMax('woodDark', 0.15, y1, 13.0, 2.2, y1 + 0.3, 13.12);
  }

  // ---- Terrace planters
  for (const [x, z, s] of [[5.5, 0.6, 1.2], [5.5, 12.5, 1.1], [0.6, 12.5, 1.0], [4.0, 12.6, 0.9]]) plant(new Placer(R, x, ROOF_Y, z, 0, colliders, 2), s, 'terracotta', 14, x * 10 + z);

  // ---- curtains & ceilings
  curtains(B0, 0, lights); curtains(B1, 1, lights);
  ceilings(C0, 0, lights); ceilings(C1, 1, lights);

  return lights;
}

export { plant, FX, frondGeo, leafGeo };
