import * as THREE from 'three';
import { Placer, G } from './batcher.js';
import {
  H, LEVEL_Y, ROOF_Y, BUILDING, ROOMS, WALLS, STAIR, SLAB_HOLES, CUTOUT, RAILS, roomAt,
} from './plan.js';

const levelY = (lv) => (lv === 2 ? ROOF_Y : LEVEL_Y[lv]);
const wallHeight = (lv) => (lv === 2 ? H.mumty : H.clear);

const DEFAULTS = {
  door: { sill: 0, head: H.doorHead }, bathDoor: { sill: 0, head: H.doorHead }, mainDoor: { sill: 0, head: 2.2 },
  rearDoor: { sill: 0, head: H.doorHead }, slider: { sill: 0, head: 2.2 }, opening: { sill: 0, head: 2.2 },
  window: { sill: H.winSill, head: H.winHead }, vent: { sill: 1.8, head: 2.4 },
};

/** Subtract an axis-aligned hole from a list of rects [x0,z0,x1,z1]. */
export function subtractRects(rects, hole) {
  const out = [];
  for (const r of rects) {
    const [x0, z0, x1, z1] = r; const [hx0, hz0, hx1, hz1] = hole;
    if (hx1 <= x0 || hx0 >= x1 || hz1 <= z0 || hz0 >= z1) { out.push(r); continue; }
    if (hz0 > z0) out.push([x0, z0, x1, hz0]);
    if (hz1 < z1) out.push([x0, hz1, x1, z1]);
    const cz0 = Math.max(z0, hz0), cz1 = Math.min(z1, hz1);
    if (hx0 > x0) out.push([x0, cz0, hx0, cz1]);
    if (hx1 < x1) out.push([hx1, cz0, x1, cz1]);
  }
  return out;
}

function finishFor(level, x, z) {
  const r = roomAt(level, x, z);
  if (!r) return { key: 'extPaint', ext: true };
  if (r.wall === 'outdoor') return { key: r.id === 'sitout' ? 'stoneCladding' : 'extPaint', ext: true };
  if (r.wall === 'bath') return { key: 'bathWall', bath: true };
  return { key: r.paint || 'paint' };
}

