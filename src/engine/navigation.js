import * as THREE from 'three';
import { groundAt, H, LEVEL_Y, ROOF_Y, BUILDING } from './plan.js';

export const EYE = 1.62;
const RADIUS = 0.22;

/** Named viewpoints (feet position + look target) used by the room list and the guided tour. */
export const VIEWPOINTS = [
  { id: 'gate', label: 'Front gate', p: [1.45, -0.45, 24.6], look: [3.0, 3.0, 7.0] },
  { id: 'sitout', label: 'Sit-out', p: [1.2, 0, 12.9], look: [1.25, 1.2, 10.6] },
  { id: 'foyer', label: 'Foyer', p: [1.2, 0, 10.25], look: [1.75, 1.3, 8.0] },
  { id: 'living', label: 'Living Hall', p: [1.6, 0, 8.15], look: [5.8, 1.1, 5.6] },
  { id: 'living2', label: 'Living Hall (TV side)', p: [4.9, 0, 4.75], look: [1.0, 1.7, 7.6] },
  { id: 'stairs', label: 'Staircase', p: [1.75, 0, 8.2], look: [0.7, 2.2, 4.6] },
  { id: 'dining', label: 'Dining', p: [2.4, 0, 2.95], look: [0.4, 0.9, 0.7] },
  { id: 'kitchen', label: 'Kitchen', p: [3.3, 0, 3.05], look: [5.4, 0.9, 0.6] },
  { id: 'ctoilet', label: 'C. Toilet', p: [3.15, 0, 9.22], look: [5.6, 0.9, 9.22] },
  { id: 'guest', label: 'Guest Bedroom', p: [3.07, 0, 10.35], look: [5.2, 0.9, 12.2] },
  { id: 'hall', label: 'Upper Hall', p: [3.6, H.f2f, 4.05], look: [4.6, H.f2f + 0.7, 7.6] },
  { id: 'cutout', label: 'Cut-out (double height)', p: [3.5, H.f2f, 7.75], look: [2.0, 0.6, 5.0] },
  { id: 'bedroom', label: 'Bedroom', p: [5.3, H.f2f, 2.95], look: [3.0, H.f2f + 0.7, 0.8] },
  { id: 'atoilet', label: 'Attached Toilet (bedroom)', p: [2.55, H.f2f, 2.6], look: [0.4, H.f2f + 1.0, 2.5] },
  { id: 'balconyR', label: 'Balcony (rear)', p: [2.7, H.f2f, 1.0], look: [-1.5, H.f2f + 1.0, -1.5] },
  { id: 'master', label: 'Master Bedroom', p: [3.1, H.f2f, 9.1], look: [5.2, H.f2f + 0.6, 11.6] },
  { id: 'mtoilet', label: 'Attached Toilet (master)', p: [2.75, H.f2f, 9.9], look: [0.4, H.f2f + 1.0, 9.4] },
  { id: 'balconyF', label: 'Balcony (front)', p: [1.25, H.f2f, 11.3], look: [1.6, H.f2f + 0.6, 18] },
  { id: 'terrace', label: 'Terrace', p: [4.6, ROOF_Y, 9.5], look: [3.0, ROOF_Y, 20] },
];

