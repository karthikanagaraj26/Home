import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { Materials } from './materials.js';
import { generateTextures } from './texFactory.js';
import { Batcher } from './batcher.js';
import { buildWalls, buildSlabs, buildStairs, buildRails } from './architecture.js';
import { buildInteriors } from './interiors.js';
import { buildExterior } from './exterior.js';
import { Lighting } from './lighting.js';
import { WalkController, VIEWPOINTS, EYE, TOUR } from './navigation.js';
import { roomAt, LEVEL_Y, ROOF_Y, H } from './plan.js';

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const DPR = Math.min(window.devicePixelRatio || 1, 2);

/**
 * Graphics presets.
 *  ao: 'always' = AO every frame · 'still' = AO on the refined frame once the camera settles · false = none
 *  lights = point-light pool size · dynRes = adaptive resolution while moving
 */
export const QUALITY = {
  high: { label: 'High', pr: Math.min(DPR, 1.5), ao: 'always', aoSamples: 16, shadow: 4096, shadowRadius: 4, lights: 8, aniso: 8, dynRes: false },
  balanced: { label: 'Balanced', pr: Math.min(DPR, 1.25), ao: 'still', aoSamples: 16, shadow: 2048, shadowRadius: 3, lights: 5, aniso: 4, dynRes: true },
  performance: { label: 'Performance', pr: 1, ao: false, aoSamples: 8, shadow: 1024, shadowRadius: 2, lights: 3, aniso: 2, dynRes: true },
};

const ORBIT_VIEWS = {
  exterior: { target: [3.05, 3.0, 8.0], pos: [17.5, 9.5, 30.5] },
  ground: { target: [3.05, 0.6, 6.6], pos: [11.5, 13.0, 17.0] },
  first: { target: [3.05, 3.6, 6.6], pos: [11.5, 16.0, 17.0] },
};

const IS_PHONE = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 600px), (pointer: coarse) and (max-width: 900px)').matches;
/** orbit views pull back on portrait screens so the whole house fits */
function orbitPose(mode, aspect) {
  const v = ORBIT_VIEWS[mode];
  const k = aspect < 1 ? Math.min(2.1, 0.92 / aspect) : 1;
  const t = new THREE.Vector3(...v.target), p = new THREE.Vector3(...v.pos);
  return { target: t, pos: p.sub(t).multiplyScalar(k).add(t) };
}
function savedQuality() { const def = IS_PHONE ? 'performance' : 'balanced'; try { return localStorage.getItem('house-quality') || def; } catch { return def; } }

