import * as THREE from 'three';
import { RECIPES } from './recipes.js';

const CACHE_VERSION = 'tex-v2';

/** IndexedDB cache of generated pixels: repeat visits skip generation entirely. Fails soft. */
function openDB() {
  return new Promise((res) => {
    try {
      const rq = indexedDB.open('house-viz-cache', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('tex');
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => res(null);
      setTimeout(() => res(null), 1500);
    } catch { res(null); }
  });
}
function idbGet(db, key) {
  return new Promise((res) => {
    if (!db) return res(null);
    try { const rq = db.transaction('tex').objectStore('tex').get(key); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => res(null); } catch { res(null); }
  });
}
function idbPut(db, key, val) { try { db?.transaction('tex', 'readwrite').objectStore('tex').put(val, key); } catch { /* cache is optional */ } }

function makeTex(data, size, srgb, aniso) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/**
 * Generates every recipe in parallel Web Workers (or loads it from the cache) and returns
 * { name: { map, rough, bump } } where rough/bump share one packed texture (R = height, G = roughness).
 */
export async function generateTextures({ aniso = 4, maxSize = 1024, onProgress } = {}) {
  const names = Object.keys(RECIPES);
  const sizeOf = (n) => Math.min(RECIPES[n].size, maxSize);
  const out = {};
  let done = 0;
  const finish = (name, color, rb, size) => {
    const map = makeTex(color, size, true, aniso), packed = makeTex(rb, size, false, aniso);
    out[name] = { map, rough: packed, bump: packed };
    onProgress?.(++done / names.length);
  };
  const db = await openDB();
  // drop textures cached by older versions so storage never holds more than one set
  try {
    const st = db?.transaction('tex', 'readwrite').objectStore('tex');
    const rq = st?.getAllKeys();
    if (rq) rq.onsuccess = () => { for (const k of rq.result) if (typeof k === 'string' && !k.startsWith(CACHE_VERSION + '/')) st.delete(k); };
  } catch { /* optional */ }
  const todo = [];
  await Promise.all(names.map(async (n) => {
    const size = sizeOf(n); const hit = await idbGet(db, `${CACHE_VERSION}/${n}@${size}`);
    if (hit && hit.color && hit.rb) finish(n, new Uint8Array(hit.color), new Uint8Array(hit.rb), size);
    else todo.push(n);
  }));
  if (!todo.length) return { textures: out, cached: true };

  todo.sort((a, b) => sizeOf(b) - sizeOf(a)); // biggest first for better packing across workers
  const nw = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1, todo.length));
  await new Promise((resolve, reject) => {
    let next = 0, active = 0;
    const workers = [];
    const feed = (w) => {
      if (next >= todo.length) { if (active === 0) { workers.forEach((x) => x.terminate()); resolve(); } return; }
      const name = todo[next++]; active++;
      w.postMessage({ id: next, name, size: sizeOf(name) });
    };
    for (let i = 0; i < nw; i++) {
      const w = new Worker(new URL('./texWorker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => {
        const { name, size, color, rb } = e.data; active--;
        idbPut(db, `${CACHE_VERSION}/${name}@${size}`, { color: color.buffer.slice(0), rb: rb.buffer.slice(0) });
        finish(name, color, rb, size);
        feed(w);
      };
      w.onerror = (err) => { workers.forEach((x) => x.terminate()); reject(err); };
      workers.push(w);
    }
    workers.forEach(feed);
  });
  return { textures: out, cached: false };
}
