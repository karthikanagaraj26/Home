import { useEffect, useRef } from 'react';
import { ROOMS, WALLS, BUILDING, STAIR_ZONES, CUTOUT } from '../engine/plan.js';

const S = 21; // px per metre
const PAD = 10;

/** Live 2D plan of the current level with the camera position and view direction. */
export default function Minimap({ engine }) {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current; const g = cv.getContext('2d');
    const W = BUILDING.x1 * S + PAD * 2, Hh = BUILDING.z1 * S + PAD * 2;
    const dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = Hh * dpr; cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
    let raf, last = 0;
    const X = (x) => PAD + x * S, Z = (z) => PAD + z * S;
    const draw = (t) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 90) return; last = t;
      const st = engine.current?.state?.(); if (!st) return;
      const lv = Math.max(0, Math.min(1, st.level));
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, Hh);
      g.fillStyle = 'rgba(20,22,26,0.0)'; g.fillRect(0, 0, W, Hh);
      for (const r of ROOMS) {
        if (r.level !== lv) continue;
        g.fillStyle = r.outdoor ? 'rgba(160,190,150,0.25)' : r.wall === 'bath' ? 'rgba(150,180,200,0.28)' : 'rgba(235,225,205,0.22)';
        for (const [x0, z0, x1, z1] of r.rects) g.fillRect(X(x0), Z(z0), (x1 - x0) * S, (z1 - z0) * S);
      }
      // stairs
      g.strokeStyle = 'rgba(220,120,90,0.8)'; g.lineWidth = 0.8;
      for (const [x0, z0, x1, z1] of STAIR_ZONES[lv]) {
        g.strokeRect(X(x0), Z(z0), (x1 - x0) * S, (z1 - z0) * S);
        const vertical = z1 - z0 > x1 - x0;
        for (let k = vertical ? z0 : x0; k < (vertical ? z1 : x1); k += 0.28) {
          g.beginPath(); if (vertical) { g.moveTo(X(x0), Z(k)); g.lineTo(X(x1), Z(k)); } else { g.moveTo(X(k), Z(z0)); g.lineTo(X(k), Z(z1)); } g.stroke();
        }
      }
      if (lv === 1) {
        const [a, b, c, d] = CUTOUT; g.strokeStyle = 'rgba(120,170,220,0.9)';
        g.strokeRect(X(a), Z(b), (c - a) * S, (d - b) * S);
        g.beginPath(); g.moveTo(X(a), Z(b)); g.lineTo(X(c), Z(d)); g.moveTo(X(c), Z(b)); g.lineTo(X(a), Z(d)); g.stroke();
      }
      // walls (with openings as gaps)
      g.strokeStyle = '#f2ede4'; g.lineCap = 'butt';
      for (const w of WALLS[lv]) {
        const [ax, az] = w.a, [bx, bz] = w.b; const L = Math.hypot(bx - ax, bz - az); const dx = (bx - ax) / L, dz = (bz - az) / L;
        g.lineWidth = w.t * S;
        let cur = -w.t / 2;
        const segs = [];
        for (const o of [...w.openings].sort((p, q) => p.at - q.at)) { if (o.kind === 'window' || o.kind === 'vent') continue; segs.push([cur, o.at - o.w / 2]); cur = o.at + o.w / 2; }
        segs.push([cur, L + w.t / 2]);
        for (const [u0, u1] of segs) { g.beginPath(); g.moveTo(X(ax + dx * u0), Z(az + dz * u0)); g.lineTo(X(ax + dx * u1), Z(az + dz * u1)); g.stroke(); }
        g.lineWidth = 2; g.strokeStyle = '#7fb6d8';
        for (const o of w.openings) if (o.kind === 'window' || o.kind === 'vent') { const u0 = o.at - o.w / 2, u1 = o.at + o.w / 2; g.beginPath(); g.moveTo(X(ax + dx * u0), Z(az + dz * u0)); g.lineTo(X(ax + dx * u1), Z(az + dz * u1)); g.stroke(); }
        g.strokeStyle = '#f2ede4';
      }
      // labels
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.font = '500 8.5px Inter, sans-serif'; g.textAlign = 'center';
      for (const r of ROOMS) {
        if (r.level !== lv) continue; const [x0, z0, x1, z1] = r.rects[0];
        const short = r.name.replace('Attached Toilet', 'A.Toilet').replace(' (bedroom)', '').replace(' (master)', '').replace('Bedroom', 'Bed');
        g.fillText(short, X((x0 + x1) / 2), Z((z0 + z1) / 2) + 3);
      }
      // camera
      if (st.mode === 'walk' || st.mode === 'exterior' || st.mode === 'ground' || st.mode === 'first') {
        const cx = X(st.x), cz = Z(st.z);
        const inside = st.x > -2 && st.x < BUILDING.x1 + 2 && st.z > -2 && st.z < BUILDING.z1 + 2;
        if (st.mode === 'walk' && inside) {
          g.fillStyle = 'rgba(255,190,90,0.25)';
          g.beginPath(); g.moveTo(cx, cz); g.arc(cx, cz, 36, Math.PI / 2 - st.yaw - 0.55, Math.PI / 2 - st.yaw + 0.55); g.closePath(); g.fill();
          g.fillStyle = '#ffb347'; g.beginPath(); g.arc(cx, cz, 4.5, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#1b1b1b'; g.lineWidth = 1.2; g.stroke();
        }
      }
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = '600 10px Inter, sans-serif'; g.textAlign = 'left';
      g.fillText(lv === 0 ? 'GROUND FLOOR' : 'FIRST FLOOR', PAD, Hh - 2);
      g.textAlign = 'right'; g.fillText('FRONT ↓', W - PAD, Hh - 2);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  return <div className="minimap"><canvas ref={ref} /></div>;
}