export class HouseEngine {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.cb = callbacks;
    this.mode = 'exterior';
    this.time = 0;
    const q = savedQuality();
    this.quality = QUALITY[q] ? q : 'balanced';
    this.disposed = false;
    this.resScale = 1;
  }

  // ======================================================================= LOADING (staged)
  async init() {
    const { container } = this;
    this.t0 = performance.now();
    this.steps = []; let tPrev = this.t0;
    const mark = (msg) => { const n = performance.now(); this.steps.push([msg, Math.round(n - tPrev)]); tPrev = n; };
    const progress = (p, msg) => this.cb.onProgress?.(p, msg);
    const Q = QUALITY[this.quality];
    progress(0.02, 'Starting renderer');

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: false }));
    r.setPixelRatio(Q.pr);
    r.setSize(container.clientWidth, container.clientHeight);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(r.domElement);
    r.domElement.style.display = 'block';
    r.domElement.tabIndex = 0;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.05, 900);
    mark('renderer');

    // ---- stage 0: procedural textures in parallel Web Workers (cached in IndexedDB)
    this.mats = new Materials(r);
    let cachedFlag = false;
    const { textures, cached } = await generateTextures({ aniso: Q.aniso, onProgress: (p) => progress(0.05 + 0.5 * p, 'Generating materials') });
    cachedFlag = cached;
    if (this.disposed) return;
    this.texCached = cachedFlag;
    this.mats.setTextureSets(textures);
    mark(cached ? 'textures (cache)' : 'textures (workers)');

    // ---- stage 1: architecture only — the house is explorable right after this
    progress(0.62, 'Building architecture'); await frame(); if (this.disposed) return;
    const names = ['site', 'L0', 'L1', 'roof', 'ceil0', 'ceil1'];
    this.groups = {};
    for (const n of names) { this.groups[n] = new THREE.Group(); this.groups[n].name = n; this.scene.add(this.groups[n]); }
    const batchers = () => Object.fromEntries(names.map((n) => [n, new Batcher(this.mats)]));
    const flush = (B) => { for (const n of names) B[n].build(this.groups[n]); };
    this.colliders = [];
    let B = batchers();
    buildWalls(0, B.L0, this.colliders);
    buildWalls(1, B.L1, this.colliders);
    buildWalls(2, B.roof, this.colliders);
    buildSlabs(null, B, this.colliders);
    buildStairs(B, this.colliders);
    buildRails(B, this.colliders);
    flush(B);
    mark('architecture');

    this.lighting = new Lighting(r, this.scene, this.mats, Q.lights);
    this.lighting.sun.shadow.autoUpdate = false; // static scene => shadows rendered on demand only
    this.lighting.setTime(this.time);
    this._applyShadowQuality(Q);
    this._buildComposer();

    this.orbit = new OrbitControls(this.camera, r.domElement);
    this.orbit.enableDamping = true; this.orbit.dampingFactor = 0.09;
    this.orbit.rotateSpeed = 0.8; this.orbit.zoomSpeed = 0.9;
    this.orbit.minDistance = 3; this.orbit.maxDistance = 75;
    this.orbit.maxPolarAngle = THREE.MathUtils.degToRad(86);
    this.orbit.screenSpacePanning = true;
    this.walk = new WalkController(this.camera, r.domElement, this.colliders);
    this.walk.onTourEnd = () => this.cb.onTour?.(false);
    this.orbitKeys = new Set();
    this._ok = (e) => { if (this.mode === 'walk') return; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { e.type === 'keydown' ? this.orbitKeys.add(e.code) : this.orbitKeys.delete(e.code); } };
    window.addEventListener('keydown', this._ok); window.addEventListener('keyup', this._ok);
    const v = orbitPose('exterior', this.camera.aspect);
    this.camera.position.copy(v.pos); this.orbit.target.copy(v.target); this.orbit.update();
    this.orbit.maxDistance = this.camera.aspect < 1 ? 110 : 75;
    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(container);

    progress(0.75, 'Compiling shaders'); await frame(); if (this.disposed) return;
    await r.compileAsync(this.scene, this.camera);
    if (this.disposed) return;
    mark('compile (arch)');

    // start rendering — the user can explore the house now
    this.renderer.info.autoReset = false;
    this.perf = { frames: 0, acc: 0, fps: 0, cpu: 0, cpuAcc: 0, frameMs: 0, maxFrame: 0, maxAcc: 0, rendered: 0, renderedAcc: 0, renderedDt: [] };
    this.clock = new THREE.Clock();
    this._lastRoom = null; this._acc = 0; this._dirty = 3; this._lastMove = 0; this._still = false; this._pose = '';
    r.setAnimationLoop(() => this.tick());
    this.firstViewMs = Math.round(performance.now() - this.t0);
    progress(1, 'Ready');
    this.cb.onReady?.();
    window.__house = this;

    // ---- stage 2: furniture, fittings and landscaping (progressive, one chunk per frame)
    await frame(); if (this.disposed) return;
    this.cb.onDetail?.('Furnishing interiors…');
    B = batchers();
    const lightsIn = buildInteriors(B, this.colliders);
    const before = Object.fromEntries(names.map((n) => [n, this.groups[n].children.length]));
    flush(B); mark('interiors');
    // furniture LOD: these batches are culled when the camera is outside and far from the house
    const KEEP = new Set(['curtain', 'sheer', 'lightWarm', 'ledStrip', 'lampShade', 'downlight', 'glass']);
    this.detailMeshes = [];
    for (const n of names) this.groups[n].children.slice(before[n]).forEach((m) => { if (!KEEP.has(m.name)) this.detailMeshes.push(m); });
    this._detailOn = true;
    await frame(); if (this.disposed) return;
    this.cb.onDetail?.('Landscaping…');
    B = batchers();
    const lightsOut = buildExterior(B, this.colliders);
    flush(B); mark('landscape');
    this.glassMeshes = [];
    this.scene.traverse((o) => { if (o.isMesh && o.userData.glass) this.glassMeshes.push(o); });
    const lvl = (y) => (y < LEVEL_Y[1] - 0.2 ? 0 : y < ROOF_Y - 0.2 ? 1 : 2);
    this.lighting.setSources([...lightsIn.map((s) => ({ ...s, level: s.kind === 'chandelier' ? 0 : lvl(s.y) })), ...lightsOut.map((s) => ({ ...s, level: 'site' }))]);
    await this._warm();
    if (this.disposed) return;
    mark('compile (detail)');
    this.lighting.sun.shadow.needsUpdate = true;
    this.invalidate();
    this.loadMs = Math.round(performance.now() - this.t0);
    this.cb.onDetail?.(null);
  }

  // ======================================================================= RENDER PIPELINE
  _buildComposer() {
    const r = this.renderer;
    this.composer?.dispose?.(); this.gtao?.dispose?.();
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, rt);
    this._composerKey = '';
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const Q = QUALITY[this.quality];
    this.gtao = new GTAOPass(this.scene, this.camera, size.x, size.y);
    this.gtao.output = GTAOPass.OUTPUT.Default;
    this.gtao.blendIntensity = 0.85;
    this.gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: Q.aoSamples, distanceFallOff: 1.0 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: Q.aoSamples });
    const gRender = this.gtao.render.bind(this.gtao);
    this.gtao.render = (...a) => { const g = this.glassMeshes || []; for (const m of g) m.visible = false; gRender(...a); for (const m of g) m.visible = true; };
    this.composer.addPass(this.gtao);
    this.composer.addPass(new OutputPass());
  }

  _applyShadowQuality(Q) {
    const s = this.lighting.sun.shadow;
    if (s.mapSize.x !== Q.shadow) { s.mapSize.set(Q.shadow, Q.shadow); s.map?.dispose(); s.map = null; }
    s.radius = Q.shadowRadius;
    s.needsUpdate = true;
  }

  /** compile every program the scene can need (all floors, culled furniture) off the critical path, so later view / LOD changes never stall */
  async _warm() {
    const hidden = []; this._warming = true;
    this.scene.traverse((o) => { if (!o.visible && (o.isGroup || o.isMesh)) { hidden.push(o); o.visible = true; } });
    try { await this.renderer.compileAsync(this.scene, this.camera); }
    finally { for (const o of hidden) o.visible = false; this._warming = false; }
  }

  invalidate(frames = 2) { this._dirty = Math.max(this._dirty || 0, frames); this._still = false; }

  resize() {
    if (!this.renderer) return;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(QUALITY[this.quality].pr * this.resScale);
    this.renderer.setSize(w, h);
    this._composerKey = ''; // post chain is resized lazily, only when it is next used
    this.invalidate();
  }

  /** cheap resolution change for adaptive resolution: canvas only, no render-target reallocation */
  _setResScale(s) {
    this.resScale = s;
    this.renderer.setPixelRatio(QUALITY[this.quality].pr * s);
  }

  _syncComposer() {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const key = s.x + 'x' + s.y;
    if (key === this._composerKey) return;
    this._composerKey = key;
    this.composer.setPixelRatio(1);
    this.composer.setSize(s.x, s.y);
    this.gtao.setSize(s.x, s.y);
  }

  setQuality(q) {
    if (!QUALITY[q]) return;
    const t = performance.now();
    this.quality = q; this.resScale = 1;
    try { localStorage.setItem('house-quality', q); } catch { /* optional */ }
    const Q = QUALITY[q];
    this.mats.setAnisotropy(Q.aniso);
    if (this.lighting.pool.length !== Q.lights) this.lighting.setPoolSize(Q.lights);
    this._applyShadowQuality(Q);
    this._buildComposer();
    this.resize();
    this._qualityMs = Math.round(performance.now() - t);
    this._warm().then(() => this.invalidate());
  }

  setTime(t) { this.time = t; this.lighting.setTime(t); this.invalidate(); }

  _visibility(mode) {
    const g = this.groups;
    const show = { site: true, L0: true, L1: true, roof: true, ceil0: true, ceil1: true };
    if (mode === 'ground') Object.assign(show, { L1: false, roof: false, ceil0: false, ceil1: false });
    if (mode === 'first') Object.assign(show, { roof: false, ceil1: false });
    let changed = false;
    for (const k in show) if (g[k].visible !== show[k]) { g[k].visible = show[k]; changed = true; }
    this.activeLevels = mode === 'ground' ? new Set([0, 'site']) : mode === 'first' ? new Set([0, 1, 'site']) : null;
    if (changed) this.lighting.sun.shadow.needsUpdate = true;
    this.invalidate();
  }

  setView(mode) {
    if (!this.renderer) return;
    this._switchT = performance.now();
    const prev = this.mode;
    this.mode = mode;
    this._visibility(mode);
    if (mode === 'walk') {
      this.orbit.enabled = false; this.walk.enabled = true;
      if (prev !== 'walk') this.walk.flyTo(VIEWPOINTS[0], 1.4);
      this.cb.onMode?.(mode);
      return;
    }
    this.walk.enabled = false; this.walk.stopTour(); this.orbit.enabled = true;
    const v = orbitPose(mode, this.camera.aspect);
    this._orbitAnim = { t: 0, dur: 0.9, p0: this.camera.position.clone(), t0: this.orbit.target.clone(), p1: v.pos, t1: v.target };
    this.cb.onMode?.(mode);
  }

  goTo(id) {
    const vp = VIEWPOINTS.find((v) => v.id === id); if (!vp) return;
    if (this.mode !== 'walk') { this.mode = 'walk'; this._visibility('walk'); this.orbit.enabled = false; this.walk.enabled = true; this.cb.onMode?.('walk'); }
    this.walk.flyTo(vp, 1.2);
  }

  startTour() { if (this.mode !== 'walk') this.setView('walk'); this.walk.startTour(); this.cb.onTour?.(true); }
  stopTour() { this.walk.stopTour(); }
  /** virtual joystick: f/s in [-1,1] */
  setVirtualMove(f, s, turn = 0) { if (this.walk) { this.walk.virt.f = f; this.walk.virt.s = s; this.walk.virt.turn = turn; if (f || s) this.walk.stopTour(); } }

  state() {
    const c = this.camera; const d = new THREE.Vector3(); c.getWorldDirection(d);
    return { x: c.position.x, z: c.position.z, y: c.position.y, yaw: Math.atan2(d.x, d.z), level: this.mode === 'walk' ? this.walk.level() : this.mode === 'first' ? 1 : 0, mode: this.mode };
  }

  // ======================================================================= FRAME LOOP (on-demand)
  tick() {
    const tStart = performance.now();
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.1);

    if (this._orbitAnim) {
      const a = this._orbitAnim; a.t += dt / a.dur; const k = ease(Math.min(1, a.t));
      this.camera.position.lerpVectors(a.p0, a.p1, k); this.orbit.target.lerpVectors(a.t0, a.t1, k);
      if (Math.abs(this.camera.fov - 50) > 0.01) { this.camera.fov += (50 - this.camera.fov) * 0.25; this.camera.updateProjectionMatrix(); }
      if (a.t >= 1) this._orbitAnim = null;
    }
    if (this._bench) this._benchStep(dt);
    if (this.mode === 'walk') this.walk.update(dt);
    else {
      if (this.orbitKeys.size) {
        const fwd = new THREE.Vector3(); this.camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
        const right = new THREE.Vector3(-fwd.z, 0, fwd.x); const m = new THREE.Vector3();
        const K = this.orbitKeys;
        if (K.has('KeyW') || K.has('ArrowUp')) m.add(fwd); if (K.has('KeyS') || K.has('ArrowDown')) m.sub(fwd);
        if (K.has('KeyD') || K.has('ArrowRight')) m.add(right); if (K.has('KeyA') || K.has('ArrowLeft')) m.sub(right);
        m.multiplyScalar(6 * dt); this.camera.position.add(m); this.orbit.target.add(m);
      }
      this.orbit.update();
    }

    // lights follow the camera (a redraw is flagged only when the assignment actually changes)
    let lv = this.activeLevels;
    if (this.mode === 'walk') { const l = this.walk.level(); lv = l < 0 ? new Set(['site', 0, 1]) : new Set([l, 'site', ...(l <= 1 ? [0, 1] : [])]); }
    if (this.lighting.update(this.camera, lv)) this.invalidate(1);

    this._roomLabel(dt);
    this._detailLOD();

    // on-demand rendering: draw only when the view changed; refine once when the camera settles
    const c = this.camera;
    c.updateMatrixWorld();
    const e = c.matrixWorld.elements;
    const pose = `${e[12].toFixed(4)},${e[13].toFixed(4)},${e[14].toFixed(4)},${e[8].toFixed(4)},${e[9].toFixed(4)},${e[10].toFixed(4)},${c.fov.toFixed(2)}`;
    const moved = pose !== this._pose;
    this._pose = pose;
    const now = performance.now();
    const Q = QUALITY[this.quality];
    let rendered = false;
    if (this._warming) { this._dirty = Math.max(this._dirty, 1); }
    else if (moved || this._dirty > 0) {
      this._dirty = Math.max(0, this._dirty - 1);
      this._lastMove = now; this._still = false;
      this._render(Q.ao === 'always');
      rendered = true;
    } else if (!this._still && now - this._lastMove > 140) {
      this._still = true;
      if (Q.ao === 'still' || this.resScale < 1) { this._restoreRes(); this._render(!!Q.ao); rendered = true; }
    }
    this._perf(tStart, rawDt, rendered, moved);
  }

  /** hide interior furniture when it can only be seen as a few pixels through the windows */
  _detailLOD() {
    if (!this.detailMeshes) return;
    const p = this.camera.position;
    const inside = p.x > -0.5 && p.x < 6.6 && p.z > -0.5 && p.z < 13.8;
    const dx = Math.max(0, -p.x, p.x - 6.1), dz = Math.max(0, -p.z, p.z - 13.2);
    const far = Math.hypot(dx, dz) + Math.max(0, p.y - 9) * 0.5;
    const on = inside || this.mode === 'ground' || this.mode === 'first' || far < (this._detailOn ? 16 : 13); // hysteresis
    if (on === this._detailOn) return;
    this._detailOn = on;
    for (const m of this.detailMeshes) m.visible = on;
    this.invalidate(1);
  }

  _render(withAO) {
    this.renderer.info.reset();
    if (withAO) { this._syncComposer(); this.composer.render(); }
    else this.renderer.render(this.scene, this.camera); // direct path: canvas MSAA + tone mapping, no extra passes
  }

  _restoreRes() {
    if (this.resScale === 1) return;
    this._setResScale(1); this._dirty = 0;
  }

  _roomLabel(dt) {
    this._acc += dt;
    if (this._acc < 0.2) return;
    this._acc = 0;
    let name = null;
    if (this.mode === 'walk') {
      const l = this.walk.level(); const p = this.walk.pos;
      const room = l >= 0 ? roomAt(l, p.x, p.z) : null;
      name = room ? `${room.name} · ${room.dims}` : l === -1 ? 'Front yard / Garden' : 'Staircase';
    }
    if (name !== this._lastRoom) { this._lastRoom = name; this.cb.onRoom?.(name); }
  }

  _perf(tStart, rawDt, rendered, moved) {
    const P = this.perf; const cpu = performance.now() - tStart;
    P.frames++; P.acc += rawDt;
    if (rendered) {
      P.renderedAcc++; P.cpuAcc += cpu; P.maxAcc = Math.max(P.maxAcc, rawDt * 1000);
      if (moved) P.renderedDt.push(rawDt * 1000);
      const i = this.renderer.info; P.calls = i.render.calls; P.tris = i.render.triangles;
    }
    if (this._switchT && rendered) { this.switchMs = Math.round(performance.now() - this._switchT); this._switchT = 0; }
    if (this._bench && rendered && moved) this._bench.samples.push(rawDt * 1000);
    if (P.acc >= 1) {
      const n = P.renderedDt.length;
      P.fps = n ? 1000 / (P.renderedDt.reduce((a, b) => a + b, 0) / n) : 0;
      P.frameMs = n ? 1000 / P.fps : 0;
      P.cpu = P.renderedAcc ? P.cpuAcc / P.renderedAcc : 0; P.maxFrame = P.maxAcc; P.rendered = P.renderedAcc / P.acc;
      // adaptive resolution while moving (balanced / performance); restored on the settled frame
      const Q = QUALITY[this.quality];
      if (Q.dynRes && n > 15) {
        if (P.fps < 42 && this.resScale > 0.65) this._setResScale(Math.max(0.65, this.resScale - 0.1));
        else if (P.fps > 57 && this.resScale < 1) this._setResScale(Math.min(1, this.resScale + 0.1));
      }
      P.frames = 0; P.acc = 0; P.cpuAcc = 0; P.maxAcc = 0; P.renderedAcc = 0; P.renderedDt = [];
    }
  }

  // ======================================================================= BENCHMARK
  /** ~5 s exterior orbit + ~7 s interior walk; reports average FPS, 95th-percentile and worst frame time. */
  benchmark() {
    if (this._bench || !this.renderer) return;
    this.setView('exterior');
    this._bench = { phase: 'orbit', t: 0, samples: [], results: {} };
    this.cb.onBench?.('running');
  }
  _benchStep(dt) {
    const b = this._bench; b.t += dt;
    const summarise = () => {
      const s = b.samples.slice(3).sort((x, y) => x - y);
      if (!s.length) return null;
      const avg = s.reduce((a, c) => a + c, 0) / s.length;
      return { fps: +(1000 / avg).toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), worst: +s[s.length - 1].toFixed(1), n: s.length };
    };
    if (b.phase === 'orbit') {
      if (b.t < 1.0) { b.samples = []; return; }
      const off = this.camera.position.clone().sub(this.orbit.target);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.9); this.camera.position.copy(this.orbit.target).add(off);
      if (b.t > 6) { b.results.orbit = summarise(); b.phase = 'walk'; b.t = 0; b.samples = []; this.goTo('living'); }
    } else {
      if (b.t > 1.4 && !b.walking) {
        b.walking = true; b.samples = [];
        this.walk.startTour(); const T = this.walk.tour; T.i = 6; T.wait = 0;
        this.walk.pos.set(TOUR[6][0], 0, TOUR[6][1]);
      }
      if (b.t > 8.4) {
        b.results.walk = summarise(); this.walk.stopTour();
        this._bench = null; this.lastBench = { quality: this.quality, ...b.results }; this.cb.onBench?.(this.lastBench);
      }
    }
  }

  stats() {
    if (!this.perf) return null;
    const i = this.renderer.info, P = this.perf;
    let texMB = 0; for (const t of new Set(this.mats.textures)) { const im = t.image; if (im?.width) texMB += im.width * im.height * 4 * 1.33; }
    const sm = this.lighting.sun.shadow.mapSize; texMB += sm.x * sm.y * 4;
    return {
      fps: P.fps, frameMs: P.frameMs, cpu: P.cpu, maxFrame: P.maxFrame, rendered: P.rendered, calls: P.calls, tris: P.tris,
      geoms: i.memory.geometries, tex: i.memory.textures, texMB: texMB / 1048576, firstViewMs: this.firstViewMs, loadMs: this.loadMs,
      switchMs: this.switchMs, quality: this.quality, resScale: this.resScale, steps: this.steps, cached: this.texCached, bench: this.lastBench,
    };
  }

  dispose() {
    this.disposed = true;
    if (!this.renderer) return;
    this.renderer.setAnimationLoop(null);
    this._ro?.disconnect();
    window.removeEventListener('keydown', this._ok); window.removeEventListener('keyup', this._ok);
    this.walk?.dispose(); this.orbit?.dispose();
    this.scene?.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    this.mats?.dispose(); this.lighting?.dispose();
    this.composer?.dispose?.(); this.gtao?.dispose?.();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    if (window.__house === this) delete window.__house;
  }
}

export { VIEWPOINTS, EYE, H };
