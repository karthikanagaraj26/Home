import * as THREE from 'three';
import { CANVASES, toTexture } from './textures.js';

/**
 * PBR material library. `uv` = metres covered by one texture repeat (world-space box mapping
 * is applied by the Batcher). keepUV = use the geometry's own UVs (art, rug, screens...).
 */
const D = {
  // ---- walls & ceilings
  paint: { tex: 'plaster', color: '#efe8dd', uv: 1.5, bump: 0.6 },
  paintWarm: { tex: 'plaster', color: '#e3d5c3', uv: 1.5, bump: 0.6 },
  paintSage: { tex: 'plaster', color: '#a9b2a0', uv: 1.5, bump: 0.6 },
  paintBlue: { tex: 'plaster', color: '#8e9fa6', uv: 1.5, bump: 0.6 },
  paintTerracotta: { tex: 'plaster', color: '#b98067', uv: 1.5, bump: 0.6 },
  // room palette (soft, low-chroma shades that sit with walnut, white marble and brass)
  paintGreige: { tex: 'plaster', color: '#cdbfac', uv: 1.5, bump: 0.6 }, // living + upper hall
  paintClay: { tex: 'plaster', color: '#d29f80', uv: 1.5, bump: 0.6 }, // dining
  paintSageLight: { tex: 'plaster', color: '#adbf9c', uv: 1.5, bump: 0.6 }, // kitchen
  paintDustyBlue: { tex: 'plaster', color: '#9fb4bf', uv: 1.5, bump: 0.6 }, // guest bedroom
  paintTeal: { tex: 'plaster', color: '#90b2ad', uv: 1.5, bump: 0.6 }, // bedroom
  paintMocha: { tex: 'plaster', color: '#bb9c82', uv: 1.5, bump: 0.6 }, // master bedroom
  ceiling: { tex: 'plaster', color: '#f6f4ef', uv: 2, bump: 0.3 },
  extPaint: { tex: 'extPaint', color: '#f1ebe1', uv: 1.6, bump: 1.4 },
  extGrey: { tex: 'extPaint', color: '#6c6f72', uv: 1.6, bump: 1.4 },
  extBeige: { tex: 'extPaint', color: '#cdb79a', uv: 1.6, bump: 1.4 },
  concrete: { tex: 'concrete', color: '#d9d6d0', uv: 2, bump: 1 },
  stoneCladding: { tex: 'stoneCladding', color: '#ffffff', uv: 1.2, bump: 3, rough: 0.95 },
  plinthStone: { tex: 'plinthStone', color: '#ffffff', uv: 1, bump: 1 },
  // ---- floors
  vitrified: { tex: 'vitrified', uv: 1.2, bump: 0.6, env: 1.0 },
  kitchenFloor: { tex: 'kitchenFloor', uv: 1.2, bump: 0.6 },
  woodFloor: { tex: 'woodFloor', uv: 1.2, bump: 0.8 },
  deckFloor: { tex: 'deckFloor', uv: 1.2, bump: 1 },
  stoneFloor: { tex: 'stoneFloor', uv: 1.2, bump: 1 },
  terraceFloor: { tex: 'terraceFloor', uv: 1.2, bump: 0.8 },
  bathFloor: { tex: 'bathFloor', uv: 1.2, bump: 1 },
  graniteFloor: { tex: 'granite', uv: 1.0, bump: 0.3 },
  // ---- tiles / stone
  bathWall: { tex: 'bathWall', uv: 1.2, bump: 0.5, env: 1.2 },
  bathAccent: { tex: 'bathAccent', uv: 1.2, bump: 0.4, env: 1.2 },
  backsplash: { tex: 'backsplash', uv: 0.6, bump: 0.8, env: 1.2 },
  marble: { tex: 'marble', uv: 1.6, bump: 0.2, env: 1.1 },
  granite: { tex: 'granite', uv: 0.8, bump: 0.2, env: 1.1 },
  graniteLight: { tex: 'graniteLight', uv: 0.8, bump: 0.2 },
  // ---- landscape
  grass: { tex: 'grass', color: '#b9c29a', uv: 2.5, bump: 2, rough: 1 },
  paver: { tex: 'paver', uv: 1.2, bump: 1.5 },
  asphalt: { tex: 'asphalt', uv: 4, bump: 1 },
  soil: { tex: 'soil', uv: 1, bump: 1.5 },
  pebbles: { tex: 'pebbles', uv: 0.8, bump: 2.5 },
  // ---- woods & laminates
  wood: { tex: 'wood', uv: 1.0, bump: 0.5 },
  woodDark: { tex: 'wood', color: '#7d6b5d', uv: 1.0, bump: 0.5 },
  woodLight: { tex: 'woodLight', uv: 1.0, bump: 0.4 },
  teakDoor: { tex: 'wood', color: '#b98d68', uv: 0.9, bump: 0.6 },
  louver: { canvas: 'louver', uv: 1.0, rough: 0.6 },
  laminate: { tex: 'woodLight', color: '#efe7da', uv: 1.2, rough: 0.5 },
  laminateGrey: { color: '#c9c3ba', rough: 0.55 },
  doorWhite: { color: '#ece8e1', rough: 0.45 },
  kitchenLower: { tex: 'wood', color: '#a07c5c', uv: 1.0, bump: 0.4 }, // walnut laminate
  kitchenUpper: { color: '#efe9df', rough: 0.45 }, // warm off-white matte
  skirting: { tex: 'wood', color: '#5a4a3e', uv: 1, rough: 0.5 },
  // ---- fabrics
  fabricSofa: { tex: 'fabric', color: '#8f8576', uv: 0.25, bump: 1.2, rough: 1 },
  fabricSofa2: { tex: 'fabric', color: '#5d6b6e', uv: 0.25, bump: 1.2, rough: 1 },
  fabricCushion: { tex: 'fabric', color: '#2f5462', uv: 0.25, bump: 1.2, rough: 1 },
  fabricCushion2: { tex: 'fabric', color: '#c08a47', uv: 0.25, bump: 1.2, rough: 1 },
  fabricCushion3: { tex: 'linen', color: '#e6ddcf', uv: 0.3, bump: 1, rough: 1 },
  fabricBed: { tex: 'linen', color: '#f2efe8', uv: 0.4, bump: 0.8, rough: 1 },
  fabricDuvet: { tex: 'linen', color: '#c3b39c', uv: 0.4, bump: 0.8, rough: 1 },
  fabricDuvet2: { tex: 'linen', color: '#8ea1a5', uv: 0.4, bump: 0.8, rough: 1 },
  fabricDuvet3: { tex: 'linen', color: '#b88d78', uv: 0.4, bump: 0.8, rough: 1 },
  fabricThrow: { tex: 'fabric', color: '#56664f', uv: 0.2, bump: 1.4, rough: 1 },
  fabricHeadboard: { tex: 'fabric', color: '#77807f', uv: 0.25, bump: 1.4, rough: 1 },
  fabricHeadboard2: { tex: 'fabric', color: '#a48f79', uv: 0.25, bump: 1.4, rough: 1 },
  fabricChair: { tex: 'fabric', color: '#6d5d4e', uv: 0.25, bump: 1.2, rough: 1 },
  curtain: { tex: 'linen', color: '#e7dccb', uv: 0.6, bump: 0.5, rough: 1, side: 'double', trans: 0.92 },
  sheer: { tex: 'linen', color: '#f5f1ea', uv: 0.6, rough: 1, side: 'double', trans: 0.55, shadow: false },
  rattan: { tex: 'rattan', uv: 0.3, bump: 2, rough: 0.8 },
  rug: { canvas: 'rug', keepUV: true, rough: 1, bump: 0 },
  towel: { tex: 'fabric', color: '#e9e2d6', uv: 0.2, bump: 1.5, rough: 1 },
  // ---- metals, glass, ceramics
  frameDark: { color: '#2a2c2f', metal: 0.6, rough: 0.42 },
  blackMetal: { color: '#18191b', metal: 0.7, rough: 0.45 },
  steel: { tex: 'brushed', color: '#d6d8da', uv: 0.5, metal: 1, rough: 0.35 },
  chrome: { color: '#e8e8e8', metal: 1, rough: 0.07 },
  brass: { color: '#b8925a', metal: 1, rough: 0.3 },
  glass: { color: '#cfe3e6', rough: 0.03, metal: 0, opacity: 0.16, env: 1.6, shadow: false },
  glassRail: { color: '#bcd9d6', rough: 0.03, opacity: 0.22, env: 1.6, shadow: false },
  glassShower: { color: '#e6f2f2', rough: 0.05, opacity: 0.12, env: 1.4, shadow: false },
  glassFrosted: { canvas: 'frosted', color: '#e9eef0', rough: 0.35, opacity: 0.8, uv: 0.5, shadow: false },
  mirror: { color: '#f2f4f5', metal: 1, rough: 0.02, env: 1.2 },
  ceramic: { color: '#f5f5f3', rough: 0.08, env: 1.2 },
  blackGlass: { color: '#0c0c0e', rough: 0.05, metal: 0.3, env: 1.4 },
  tvScreen: { canvas: 'tv', keepUV: true, rough: 0.06, env: 1.2 },
  plasticBlack: { color: '#1e1f21', rough: 0.4 },
  plasticWhite: { color: '#f0efed', rough: 0.35 },
  terracotta: { color: '#9b5a3d', rough: 0.88 },
  potWhite: { color: '#e9e6e0', rough: 0.4 },
  potBlack: { color: '#2b2b2b', rough: 0.55 },
  soilDark: { tex: 'soil', color: '#7a6a5a', uv: 0.5 },
  waterTank: { color: '#2a2b2d', rough: 0.6 },
  // ---- foliage
  leaf: { canvas: 'leaf', keepUV: true, rough: 0.6, alphaTest: 0.5, side: 'double', srgbAlpha: true },
  frond: { canvas: 'frond', keepUV: true, rough: 0.7, alphaTest: 0.5, side: 'double' },
  foliage: { canvas: 'foliage', keepUV: true, rough: 0.8, alphaTest: 0.45, side: 'double' },
  flowers: { canvas: 'flowers', keepUV: true, rough: 0.8, alphaTest: 0.45, side: 'double' },
  bark: { canvas: 'bark', uv: 1.0, rough: 0.95 },
  hedge: { tex: 'grass', color: '#7aa45a', uv: 0.6, bump: 3, rough: 1 },
  // ---- lights (emissive; intensity driven by time of day)
  lightWarm: { color: '#fff4e0', emissive: '#ffd59a', emissiveIntensity: 0.0, rough: 0.5, shadow: false },
  ledStrip: { color: '#fff1d8', emissive: '#ffc77a', emissiveIntensity: 0.0, rough: 0.5, shadow: false },
  lampShade: { tex: 'linen', color: '#efe4cf', emissive: '#ffcf8a', emissiveIntensity: 0.0, uv: 0.3, rough: 1, side: 'double' },
  downlight: { color: '#ffffff', emissive: '#fff0d8', emissiveIntensity: 0.0, rough: 0.3, shadow: false },
};