// --------------------------------------------------------------------------------- WALLS
export function buildWalls(level, B, colliders) {
  const y0 = levelY(level), Hw = wallHeight(level);
  for (const w of WALLS[level]) {
    const [ax, az] = w.a, [bx, bz] = w.b;
    const L = Math.hypot(bx - ax, bz - az);
    const dx = (bx - ax) / L, dz = (bz - az) / L;
    const nx = dz, nz = -dx; // left normal
    const theta = Math.atan2(-dz, dx);
    const P = new Placer(B, ax, y0, az, theta, colliders, level);
    const t = w.t;
    const ops = [...w.openings].map((o) => ({ ...DEFAULTS[o.kind], ...o })).sort((a, b) => a.at - b.at);

    const pieces = [];
    let cur = -t / 2;
    for (const o of ops) {
      const u0 = o.at - o.w / 2, u1 = o.at + o.w / 2;
      if (u0 > cur) pieces.push({ u0: cur, u1: u0, yb: 0, yt: Hw });
      if (o.sill > 0) pieces.push({ u0, u1, yb: 0, yt: o.sill });
      if (o.head < Hw) pieces.push({ u0, u1, yb: o.head, yt: Hw });
      cur = u1;
    }
    if (L + t / 2 > cur) pieces.push({ u0: cur, u1: L + t / 2, yb: 0, yt: Hw });

    for (const pc of pieces) {
      const len = pc.u1 - pc.u0, mid = (pc.u0 + pc.u1) / 2, h = pc.yt - pc.yb;
      P.box('paint', len, h, t, mid, pc.yb, 0);
      if (pc.yb === 0) P.collide(len, t, mid, 0, -0.3, Hw);
      // finish skins on both faces, split into runs by the room on that side
      for (const s of [1, -1]) {
        const off = s * (t / 2 + 0.12);
        let runStart = pc.u0, runF = null;
        const flush = (uEnd) => {
          if (!runF || uEnd - runStart < 1e-3) return;
          const ul = uEnd - runStart, um = (runStart + uEnd) / 2;
          const lz = -s * (t / 2 + 0.0025);
          const yb = pc.yb, yt = pc.yt;
          if (runF.bath) {
            const tileTop = 2.1;
            if (yb < tileTop) P.box('bathWall', ul, Math.min(yt, tileTop) - yb, 0.005, um, yb, lz);
            if (yt > tileTop) P.box('paint', ul, yt - Math.max(yb, tileTop), 0.005, um, Math.max(yb, tileTop), lz);
          } else {
            P.box(runF.key, ul, h, 0.005, um, yb, lz);
            if (!runF.ext && yb === 0 && level < 2) P.box('skirting', ul, 0.09, 0.014, um, 0, -s * (t / 2 + 0.007));
          }
        };
        const step = 0.05;
        for (let u = pc.u0; u <= pc.u1 + 1e-6; u += step) {
          const uu = Math.min(u + step / 2, pc.u1);
          const wx = ax + dx * uu + nx * off, wz = az + dz * uu + nz * off;
          const f = finishFor(level, wx, wz);
          if (!runF || f.key !== runF.key) { flush(Math.min(u, pc.u1)); runStart = Math.min(u, pc.u1); runF = f; }
        }
        flush(pc.u1);
      }
    }

    // fixtures in openings
    for (const o of ops) buildOpening(P, o, w, level, { ax, az, dx, dz, nx, nz, t, y0 }, colliders);
  }
}

function sideIsExterior(level, g, at, s) {
  const off = s * (g.t / 2 + 0.15);
  const r = roomAt(level, g.ax + g.dx * at + g.nx * off, g.az + g.dz * at + g.nz * off);
  return !r || r.outdoor;
}