/** Guided walkthrough path: [x, z, lookX, lookY(rel. eye), lookZ, pause(s)] — y follows the floor/stairs. */
export const TOUR = [
  [1.45, 24.6, 2.5, 0.8, 8, 1.2],
  [1.45, 15.0, 1.3, 0.0, 10, 0],
  [1.25, 13.4, 1.25, -0.2, 10, 0],
  [1.25, 11.9, 1.25, -0.2, 9, 0.6],
  [1.25, 10.1, 1.75, -0.2, 8, 0],
  [1.75, 8.95, 1.75, -0.3, 7, 0],
  [1.75, 7.9, 5.8, -0.5, 6, 1.4],
  [1.55, 7.2, 1.6, -0.3, 4.6, 0],
  [1.55, 4.75, 4.5, -0.3, 4.7, 0],
  [3.3, 4.75, 3.3, -0.3, 3.0, 0],
  [3.3, 3.15, 4.6, -0.6, 0.6, 0],
  [3.7, 2.6, 5.2, -0.5, 0.5, 1.5],
  [3.0, 2.85, 1.0, -0.4, 2.0, 0],
  [2.3, 2.85, 0.5, -0.6, 0.8, 1.5],
  [3.1, 3.2, 3.3, -0.3, 5, 0],
  [3.3, 4.75, 1.5, -0.3, 6, 0],
  [1.55, 4.75, 1.55, -0.3, 8, 0],
  [1.55, 7.9, 0.7, -0.2, 8.3, 0],
  [0.69, 8.25, 0.69, 0.4, 4, 0.4],
  [0.69, 4.0, 3, 0.4, 4.0, 0],
  [2.95, 3.96, 4.5, 0.0, 6, 0],
  [3.6, 4.5, 4.5, -0.4, 7.5, 1.0],
  [3.6, 7.75, 2.0, -2.2, 5.5, 1.5],
  [3.1, 7.95, 3.1, -0.2, 10, 0],
  [3.1, 9.25, 5.2, -0.6, 11.6, 1.3],
  [2.75, 9.9, 0.3, -0.4, 9.4, 1.2],
  [3.0, 12.25, 0.0, -0.3, 12.3, 0],
  [1.3, 12.3, 1.3, -0.4, 18, 1.6],
  [3.0, 12.25, 3.1, -0.2, 9.0, 0],
  [3.1, 9.25, 3.1, -0.2, 7.9, 0],
  [3.1, 7.95, 3.6, -0.2, 7.5, 0],
  [3.6, 7.6, 3.6, -0.2, 4.0, 0],
  [3.6, 3.95, 5.3, -0.2, 3.5, 0],
  [5.3, 3.9, 5.3, -0.3, 2.0, 0],
  [5.3, 2.85, 3.0, -0.6, 0.8, 1.4],
  [2.65, 2.6, 0.4, -0.4, 2.4, 1.0],
  [2.65, 1.0, 0.4, -0.3, 1.0, 0],
  [1.3, 1.0, -2.0, -0.2, -2.0, 1.6],
];

