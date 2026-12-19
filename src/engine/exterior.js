import * as THREE from 'three';
import { Placer, G } from './batcher.js';
import { H, LEVEL_Y, ROOF_Y, BUILDING, PLOT } from './plan.js';
import { plant, frondGeo } from './interiors.js';

const PI = Math.PI;
const GY = -H.plinth; // natural ground level

function rnd(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

function cardGeo() { const g = new THREE.PlaneGeometry(1, 1); return g; }
const CARD = cardGeo();

function palm(B, x, z, h = 7, seed = 1) {
  const r = rnd(seed);
  const lean = new THREE.Vector3((r() - 0.5) * 1.2, 0, (r() - 0.5) * 1.2);
  const pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(x + lean.x * t * t, GY + h * t, z + lean.z * t * t)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(curve, 24, 0.15, 10, false);
  // taper the trunk
  const p = tube.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i); const t = (y - GY) / h; const c = curve.getPointAt(Math.min(1, Math.max(0, t)));
    const k = 1.25 - 0.45 * t; p.setX(i, c.x + (p.getX(i) - c.x) * k); p.setZ(i, c.z + (p.getZ(i) - c.z) * k);
  }
  tube.computeVertexNormals();
  B.add(tube, 'bark'); tube.dispose();
  const top = curve.getPointAt(1);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + r() * 0.3, tilt = 0.9 + r() * 0.75 + (i % 2) * 0.25;
    const m = new THREE.Matrix4().compose(top, new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, a, 0, 'YXZ')), new THREE.Vector3(1.0, 3.4 + r() * 0.6, 1));
    B.add(frondGeo(), 'frond', m);
  }
  const P = new Placer(B, top.x, top.y - 0.35, top.z, 0);
  for (let i = 0; i < 6; i++) P.sphere('terracotta', 0.11, 0.13, 0.11, Math.cos(i) * 0.18, 0.1, Math.sin(i) * 0.18, 10); // coconuts
}

function tree(B, x, z, h = 5, spread = 2.2, seed = 3) {
  const r = rnd(seed);
  const P = new Placer(B, x, GY, z, 0);
  P.geom('bark', new THREE.CylinderGeometry(0.1, 0.17, h * 0.6, 10), 0, h * 0.3, 0);
  for (let i = 0; i < 3; i++) P.geom('bark', new THREE.CylinderGeometry(0.04, 0.08, h * 0.35, 8), Math.cos(i * 2.1) * 0.3, h * 0.6, Math.sin(i * 2.1) * 0.3, Math.cos(i * 2.1) * 0.5, 0, Math.sin(i * 2.1) * 0.5);
  for (let i = 0; i < 70; i++) {
    const u = r() * 2 - 1, th = r() * PI * 2, rr = Math.sqrt(1 - u * u);
    const px = rr * Math.cos(th) * spread * (0.6 + r() * 0.4), py = h * 0.72 + u * spread * 0.6, pz = rr * Math.sin(th) * spread * (0.6 + r() * 0.4);
    const s = 1.0 + r() * 0.8;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x + px, GY + py, z + pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * PI, r() * PI, r() * PI)), new THREE.Vector3(s, s, s));
    B.add(CARD, 'foliage', m);
  }
}

function shrub(B, x, y, z, s = 0.8, seed = 5, key = 'foliage', n = 14) {
  const r = rnd(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * PI * 2, d = r() * s * 0.4;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(a) * d, y + s * (0.25 + r() * 0.35), z + Math.sin(a) * d), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * PI, r() * PI, 0)), new THREE.Vector3(s * 0.8, s * 0.8, 1));
    B.add(CARD, key, m);
  }
}

function bollard(B, lights, x, z) {
  const P = new Placer(B, x, GY, z, 0);
  P.box('blackMetal', 0.12, 0.65, 0.12, 0, 0, 0);
  P.box('lightWarm', 0.13, 0.08, 0.13, 0, 0.5, 0);
  lights.push({ x, y: GY + 0.55, z, kind: 'garden' });
}

