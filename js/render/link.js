// Keeps shadow and reflection copies of ordinary objects in step with the visible ones.
import * as THREE from '../../vendor/three.module.js';
import { propDepth, fromGltf, propMat } from './props.js';

const depthCache = new Map();
function depthFor(m) { // depth-only twin of a prop material, shared between identical set-ups
  const o = m.material.userData.o || {}, cut = !!o.cutout, sk = !!m.isSkinnedMesh; const key = (cut ? o.map?.uuid : '-') + sk; let d = depthCache.get(key); if (!d) depthCache.set(key, d = propDepth({ map: o.map, cutout: cut, skinned: sk })); return d; }

export class Linker {
  constructor(P) { this.P = P; this.links = []; }
  add(obj, { shadow = true, refl = false, spot = true } = {}) {
    const mk = (m, mat, scene) => { let c; if (m.isSkinnedMesh) { c = new THREE.SkinnedMesh(m.geometry, mat); c.bindMode = m.bindMode; c.skeleton = m.skeleton; c.bindMatrix = m.bindMatrix; c.bindMatrixInverse = m.bindMatrixInverse; c.boundingSphere = m.boundingSphere; } else c = new THREE.Mesh(m.geometry, mat);
      c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; c.matrixWorld = m.matrixWorld; c.frustumCulled = m.frustumCulled; c.renderOrder = m.renderOrder; scene.add(c); this.links.push({ root: obj, m, c, scene }); };
    obj.traverse((m) => { if (!m.isMesh || m.userData.nolink) return; const o = m.material.userData.o; if (shadow && !m.userData.noshadow && !m.userData.noShadow && o && !o.viewmodel) mk(m, depthFor(m), this.P.shadowScene); if (refl) mk(m, m.material, this.P.reflScene); }); return obj;
  }
  remove(obj) { this.links = this.links.filter((l) => { if (l.root !== obj) return true; l.scene.remove(l.c); return false; }); }
  sync() { const seen = this.vis ||= new Map(); seen.clear(); const on = (o) => { let v = seen.get(o); if (v === undefined) { v = o.visible && (!o.parent || on(o.parent)); seen.set(o, v); } return v; }; for (const l of this.links) l.c.visible = on(l.m); }
}

// Turn a loaded GLB into our own materials, floats and all.
export function adopt(gltf, over = {}, opts = {}) {
  const g = new THREE.Group(); gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((m) => { if (!m.isMesh || /_LOD\d$/.test(m.name) || opts.skip?.test(m.name + '|' + m.material.name)) return; const glass = m.material.transparent; const mat = propMat({ ...fromGltf(m.material), ...(glass ? { color: [0.9, 0.95, 1], rough: 0.05 } : {}), ...over }); if (glass) { mat.transparent = true; mat.depthWrite = false; mat.blending = THREE.AdditiveBlending; } const q = new THREE.Mesh(m.geometry, mat); q.applyMatrix4(m.matrixWorld); if (glass) q.userData.noshadow = true; q.name = m.name; g.add(q); }); return g;
}