const _v = new THREE.Vector3();
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class WalkController {
  constructor(camera, dom, colliders) {
    this.cam = camera; this.dom = dom; this.colliders = colliders;
    this.pos = new THREE.Vector3(1.45, -0.45, 24.6);
    this.yaw = 0; this.pitch = 0; this.tYaw = 0; this.tPitch = 0;
    this.vel = new THREE.Vector2();
    this.virt = { f: 0, s: 0, turn: 0 }; // on-screen joystick (touch devices)
    this.keys = new Set();
    this.enabled = false;
    this.fov = 62;
    this.anim = null; this.tour = null;
    this._drag = null;
    this.onDown = (e) => { if (!this.enabled) return; this._drag = { x: e.clientX, y: e.clientY }; this.stopTour(); dom.setPointerCapture?.(e.pointerId); };
    this.onMove = (e) => {
      if (!this.enabled || !this._drag) return;
      const dx = e.clientX - this._drag.x, dy = e.clientY - this._drag.y; this._drag = { x: e.clientX, y: e.clientY };
      this.tYaw -= dx * 0.0042; this.tPitch = THREE.MathUtils.clamp(this.tPitch - dy * 0.0042, -1.35, 1.35);
    };
    this.onUp = () => { this._drag = null; };
    this.onWheel = (e) => { if (!this.enabled) return; e.preventDefault(); this.fov = THREE.MathUtils.clamp(this.fov + Math.sign(e.deltaY) * 4, 30, 80); };
    this.onKey = (e) => {
      if (!this.enabled || e.target?.tagName === 'INPUT' || e.target?.tagName === 'SELECT') return;
      const k = e.code;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyE'].includes(k)) {
        if (e.type === 'keydown') { this.keys.add(k); this.stopTour(); this.anim = null; } else this.keys.delete(k);
        e.preventDefault();
      }
    };
    dom.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }

  dispose() {
    this.dom.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    this.dom.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
  }

  lookAtPoint(p, look) {
    const dx = look[0] - p[0], dy = look[1] - (p[1] + EYE), dz = look[2] - p[2];
    return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }

  /** Smoothly move the camera to a viewpoint (from wherever the camera currently is). */
  flyTo(vp, dur = 1.6) {
    this.stopTour();
    const { yaw, pitch } = this.lookAtPoint(vp.p, vp.look);
    const from = { pos: this.cam.position.clone(), q: this.cam.quaternion.clone() };
    const toPos = new THREE.Vector3(vp.p[0], vp.p[1] + EYE, vp.p[2]);
    const toQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
    this.vel.set(0, 0);
    this.anim = { t: 0, dur, from, toPos, toQ, end: () => { this.pos.set(vp.p[0], vp.p[1], vp.p[2]); this.yaw = this.tYaw = yaw; this.pitch = this.tPitch = pitch; } };
  }

  startTour() {
    this.anim = null;
    const pts = TOUR.map(([x, z, lx, ly, lz, pause]) => ({ x, z, look: [lx, ly, lz], pause }));
    const first = pts[0];
    this.pos.set(first.x, groundAt(first.x, first.z, -0.45), first.z);
    this.tour = { pts, i: 0, wait: first.pause, speed: 1.15 };
    this.yaw = this.lookAtPoint([first.x, this.pos.y, first.z], [first.look[0], this.pos.y + EYE + first.look[1], first.look[2]]).yaw;
    this.pitch = 0; this.tYaw = this.yaw; this.tPitch = 0;
  }
  stopTour() { if (this.tour) { this.tour = null; this.tYaw = this.yaw; this.tPitch = this.pitch; this.onTourEnd?.(); } }

  _blocked(x, z, y) {
    const b0 = y + 0.25, b1 = y + 1.75;
    for (const c of this.colliders) {
      if (c.y1 < b0 || c.y0 > b1) continue;
      if (x + RADIUS > c.x0 && x - RADIUS < c.x1 && z + RADIUS > c.z0 && z - RADIUS < c.z1) return true;
    }
    return false;
  }

  update(dt) {
    if (!this.enabled) return;
    dt = Math.min(dt, 0.05);
    if (this.anim) {
      const a = this.anim; a.t += dt / a.dur; const k = ease(Math.min(1, a.t));
      this.cam.position.lerpVectors(a.from.pos, a.toPos, k);
      this.cam.quaternion.slerpQuaternions(a.from.q, a.toQ, k);
      if (a.t >= 1) { a.end(); this.anim = null; }
      this.cam.fov += (this.fov - this.cam.fov) * 0.2; this.cam.updateProjectionMatrix();
      return;
    }
    if (this.tour) this._tourStep(dt);
    else this._manual(dt);
    // floor following (stairs, steps): rise/fall smoothly
    const g = groundAt(this.pos.x, this.pos.z, this.pos.y);
    const dy = g - this.pos.y;
    this.pos.y += Math.sign(dy) * Math.min(Math.abs(dy), (dy > 0 ? 3.0 : 4.5) * dt + Math.abs(dy) * 0.25);
    this.cam.position.set(this.pos.x, this.pos.y + EYE, this.pos.z);
    this.cam.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    if (Math.abs(this.cam.fov - this.fov) > 0.05) { this.cam.fov += (this.fov - this.cam.fov) * 0.2; this.cam.updateProjectionMatrix(); }
  }

  _manual(dt) {
    const k = this.keys; const run = k.has('ShiftLeft') || k.has('ShiftRight');
    let f = 0, s = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) f += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) f -= 1;
    if (k.has('KeyA')) s -= 1;
    if (k.has('KeyD')) s += 1;
    f += this.virt.f; s += this.virt.s; this.tYaw -= this.virt.turn * 1.8 * dt;
    f = Math.max(-1, Math.min(1, f)); s = Math.max(-1, Math.min(1, s));
    if (k.has('ArrowLeft') || k.has('KeyQ')) this.tYaw += 1.6 * dt;
    if (k.has('ArrowRight') || k.has('KeyE')) this.tYaw -= 1.6 * dt;
    // responsive look smoothing (no lag, no jitter)
    const lk = 1 - Math.exp(-dt * 28);
    this.yaw += (this.tYaw - this.yaw) * lk; this.pitch += (this.tPitch - this.pitch) * lk;
    // velocity with natural acceleration / deceleration (no long inertia)
    const speed = run ? 3.0 : 1.5;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let tx = fx * f + rx * s, tz = fz * f + rz * s; const l = Math.hypot(tx, tz);
    if (l > 0) { const m = Math.min(1, l); tx = (tx / l) * speed * m; tz = (tz / l) * speed * m; }
    const a = 1 - Math.exp(-dt * (l > 0 ? 9 : 14));
    this.vel.x += (tx - this.vel.x) * a; this.vel.y += (tz - this.vel.y) * a;
    if (Math.hypot(this.vel.x, this.vel.y) < 0.01) { this.vel.set(0, 0); return; }
    this._moveTo(this.pos.x + this.vel.x * dt, this.pos.z + this.vel.y * dt);
  }

  _moveTo(nx, nz) {
    const y = this.pos.y;
    const okStep = (x, z) => groundAt(x, z, y) >= y - 1.0; // never walk off a level edge
    if (!this._blocked(nx, this.pos.z, y) && okStep(nx, this.pos.z)) this.pos.x = nx; else this.vel.x = 0;
    if (!this._blocked(this.pos.x, nz, y) && okStep(this.pos.x, nz)) this.pos.z = nz; else this.vel.y = 0;
  }

  _tourStep(dt) {
    const T = this.tour; const pts = T.pts;
    if (T.i >= pts.length - 1 && T.wait <= 0) { this.stopTour(); return; }
    const cur = pts[Math.min(T.i, pts.length - 1)];
    if (T.wait > 0) { T.wait -= dt; this._aim(cur, dt); return; }
    const nxt = pts[T.i + 1];
    const dx = nxt.x - this.pos.x, dz = nxt.z - this.pos.z; const d = Math.hypot(dx, dz);
    const climbing = Math.abs(groundAt(this.pos.x, this.pos.z, this.pos.y) - this.pos.y) > 0.02;
    const step = T.speed * (climbing ? 0.7 : 1) * dt;
    if (d <= step) { this.pos.x = nxt.x; this.pos.z = nxt.z; T.i++; T.wait = nxt.pause; }
    else { this.pos.x += (dx / d) * step; this.pos.z += (dz / d) * step; }
    this._aim(nxt, dt);
  }

  _aim(pt, dt) {
    const eyeY = this.pos.y + EYE;
    const dx = pt.look[0] - this.pos.x, dz = pt.look[2] - this.pos.z;
    const tYaw = Math.atan2(-dx, -dz), tPitch = Math.atan2(pt.look[1], Math.max(0.5, Math.hypot(dx, dz)));
    let dyaw = tYaw - this.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    const k = 1 - Math.exp(-dt * 2.2);
    this.yaw += dyaw * k; this.pitch += (tPitch - this.pitch) * k;
    void eyeY;
  }

  /** the current level the walker is on (0, 1, 2 = terrace, -1 = outside) */
  level() {
    const y = this.pos.y;
    const inB = this.pos.x > BUILDING.x0 && this.pos.x < BUILDING.x1 && this.pos.z > BUILDING.z0 && this.pos.z < BUILDING.z1;
    if (!inB && y < 0.5) return -1;
    if (y > ROOF_Y - 0.5) return 2;
    if (y > LEVEL_Y[1] - 0.6) return 1;
    return 0;
  }
}
