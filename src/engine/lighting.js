import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/**
 * Sun + sky + environment lighting and a small, fixed-size pool of point lights that is re-assigned
 * to the emitters nearest the camera. Shadows are static (rendered once, refreshed only when the sun,
 * visible floors or quality change) because the architecture never moves.
 */
export class Lighting {
  constructor(renderer, scene, materials, poolSize = 5) {
    this.renderer = renderer; this.scene = scene; this.mats = materials;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.night = 0;

    this.sky = new Sky();
    this.sky.scale.setScalar(4000);
    this.sky.frustumCulled = false;
    scene.add(this.sky);
    this.skyScene = new THREE.Scene();
    this.skyEnv = new Sky(); this.skyEnv.scale.setScalar(1000); this.skyScene.add(this.skyEnv);
    this.envRT = null;

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = -17; sc.right = 17; sc.top = 17; sc.bottom = -17; sc.near = 1; sc.far = 90;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3;
    this.sunTarget = new THREE.Object3D(); this.sunTarget.position.set(3, 0, 9);
    scene.add(this.sunTarget); this.sun.target = this.sunTarget;
    scene.add(this.sun);

    this.hemi = new THREE.HemisphereLight(0xdfe8f5, 0x8a7b66, 0.3);
    scene.add(this.hemi);

    this.pool = [];
    this.setPoolSize(poolSize);
    this.sources = [];
    this._sig = '';
  }

  setPoolSize(n) {
    for (const l of this.pool) { this.scene.remove(l); l.dispose(); }
    this.pool = [];
    for (let i = 0; i < n; i++) {
      const l = new THREE.PointLight(0xffe2b8, 0, 6, 2);
      l.castShadow = false;
      this.scene.add(l); this.pool.push(l);
    }
    this._sig = '';
  }

  setSources(list) { this.sources = list; this._sig = ''; }

  _sunDir(elev, azim) {
    const phi = THREE.MathUtils.degToRad(90 - elev), theta = THREE.MathUtils.degToRad(azim);
    return new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
  }

  /** t: 0 = day, 1 = evening */
  setTime(t) {
    this.night = t;
    const day = { elev: 48, azim: -35, turb: 2.4, ray: 1.0, mie: 0.004, g: 0.8 };
    const eve = { elev: 1.5, azim: -70, turb: 9, ray: 2.8, mie: 0.01, g: 0.95 };
    const L = (a, b) => a + (b - a) * t;
    const dir = this._sunDir(L(day.elev, eve.elev), L(day.azim, eve.azim));
    for (const s of [this.sky, this.skyEnv]) {
      const u = s.material.uniforms;
      u.turbidity.value = L(day.turb, eve.turb); u.rayleigh.value = L(day.ray, eve.ray);
      u.mieCoefficient.value = L(day.mie, eve.mie); u.mieDirectionalG.value = L(day.g, eve.g);
      u.sunPosition.value.copy(dir);
    }
    this.sun.position.copy(this.sunTarget.position).addScaledVector(dir, 50);
    this.sun.color.setHSL(L(0.1, 0.05), L(0.3, 0.85), L(0.95, 0.62));
    this.sun.intensity = L(2.6, 0.5);
    this.hemi.intensity = L(0.32, 0.05);
    this.hemi.color.set(t > 0.5 ? 0x5a6a9a : 0xdfe8f5);

    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromScene(this.skyScene, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = L(0.42, 0.1);
    this.renderer.toneMappingExposure = L(0.42, 0.9);
    this.scene.fog = new THREE.Fog(t > 0.5 ? 0x2c2d40 : 0xb9c9d8, 80, 360);
    this.mats.setNight(t);
    this.sun.shadow.needsUpdate = true;
    this._sig = '';
  }

  /** Assign pool lights to the nearest emitters. Returns true if any light changed (=> needs a redraw). */
  update(cam, activeLevels) {
    const p = cam.position, night = this.night;
    const cands = [];
    for (const s of this.sources) {
      if (s.level !== undefined && activeLevels && !activeLevels.has(s.level)) continue;
      if (night < 0.5 && s.kind !== 'room') continue;
      cands.push([(s.x - p.x) ** 2 + (s.y - p.y) ** 2 * 2.5 + (s.z - p.z) ** 2, s]);
    }
    cands.sort((a, b) => a[0] - b[0]);
    const sel = cands.slice(0, this.pool.length).map((c) => c[1]);
    const sig = night + '|' + sel.map((s) => s.x.toFixed(2) + s.z.toFixed(2) + s.y.toFixed(1)).join(',');
    if (sig === this._sig) return false;
    this._sig = sig;
    for (let i = 0; i < this.pool.length; i++) {
      const l = this.pool[i]; const s = sel[i];
      if (!s) { l.intensity = 0; continue; }
      l.position.set(s.x, s.y, s.z);
      if (night < 0.5) {
        l.color.set(0xfff1e0); l.distance = Math.max(3.5, Math.sqrt(s.area || 9) * 1.5); l.decay = 1.6;
        l.intensity = Math.min(2.2, 0.6 + (s.area || 8) * 0.08);
      } else {
        const k = s.kind;
        l.color.set(k === 'garden' || k === 'facade' ? 0xffc98a : 0xffd7a3);
        l.decay = 2;
        l.intensity = ({ room: 7, lamp: 3.5, pendant: 4, chandelier: 12, sconce: 4, vanity: 3, garden: 2.5, facade: 5 }[k] ?? 4) * (1 + (s.area ? Math.min(1, s.area / 15) : 0));
        l.distance = ({ chandelier: 9, room: Math.max(4, Math.sqrt(s.area || 9) * 1.6), facade: 7 }[k]) ?? 4.5;
      }
    }
    return true;
  }

  dispose() {
    this.envRT?.dispose(); this.pmrem.dispose();
    this.sky.material.dispose(); this.sky.geometry.dispose();
    this.skyEnv.material.dispose(); this.skyEnv.geometry.dispose();
    this.sun.shadow.map?.dispose();
    for (const l of this.pool) l.dispose();
  }
}