function buildOpening(P, o, w, level, g, colliders) {
  const t = g.t, u0 = o.at - o.w / 2, u1 = o.at + o.w / 2, W = o.w;
  // exterior side (local z sign): normal side s ⇒ local z = −s
  const sExt = sideIsExterior(level, g, o.at, 1) ? 1 : sideIsExterior(level, g, o.at, -1) ? -1 : 0;
  const zExt = -sExt;

  if (o.kind === 'window' || o.kind === 'vent') {
    const sill = o.sill, head = o.head, hh = head - sill;
    const fz = zExt * (t / 2 - 0.06); // frame plane near the exterior face
    const fw = 0.055, fd = 0.07;
    P.box('frameDark', W, fw, fd, o.at, sill, fz);
    P.box('frameDark', W, fw, fd, o.at, head - fw, fz);
    P.box('frameDark', fw, hh, fd, u0 + fw / 2, sill, fz);
    P.box('frameDark', fw, hh, fd, u1 - fw / 2, sill, fz);
    if (o.kind === 'vent') {
      for (let i = 0; i < 4; i++) P.box('glassFrosted', W - 2 * fw, 0.12, 0.008, o.at, sill + fw + 0.02 + i * ((hh - 2 * fw) / 4), fz, 0, -0.5);
    } else {
      const panes = W > 1.3 ? 3 : 2;
      for (let i = 1; i < panes; i++) P.box('frameDark', 0.045, hh - 2 * fw, fd * 0.8, u0 + (W * i) / panes, sill + fw, fz);
      P.box('glass', W - 2 * fw, hh - 2 * fw, 0.01, o.at, sill + fw, fz);
      // granite sill inside, chajja (sunshade) outside
      if (sExt) {
        P.box('granite', W + 0.08, 0.025, t / 2 + 0.03, o.at, sill - 0.025, -zExt * (t / 4) + 0.0);
        P.box('extGrey', W + 0.4, 0.08, 0.5, o.at, head + 0.12, zExt * (t / 2 + 0.25));
        P.box('extGrey', W + 0.06, 0.05, 0.06, o.at, sill - 0.05, zExt * (t / 2 + 0.03));
      }
    }
    return;
  }

  // thresholds for walk-through openings
  if (level < 2) P.box('granite', W, 0.014, t + 0.02, o.at, 0, 0);

  if (o.kind === 'opening') {
    // slim wooden architrave
    for (const zz of [t / 2 + 0.008, -(t / 2 + 0.008)]) {
      P.box('woodDark', W + 0.12, 0.06, 0.016, o.at, o.head, zz);
      P.box('woodDark', 0.06, o.head, 0.016, u0 - 0.03, 0, zz);
      P.box('woodDark', 0.06, o.head, 0.016, u1 + 0.03, 0, zz);
    }
    return;
  }

  if (o.kind === 'slider') {
    const head = o.head, fw = 0.05;
    const fz = zExt * (t / 2 - 0.07);
    P.box('frameDark', W, fw, 0.09, o.at, head - fw, fz);
    P.box('frameDark', W, 0.03, 0.09, o.at, 0.0, fz);
    P.box('frameDark', fw, head, 0.09, u0 + fw / 2, 0, fz);
    P.box('frameDark', fw, head, 0.09, u1 - fw / 2, 0, fz);
    // two panels, one slid over the other ⇒ half the opening is clear
    const pw = W / 2 + 0.03;
    for (const [cu, dz] of [[u0 + pw / 2, -0.02], [u0 + pw / 2 + 0.04, 0.02]]) {
      P.box('frameDark', pw, 0.045, 0.04, cu, 0.03, fz + dz);
      P.box('frameDark', pw, 0.045, 0.04, cu, head - fw - 0.045, fz + dz);
      P.box('frameDark', 0.045, head - fw - 0.03, 0.04, cu - pw / 2 + 0.0225, 0.03, fz + dz);
      P.box('frameDark', 0.045, head - fw - 0.03, 0.04, cu + pw / 2 - 0.0225, 0.03, fz + dz);
      P.box('glass', pw - 0.09, head - fw - 0.12, 0.01, cu, 0.075, fz + dz);
    }
    P.collide(pw + 0.05, 0.12, u0 + pw / 2, fz, 0, 2.2);
    return;
  }

  // ---- hinged doors
  const head = o.head, fwid = 0.07;
  const frameKey = o.kind === 'bathDoor' ? 'woodDark' : 'woodDark';
  P.box(frameKey, W, fwid, t + 0.03, o.at, head - fwid, 0);
  P.box(frameKey, fwid, head, t + 0.03, u0 + fwid / 2, 0, 0);
  P.box(frameKey, fwid, head, t + 0.03, u1 - fwid / 2, 0, 0);
  const leafW = W - 2 * fwid, leafH = head - fwid - 0.01, lt = 0.04;
  const leafKey = o.kind === 'mainDoor' || o.kind === 'rearDoor' ? 'teakDoor' : o.kind === 'bathDoor' ? 'laminateGrey' : 'laminate';
  const swing = o.swing || 1; // normal side s ⇒ local z = −s
  const lzDir = -swing;
  const hingeU = o.hinge === 'b' ? u1 - fwid - lt / 2 : u0 + fwid + lt / 2;
  const leafZ = lzDir * (t / 2 + leafW / 2 + 0.005);
  // open leaf (≈90°) standing perpendicular to the wall
  P.box(leafKey, lt, leafH, leafW, hingeU, 0.008, leafZ);
  P.collide(lt + 0.04, leafW, hingeU, leafZ, 0, 2);
  const hz = lzDir * (t / 2 + leafW - 0.07);
  if (o.kind === 'mainDoor') {
    // carved-groove panels and tall brass pull
    for (let i = 0; i < 7; i++) {
      for (const sx of [1, -1]) P.box('woodDark', 0.004, 0.012, leafW - 0.16, hingeU + sx * (lt / 2 + 0.001), 0.35 + i * 0.25, leafZ);
    }
    for (const sx of [1, -1]) P.box('brass', 0.02, 0.8, 0.025, hingeU + sx * (lt / 2 + 0.04), 0.7, hz);
  } else {
    for (const sx of [1, -1]) {
      P.box('chrome', 0.05, 0.02, 0.02, hingeU + sx * (lt / 2 + 0.03), 1.02, hz);
      P.box('chrome', 0.02, 0.02, 0.13, hingeU + sx * (lt / 2 + 0.05), 1.02, hz + 0.05 * -lzDir);
    }
  }
}