export function buildExterior(groups, colliders) {
  const lights = [];
  const S = groups.site, L0 = groups.L0, L1 = groups.L1, R = groups.roof;
  const { x0, x1, z0, z1 } = BUILDING;

  // ------------------------------------------------ facade features (front elevation z = z1)
  // FF: projecting box frame around master front window + vertical wooden louvers
  const fy = LEVEL_Y[1];
  const wx0 = 2.6, wx1 = 4.1;
  L1.boxMinMax('extGrey', wx0 - 0.2, fy + 0.5, z1, wx0, fy + 2.75, z1 + 0.45);
  L1.boxMinMax('extGrey', wx1, fy + 0.5, z1, wx1 + 0.2, fy + 2.75, z1 + 0.45);
  L1.boxMinMax('extGrey', wx0 - 0.2, fy + 2.55, z1, wx1 + 0.2, fy + 2.75, z1 + 0.45);
  L1.boxMinMax('extGrey', wx0 - 0.2, fy + 0.5, z1, wx1 + 0.2, fy + 0.7, z1 + 0.45);
  for (let x = 4.35; x < x1 - 0.05; x += 0.13) L1.boxMinMax('louver', x, fy - 0.05, z1 + 0.02, x + 0.045, ROOF_Y - 0.25, z1 + 0.16);
  L1.boxMinMax('louver', 4.3, ROOF_Y - 0.28, z1 + 0.02, x1 + 0.02, ROOF_Y - 0.22, z1 + 0.18);
  // GF: stone-clad pier at the right front corner + granite window surround
  L0.boxMinMax('stoneCladding', x1 - 0.9, 0, z1 - 0.01, x1 + 0.02, H.clear, z1 + 0.04);
  L0.boxMinMax('stoneCladding', x1 - 0.01, 0, z1 - 1.5, x1 + 0.04, H.clear, z1);
  L0.boxMinMax('granite', 3.12, 0.5, z1 - 0.01, 5.08, 0.56, z1 + 0.06);
  // house number on the pier
  new Placer(L0, x1 - 0.45, 0, z1 + 0.045, 0).box('brass', 0.3, 0.2, 0.01, 0, 1.6, 0);
  // exterior up-lights on the louver wall & stone pier
  lights.push({ x: 5.2, y: fy + 0.1, z: z1 + 0.5, kind: 'facade' }, { x: x1 - 0.45, y: 0.2, z: z1 + 0.5, kind: 'facade' });

  // ------------------------------------------------ ground & plot
  S.boxMinMax('grass', -60, GY - 0.3, -60, 80, GY - 0.02, 26 + 40);
  const { x0: px0, x1: px1, z0: pz0, z1: pz1 } = PLOT;
  // road in front of the plot
  S.boxMinMax('asphalt', -60, GY - 0.02, pz1 + 1.2, 80, GY + 0.0, pz1 + 8.2);
  S.boxMinMax('concrete', -60, GY - 0.02, pz1, 80, GY + 0.12, pz1 + 1.2); // footpath
  // inside plot: driveway / path pavers, lawn, rear utility
  S.boxMinMax('paver', 2.55, GY - 0.02, z1 + 0.0, px1, GY + 0.015, pz1);
  S.boxMinMax('paver', 0.25, GY - 0.02, z1 + 0.6, 2.55, GY + 0.015, z1 + 2.2);
  S.boxMinMax('paver', 0.9, GY - 0.02, z1 + 2.2, 2.0, GY + 0.015, pz1); // walkway to the gate
  S.boxMinMax('grass', px0, GY - 0.02, z1, 0.9, GY + 0.01, pz1);
  S.boxMinMax('grass', 2.0, GY - 0.02, z1 + 2.2, 2.55, GY + 0.01, pz1);
  S.boxMinMax('paver', px0, GY - 0.02, pz0, px1, GY + 0.015, z0);
  S.boxMinMax('concrete', px0, GY - 0.02, z0, x0, GY + 0.02, z1);
  S.boxMinMax('concrete', x1, GY - 0.02, z0, px1, GY + 0.02, z1);
  // stepping stones in the lawn
  for (let i = 0; i < 7; i++) S.boxMinMax('stoneFloor', -0.2, GY + 0.01, z1 + 2.6 + i * 1.3, 0.55, GY + 0.03, z1 + 3.2 + i * 1.3);

  // compound wall with coping (1.5 m sides/rear, 1.2 m front) and sliding gate
  const cw = 0.2;
  const wall = (a, b, c, d, h) => {
    S.boxMinMax('extPaint', a, GY, b, c, GY + h, d);
    S.boxMinMax('extGrey', a - 0.03, GY + h, b - 0.03, c + 0.03, GY + h + 0.06, d + 0.03);
    colliders.push({ x0: a, z0: b, x1: c, z1: d, y0: -5, y1: 5 });
  };
  wall(px0 - cw, pz0 - cw, px1 + cw, pz0, 1.6);
  wall(px0 - cw, pz0, px0, pz1, 1.6);
  wall(px1, pz0, px1 + cw, pz1, 1.6);
  // front: pedestrian gate (x 0.9–2.0) + car gate (x 2.55–px1)
  wall(px0 - cw, pz1 - cw, 0.75, pz1, 1.2);
  wall(2.15, pz1 - cw, 2.45, pz1, 1.2);
  for (const [px] of [[0.6], [2.15], [2.45]]) {
    S.boxMinMax('stoneCladding', px - 0.0, GY, pz1 - 0.32, px + 0.3, GY + 1.75, pz1 + 0.08);
    S.boxMinMax('extGrey', px - 0.03, GY + 1.75, pz1 - 0.35, px + 0.33, GY + 1.82, pz1 + 0.11);
    S.boxMinMax('lightWarm', px + 0.08, GY + 1.82, pz1 - 0.2, px + 0.22, GY + 2.0, pz1 - 0.04);
    lights.push({ x: px + 0.15, y: GY + 2.0, z: pz1 - 0.1, kind: 'garden' });
  }
  S.boxMinMax('stoneCladding', px1 - 0.3, GY, pz1 - 0.32, px1 + cw, GY + 1.75, pz1 + 0.08);
  // gates: horizontal slatted metal (pedestrian gate open, car gate closed)
  for (let y = 0.12; y < 1.35; y += 0.14) S.boxMinMax('blackMetal', 2.6, GY + y, pz1 - 0.12, px1 - 0.32, GY + y + 0.09, pz1 - 0.08);
  S.boxMinMax('blackMetal', 2.6, GY + 0.05, pz1 - 0.13, 2.64, GY + 1.4, pz1 - 0.07);
  S.boxMinMax('blackMetal', px1 - 0.36, GY + 0.05, pz1 - 0.13, px1 - 0.32, GY + 1.4, pz1 - 0.07);
  colliders.push({ x0: 2.55, z0: pz1 - 0.2, x1: px1, z1: pz1, y0: -5, y1: 5 });
  for (let y = 0.12; y < 1.35; y += 0.14) S.boxMinMax('blackMetal', 0.85, GY + y, pz1 - 1.1, 0.89, GY + y + 0.09, pz1 - 0.15);

  // ------------------------------------------------ landscaping
  palm(S, -0.1, z1 + 4.5, 7.5, 2);
  palm(S, 6.0, pz0 + 1.0, 8.2, 5);
  tree(S, 0.0, pz1 - 2.2, 4.2, 1.6, 7);
  tree(S, -4, z1 + 6, 6.5, 2.8, 11);
  tree(S, 10.5, z1 + 3, 6, 2.6, 13);
  tree(S, -5, 2, 7, 3, 17);
  tree(S, 11, -3, 6.5, 2.8, 19);
  // hedge along the left compound wall and flower beds
  S.boxMinMax('soil', px0, GY, z1 + 0.3, px0 + 0.45, GY + 0.12, pz1 - 0.4);
  for (let z = z1 + 0.6; z < pz1 - 0.6; z += 0.55) shrub(S, px0 + 0.25, GY + 0.05, z, 0.75, Math.round(z * 10), 'foliage', 8);
  for (let z = z1 + 3; z < pz1 - 1; z += 1.6) shrub(S, px0 + 0.3, GY + 0.1, z + 0.4, 0.5, Math.round(z * 7), 'flowers', 6);
  S.boxMinMax('soil', 2.0, GY, z1 + 2.4, 2.5, GY + 0.1, pz1 - 0.6);
  for (let z = z1 + 2.6; z < pz1 - 0.8; z += 0.7) shrub(S, 2.25, GY + 0.05, z, 0.55, Math.round(z * 13), z % 2 > 1 ? 'flowers' : 'foliage', 7);
  // planters by the steps and gate
  for (const [x, z, s] of [[0.15, z1 + 0.35, 1.2], [2.6, z1 + 0.45, 1.0], [1.0, pz1 - 0.6, 0.9]]) plant(new Placer(S, x, GY, z, 0, colliders), s, 'potBlack', 14, x * 13 + z);
  // garden bollards along the walkway
  for (let z = z1 + 3; z < pz1 - 1; z += 3) bollard(S, lights, 2.08, z);
  colliders.push({ x0: 2.0, z0: z1 + 2.2, x1: 2.55, z1: pz1 - 0.3, y0: -5, y1: 5 });

  // a few neighbouring plot hints (low, so the house reads clearly)
  for (const [a, b, c, d] of [[-14, -6, -3, 22], [9, -6, 20, 22]]) S.boxMinMax('grass', a, GY - 0.01, b, c, GY + 0.005, d);

  return lights;
}
