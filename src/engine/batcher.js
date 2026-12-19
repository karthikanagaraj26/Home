import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

// shared primitive cache (geometries are cloned when baked)
const PRIM = new Map();
function prim(key, make) { if (!PRIM.has(key)) PRIM.set(key, make()); return PRIM.get(key); }
export const G = {
  box: () => prim('box', () => new THREE.BoxGeometry(1, 1, 1)),
  rbox: (w, h, d, r, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)),
  cyl: (seg = 24) => prim('cyl' + seg, () => new THREE.CylinderGeometry(0.5, 0.5, 1, seg)),
  sphere: (seg = 24) => prim('sph' + seg, () => new THREE.SphereGeometry(0.5, seg, Math.max(8, seg / 2))),
  plane: () => prim('plane', () => new THREE.PlaneGeometry(1, 1)),
};

/**
 * Batcher: collects transformed geometries per material key and merges them into one mesh per
 * material, so a whole floor renders in a few dozen draw calls.
 */
export class Batcher {
  constructor(materials) {
    this.mats = materials;
    this.buckets = new Map();
  }

  add(geom, key, matrix) {
    let g = geom.index ? geom.toNonIndexed() : geom.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (matrix) g.applyMatrix4(matrix);
    if (!this.mats.keepUV(key)) boxUV(g, this.mats.uvScale(key));
    if (!this.buckets.has(key)) this.buckets.set(key, []);
    this.buckets.get(key).push(g);
    return g;
  }

  /** axis-aligned box by min/max corners */
  boxMinMax(key, x0, y0, z0, x1, y1, z1) {
    _m.compose(_v.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), _q.identity(), _s.set(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)));
    return this.add(G.box(), key, _m);
  }

  build(group, { receive = true } = {}) {
    for (const [key, list] of this.buckets) {
      if (!list.length) continue;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const mesh = new THREE.Mesh(merged, this.mats.get(key));
      mesh.castShadow = this.mats.castsShadow(key);
      mesh.receiveShadow = receive && !this.mats.isGlass(key);
      mesh.name = key;
      mesh.userData.glass = this.mats.isGlass(key);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
    }
    this.buckets.clear();
    return group;
  }
}

/** World-space box-projected UVs so texture scale is physically consistent across all surfaces. */
export function boxUV(g, scale) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  const s = 1 / (scale || 1);
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ny >= nx && ny >= nz) uv.setXY(i, x * s, z * s);
    else if (nx >= nz) uv.setXY(i, z * s, y * s);
    else uv.setXY(i, x * s, y * s);
  }
  uv.needsUpdate = true;
}

/**
 * Placer: local coordinate frame for furniture. Local +z is the piece's FRONT; `rot` turns it.
 * All y values passed to helpers are the BOTTOM of the part (so nothing floats).
 */
export class Placer {
  constructor(batcher, x, y, z, rot = 0, colliders = null, level = 0) {
    this.b = batcher;
    this.base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(1, 1, 1));
    this.rot = rot; this.x = x; this.y = y; this.z = z;
    this.colliders = colliders; this.level = level;
  }
  _mat(lx, ly, lz, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    _e.set(rx, ry, rz, 'YXZ');
    const local = new THREE.Matrix4().compose(_v.set(lx, ly, lz), _q.setFromEuler(_e), _s.set(sx, sy, sz));
    return new THREE.Matrix4().multiplyMatrices(this.base, local);
  }
  /** box w×h×d with bottom-centre at (lx, ly, lz) */
  box(key, w, h, d, lx, ly, lz, ry = 0, rx = 0, rz = 0) { return this.b.add(G.box(), key, this._mat(lx, ly + h / 2, lz, w, h, d, rx, ry, rz)); }
  rbox(key, w, h, d, r, lx, ly, lz, ry = 0, rx = 0, rz = 0) { return this.b.add(G.rbox(w, h, d, r), key, this._mat(lx, ly + h / 2, lz, 1, 1, 1, rx, ry, rz)); }
  cyl(key, r, h, lx, ly, lz, seg = 20, rx = 0, rz = 0, ry = 0) { return this.b.add(G.cyl(seg), key, this._mat(lx, ly + h / 2, lz, r * 2, h, r * 2, rx, ry, rz)); }
  cylAt(key, r, h, lx, ly, lz, seg = 20, rx = 0, ry = 0, rz = 0) { return this.b.add(G.cyl(seg), key, this._mat(lx, ly, lz, r * 2, h, r * 2, rx, ry, rz)); }
  sphere(key, rx_, ry_, rz_, lx, ly, lz, seg = 20) { return this.b.add(G.sphere(seg), key, this._mat(lx, ly, lz, rx_ * 2, ry_ * 2, rz_ * 2)); }
  geom(key, geometry, lx, ly, lz, rx = 0, ry = 0, rz = 0, s = 1) { return this.b.add(geometry, key, this._mat(lx, ly, lz, s, s, s, rx, ry, rz)); }
  plane(key, w, h, lx, ly, lz, rx = 0, ry = 0, rz = 0) { return this.b.add(G.plane(), key, this._mat(lx, ly, lz, w, h, 1, rx, ry, rz)); }
  /** register a walk-blocking footprint (local rect centred at lx,lz) */
  collide(w, d, lx = 0, lz = 0, yMin = 0, yMax = 1.2) {
    if (!this.colliders) return;
    const c = Math.cos(this.rot), s = Math.sin(this.rot);
    const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [
      this.x + (lx + a) * c + (lz + b) * s,
      this.z - (lx + a) * s + (lz + b) * c,
    ]);
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    this.colliders.push({ x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs), y0: this.y + yMin, y1: this.y + yMax });
  }
}