// --------------------------------------------------------------------------------- SLABS & FLOORS
export function buildSlabs(B, groups, colliders) {
  const { x0, x1, z0, z1 } = BUILDING;
  // plinth
  groups.L0.boxMinMax('plinthStone', x0 - 0.02, -H.plinth, z0 - 0.02, x1 + 0.02, 0, z1 + 0.02);
  // sit-out front step inside the footprint + 2 steps down to the yard
  groups.L0.boxMinMax('stoneFloor', 0, -0.15, 12.624, 2.4, -0.15 + 0.001, z1);
  groups.L0.boxMinMax('granite', 0.3, -0.3, z1, 2.4, -0.15, z1 + 0.3);
  groups.L0.boxMinMax('granite', 0.3, -0.45, z1 + 0.3, 2.4, -0.3, z1 + 0.6);
  groups.L0.boxMinMax('plinthStone', 0, -0.45, 12.624, 2.4, -0.15, z1);
  // rear step from dining (drawn on the GF plan)
  groups.L0.boxMinMax('granite', 1.45, -0.225, -0.45, 2.8, -0.0, 0);
  groups.L0.boxMinMax('granite', 1.45, -0.45, -0.75, 2.8, -0.225, -0.45);

  // first-floor slab (GF ceiling) and roof slab with stair / cut-out holes
  for (const [lv, grp] of [[1, groups.L1], [2, groups.roof]]) {
    let rects = [[x0, z0, x1, z1]];
    for (const h of SLAB_HOLES[lv]) rects = subtractRects(rects, h);
    const top = lv === 1 ? LEVEL_Y[1] : ROOF_Y;
    for (const r of rects) grp.boxMinMax('ceiling', r[0], top - H.slab, r[1], r[2], top, r[3]);
    if (lv === 2) for (const r of rects) grp.boxMinMax('terraceFloor', Math.max(r[0], 0.114), top, Math.max(r[1], 0.114), Math.min(r[2], 5.982), top + 0.012, Math.min(r[3], 13.119));
  }

  // room floor finishes
  for (const room of ROOMS) {
    if (room.level === 2) continue;
    const grp = room.level === 0 ? groups.L0 : groups.L1;
    const y = LEVEL_Y[room.level];
    for (const [rx0, rz0, rx1, rz1] of room.rects) grp.boxMinMax(room.floor, rx0 - 0.06, y, rz0 - 0.06, rx1 + 0.06, y + 0.012, rz1 + 0.06);
  }
  // sit-out base slab under finish (open front) + column carrying the balcony corner
  groups.L0.boxMinMax('stoneCladding', 0, 0, 12.95, 0.3, H.clear, 13.233);
  colliders.push({ x0: 0, z0: 12.95, x1: 0.3, z1: 13.233, y0: -1, y1: 3 });

  // facade bands at floor level and roof
  const band = (grp, y, h, d) => {
    grp.boxMinMax('extGrey', x0 - d, y, z0 - d, x1 + d, y + h, z0 + 0.02);
    grp.boxMinMax('extGrey', x0 - d, y, z1 - 0.02, x1 + d, y + h, z1 + d);
    grp.boxMinMax('extGrey', x0 - d, y, z0, x0 + 0.02, y + h, z1);
    grp.boxMinMax('extGrey', x1 - 0.02, y, z0, x1 + d, y + h, z1);
  };
  band(groups.L1, LEVEL_Y[1] - 0.2, 0.3, 0.05);
  band(groups.roof, ROOF_Y - 0.2, 0.3, 0.05);

  // roof parapet with coping
  const pt = 0.15, ph = H.parapet;
  const par = [[x0, z0, x1, z0 + pt], [x0, z1 - pt, x1, z1], [x0, z0, x0 + pt, z1], [x1 - pt, z0, x1, z1]];
  for (const [a, b, c, d] of par) {
    groups.roof.boxMinMax('extPaint', a, ROOF_Y + 0.1, b, c, ROOF_Y + ph, d);
    groups.roof.boxMinMax('extGrey', a - 0.03, ROOF_Y + ph, b - 0.03, c + 0.03, ROOF_Y + ph + 0.06, d + 0.03);
    colliders.push({ x0: a, z0: b, x1: c, z1: d, y0: ROOF_Y - 0.2, y1: ROOF_Y + 2 });
  }
  // stair cabin (mumty) roof slab + parapet band + water tank
  const mt = ROOF_Y + H.mumty;
  groups.roof.boxMinMax('ceiling', -0.05, mt, 3.277, 3.45, mt + 0.15, 6.714);
  groups.roof.boxMinMax('extGrey', -0.08, mt + 0.15, 3.25, 3.48, mt + 0.42, 6.74);
  groups.roof.boxMinMax('extPaint', 0, mt + 0.15, 3.3, 3.4, mt + 0.4, 6.69);
  const P = new Placer(groups.roof, 1.7, mt + 0.42, 5.0, 0);
  P.cyl('plasticBlack', 0.55, 1.15, 0, 0, 0, 32);
  P.cyl('plasticBlack', 0.3, 0.12, 0, 1.15, 0, 24);
  for (const [lx, lz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) P.cyl('concrete', 0.07, 0.05, lx, -0.05, lz, 10);
}

// --------------------------------------------------------------------------------- STAIRS
const UP = new THREE.Vector3(0, 1, 0);
function cylBetween(B, key, a, b, r, seg = 12) {
  const dir = new THREE.Vector3().subVectors(b, a); const len = dir.length();
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()),
    new THREE.Vector3(r * 2, len, r * 2),
  );
  B.add(G.cyl(seg), key, m);
}

