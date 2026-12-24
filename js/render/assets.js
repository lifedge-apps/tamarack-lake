// Loads every file with real byte progress. Nothing here needs fetch() of anything but our own files.
import * as THREE from '../../vendor/three.module.js';
import { GLTFLoader } from '../../vendor/addons/GLTFLoader.js';
import { LIGHT } from '../device.js';
import { SIZE } from './manifest.js';
const BASE = new URL('../../assets/', import.meta.url).href;
const unbase64 = (s) => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s).buffer; const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
export class Assets {
  constructor() { this.tex = {}; this.gltf = {}; this.loaded = 0; this.total = 0; this.onBytes = null; this.failed = []; }
  async bytes(path) {
    const z = SIZE[path], lite = LIGHT && z?.[1] > 0; this.total += lite ? z[1] : z?.[0] || 0; const r = await fetch(BASE + (lite ? 'm/' : '') + path); if (!r.ok) throw new Error(path + ' ' + r.status);
    if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); this.loaded += b.byteLength; this.onBytes?.(); return b; }
    const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; this.loaded += value.length; this.onBytes?.(); }
    const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
  }
  async image(path) {
    const b = await this.bytes(path); const type = path.endsWith('.webp') ? 'image/webp' : path.endsWith('.png') ? 'image/png' : 'image/jpeg'; const url = URL.createObjectURL(new Blob([b], { type }));
    try { const im = new Image(); im.decoding = 'async'; im.src = url; await im.decode(); return im; } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
  }
  async texture(key, path, { srgb = false, wrap = THREE.RepeatWrapping, aniso = 4, flipY = false, mips = true } = {}) {
    const im = await this.image(path); const t = new THREE.Texture(im); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = wrap; t.anisotropy = aniso; t.flipY = flipY; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.premultiplyAlpha = false; t.needsUpdate = true; return (this.tex[key] = t);
  }
  async model(key, path) { // glTF as JSON, with its geometry and pictures inside as base64
    const j = JSON.parse(new TextDecoder().decode(await this.bytes(path))), b = j.buffers[0]; b.data = unbase64(b.uri.slice(b.uri.indexOf(',') + 1)); delete b.uri;
    const g = await new Promise((res, rej) => new GLTFLoader().parse(j, '', res, rej)); return (this.gltf[key] = g);
  }
}