export const ART_PALETTES = [
  ['#e8dccb', '#c9b393', '#a4542f', '#2f4b52', '#d9a441', '#3a2c25'],
  ['#d7dfe0', '#9fb3b4', '#21414a', '#c4704a', '#efe3c8', '#1e2a2e'],
  ['#efe6d8', '#d8b99a', '#6e7d5a', '#b55a3c', '#2e3b2c', '#3d2a20'],
  ['#1f2c33', '#3c5560', '#d7a14b', '#e9e0cc', '#8a3b2d', '#f3eee2'],
];

export class Materials {
  constructor(renderer) {
    this.renderer = renderer;
    this.cache = new Map();
    this.sets = new Map();
    this.canv = new Map();
    this.textures = [];
    this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  def(key) {
    if (key.startsWith('art')) return { art: +key.slice(3), keepUV: true, rough: 0.85 };
    return D[key];
  }

  uvScale(key) { const d = this.def(key); return d?.keepUV ? 0 : d?.uv ?? 1; }
  keepUV(key) { return !!this.def(key)?.keepUV; }
  castsShadow(key) { const d = this.def(key); return d?.shadow !== false && !(d?.opacity < 1); }
  isGlass(key) { const d = this.def(key); return d?.opacity !== undefined && d.opacity < 0.5; }

  /** register worker-generated texture sets: { name: { map, rough, bump } } */
  setTextureSets(sets) {
    for (const [name, set] of Object.entries(sets)) {
      this.sets.set(name, set);
      this.textures.push(set.map); if (!this.textures.includes(set.rough)) this.textures.push(set.rough);
    }
  }

  _set(name) {
    const s = this.sets.get(name);
    if (!s) throw new Error('texture set not generated: ' + name);
    return s;
  }

  setAnisotropy(a) {
    this.aniso = Math.min(a, this.renderer.capabilities.getMaxAnisotropy());
    for (const t of this.textures) { if (t.anisotropy !== this.aniso) { t.anisotropy = this.aniso; t.needsUpdate = true; } }
  }

  _canvas(name, arg) {
    const id = name + (arg ?? '');
    if (!this.canv.has(id)) {
      const c = arg !== undefined ? CANVASES.art(arg * 7 + 3, ART_PALETTES[arg % ART_PALETTES.length]) : CANVASES[name]();
      const t = toTexture(c, { aniso: this.aniso, repeat: !this.def(name)?.keepUV });
      this.textures.push(t);
      this.canv.set(id, t);
    }
    return this.canv.get(id);
  }

  get(key) {
    if (this.cache.has(key)) return this.cache.get(key);
    const d = this.def(key);
    if (!d) throw new Error('Unknown material ' + key);
    const p = {
      color: new THREE.Color(d.color ?? '#ffffff'),
      roughness: d.rough ?? 1,
      metalness: d.metal ?? 0,
      envMapIntensity: d.env ?? 0.8,
    };
    if (d.tex) {
      const s = this._set(d.tex);
      p.map = s.map; p.roughnessMap = s.rough; p.bumpMap = s.bump; p.bumpScale = d.bump ?? 0.6;
      if (d.rough === undefined) p.roughness = 1;
    }
    if (d.canvas) p.map = this._canvas(d.canvas);
    if (d.art !== undefined) p.map = this._canvas('art', d.art);
    if (d.opacity !== undefined) { p.transparent = true; p.opacity = d.opacity; p.depthWrite = d.opacity > 0.5; }
    if (d.alphaTest) { p.alphaTest = d.alphaTest; p.transparent = false; }
    if (d.side === 'double') p.side = THREE.DoubleSide;
    if (d.emissive) { p.emissive = new THREE.Color(d.emissive); p.emissiveIntensity = d.emissiveIntensity ?? 0; }
    const m = new THREE.MeshStandardMaterial(p);
    if (d.trans) { m.transparent = true; m.opacity = d.trans; m.depthWrite = true; }
    m.name = key;
    this.cache.set(key, m);
    return m;
  }

  /** emissive materials follow the time of day */
  setNight(t) {
    const set = (k, v) => { if (this.cache.has(k)) this.cache.get(k).emissiveIntensity = v; };
    set('lightWarm', t * 6);
    set('ledStrip', t * 9);
    set('lampShade', t * 1.6);
    set('downlight', 0.4 + t * 14);
  }

  dispose() {
    for (const m of this.cache.values()) m.dispose();
    for (const t of new Set(this.textures)) t.dispose();
    this.cache.clear();
  }
}