/** Parallelogram panel between two points along an edge (sloped glass balustrade). */
function panel(B, key, a, b, h, thick) {
  const dir = new THREE.Vector3().subVectors(b, a); const horiz = new THREE.Vector3(dir.x, 0, dir.z).normalize();
  const side = new THREE.Vector3(-horiz.z, 0, horiz.x).multiplyScalar(thick / 2);
  const v = [
    a.clone().sub(side), b.clone().sub(side), b.clone().sub(side).add(new THREE.Vector3(0, h, 0)), a.clone().sub(side).add(new THREE.Vector3(0, h, 0)),
    a.clone().add(side), b.clone().add(side), b.clone().add(side).add(new THREE.Vector3(0, h, 0)), a.clone().add(side).add(new THREE.Vector3(0, h, 0)),
  ];
  const idx = [0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6, 4, 0, 3, 4, 3, 7, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 4, 5, 1, 4, 1, 0];
  const pos = new Float32Array(idx.length * 3);
  idx.forEach((k, i) => { pos[i * 3] = v[k].x; pos[i * 3 + 1] = v[k].y; pos[i * 3 + 2] = v[k].z; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
  B.add(g, key);
  g.dispose();
}

export function railing(B, a, b, { h = 0.95, glass = 'glassRail' } = {}) {
  panel(B, glass, new THREE.Vector3(a.x, a.y + 0.06, a.z), new THREE.Vector3(b.x, b.y + 0.06, b.z), h - 0.12, 0.012);
  cylBetween(B, 'steel', new THREE.Vector3(a.x, a.y + h, a.z), new THREE.Vector3(b.x, b.y + h, b.z), 0.022);
  panel(B, 'steel', new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(b.x, b.y, b.z), 0.07, 0.04);
  for (const p of [a, b]) cylBetween(B, 'steel', new THREE.Vector3(p.x, p.y, p.z), new THREE.Vector3(p.x, p.y + h, p.z), 0.022);
}

export function buildStairs(groups, colliders) {
  const S = STAIR, r = S.riser, tr = S.tread;
  for (const [base, grp] of [[0, groups.L0], [H.f2f, groups.L1]]) {
    // ---- flight A (rises towards the rear, −z)
    for (let i = 0; i < S.nA - 1; i++) {
      const zf = S.zA0 - i * tr, zb = zf - tr, top = base + (i + 1) * r;
      grp.boxMinMax('paint', S.xa0, top - r - 0.17, zb, S.xa1, top - 0.03, zf);
      grp.boxMinMax('granite', S.xa0, top - 0.03, zb, S.xa1 + 0.015, top, zf + 0.025);
      grp.boxMinMax('graniteLight', S.xa0, top - r - 0.0, zf - 0.004, S.xa1, top - 0.03, zf + 0.004);
    }
    // waist slab under flight A
    {
      const a = new THREE.Vector3((S.xa0 + S.xa1) / 2, base - 0.17, S.zA0 + 0.02);
      const b = new THREE.Vector3((S.xa0 + S.xa1) / 2, base + S.landY - r - 0.17, S.zb1);
      const dir = new THREE.Vector3().subVectors(b, a); const len = dir.length();
      const ang = Math.atan2(dir.y, -dir.z);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5).add(new THREE.Vector3(0, -0.07, 0)),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(ang, 0, 0)),
        new THREE.Vector3(S.xa1 - S.xa0, 0.15, len));
      grp.add(G.box(), 'ceiling', m);
    }
    // ---- landing
    grp.boxMinMax('ceiling', S.xa0, base + S.landY - 0.2, S.zb0, S.xa1, base + S.landY - 0.03, S.zb1);
    grp.boxMinMax('granite', S.xa0, base + S.landY - 0.03, S.zb0, S.xa1, base + S.landY, S.zb1 + 0.02);
    // ---- flight B (rises towards +x)
    for (let j = 0; j < S.nB - 1; j++) {
      const xb = S.xa1 + j * tr, xf = xb + tr, top = base + S.landY + (j + 1) * r;
      grp.boxMinMax('paint', xb, top - r - 0.17, S.zb0, xf, top - 0.03, S.zb1);
      grp.boxMinMax('granite', xb - 0.025, top - 0.03, S.zb0, xf, top, S.zb1 + 0.015);
      grp.boxMinMax('graniteLight', xb - 0.004, top - r, S.zb0, xb + 0.004, top - 0.03, S.zb1);
    }
    {
      const a = new THREE.Vector3(S.xa1, base + S.landY - 0.17, (S.zb0 + S.zb1) / 2);
      const b = new THREE.Vector3(S.xB1, base + H.f2f - r - 0.17, (S.zb0 + S.zb1) / 2);
      const dir = new THREE.Vector3().subVectors(b, a); const len = dir.length();
      const ang = Math.atan2(dir.y, dir.x);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5).add(new THREE.Vector3(0, -0.07, 0)),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, ang)),
        new THREE.Vector3(len, 0.15, S.zb1 - S.zb0));
      grp.add(G.box(), 'ceiling', m);
    }
    // ---- balustrades
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    railing(grp, V(S.xa1, base + r, S.zA0), V(S.xa1, base + S.landY, S.zb1));
    railing(grp, V(S.xa1, base + S.landY, S.zb1), V(S.xB1, base + H.f2f, S.zb1));
  }

  // first-floor cut-out & arrival railings
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const yF = LEVEL_Y[1];
  railing(groups.L1, V(S.xB1, yF, S.zb1), V(CUTOUT[2], yF, S.zb1));
  railing(groups.L1, V(CUTOUT[2], yF, CUTOUT[1]), V(CUTOUT[2], yF, CUTOUT[3]));
  railing(groups.L1, V(CUTOUT[0], yF, CUTOUT[3]), V(CUTOUT[2], yF, CUTOUT[3]));
  // terrace (inside stair cabin) edge over flight A'
  railing(groups.roof, V(S.xa1, ROOF_Y, S.zb1), V(S.xa1, ROOF_Y, 6.5));
  railing(groups.roof, V(S.xa0, ROOF_Y, 6.5), V(S.xa1, ROOF_Y, 6.5));

  // under-stair storage (GF, under flight B) and pebble bed under flight A
  const P = new Placer(groups.L0, (S.xa1 + 2.5) / 2, 0, (S.zb0 + S.zb1) / 2, 0);
  P.box('woodDark', 2.5 - S.xa1, 1.75, S.zb1 - S.zb0 - 0.02, 0, 0, 0);
  for (let i = 0; i < 3; i++) P.box('woodDark', 0.006, 1.6, 0.02, -0.68 + i * 0.45 + 0.225, 0.08, (S.zb1 - S.zb0) / 2 - 0.005);
  groups.L0.boxMinMax('pebbles', S.xa0 + 0.02, 0, 4.5, S.xa1 - 0.02, 0.06, 7.2);

  // walk colliders (y-ranges let walkers on different levels pass correctly)
  colliders.push(
    { x0: 1.10, z0: 4.42, x1: 1.19, z1: 7.85, y0: -1, y1: 99 },
    { x0: 1.143, z0: 4.39, x1: 3.175, z1: 4.46, y0: 1.9, y1: 99 },
    { x0: 3.15, z0: 4.42, x1: 3.2, z1: 7.214, y0: 2.5, y1: 6.0 },
    { x0: 1.143, z0: 7.19, x1: 3.175, z1: 7.24, y0: 2.5, y1: 6.0 },
    { x0: 1.143, z0: 3.505, x1: 2.55, z1: 4.42, y0: -1, y1: 1.9 },
    { x0: 0.229, z0: 6.45, x1: 1.143, z1: 6.55, y0: 6.0, y1: 99 },
  );
}

// --------------------------------------------------------------------------------- BALCONY RAILS
export function buildRails(groups, colliders) {
  for (const r of RAILS) {
    const grp = r.level === 0 ? groups.L0 : groups.L1;
    const y = LEVEL_Y[r.level];
    const a = new THREE.Vector3(r.a[0], y, r.a[1]), b = new THREE.Vector3(r.b[0], y, r.b[1]);
    if (r.type === 'parapet') {
      grp.boxMinMax('stoneCladding', Math.min(a.x, b.x) - 0.06, y, Math.min(a.z, b.z), Math.max(a.x, b.x) + 0.1, y + 0.75, Math.max(a.z, b.z));
      grp.boxMinMax('granite', Math.min(a.x, b.x) - 0.08, y + 0.75, Math.min(a.z, b.z), Math.max(a.x, b.x) + 0.12, y + 0.79, Math.max(a.z, b.z));
    } else {
      railing(grp, a, b, { h: 1.05 });
    }
    colliders.push({ x0: Math.min(a.x, b.x) - 0.06, z0: Math.min(a.z, b.z) - 0.06, x1: Math.max(a.x, b.x) + 0.06, z1: Math.max(a.z, b.z) + 0.06, y0: y - 0.2, y1: y + 2.5 });
  }
}
