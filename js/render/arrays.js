// Splits the packed texture sheets into GPU texture arrays (with mipmaps), on the GPU.
import * as THREE from '../../vendor/three.module.js';
import { LIGHT } from '../device.js';
const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;
export function sheetToArray(renderer, { cols, rows, count, size, srgb = false, fs, uniforms, aniso = 4, grade = null }) {
  if (LIGHT) size >>= 1;
  const rt = new THREE.WebGLArrayRenderTarget(size, size, count, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace });
  const t = rt.texture; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso;
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform vec4 cell; vec2 at(vec2 u){ return cell.xy+u*cell.zw; } uniform vec4 uTint; uniform float uGain; vec3 grd(vec3 c){ float l=dot(c,vec3(.30,.55,.15)); return mix(c,l*uTint.rgb,uTint.a)*uGain; }\n` + fs, uniforms: { ...uniforms, cell: { value: new THREE.Vector4() }, uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uGain: { value: 1 } }, depthTest: false, depthWrite: false });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const s = new THREE.Scene(), m = new THREE.Mesh(g, mat), c = new THREE.Camera(); m.frustumCulled = false; s.add(m); const old = renderer.getRenderTarget();
  for (let i = 0; i < count; i++) { t.generateMipmaps = i === count - 1; const q = grade?.[i]; mat.uniforms.uTint.value.set(q?.[0] ?? 1, q?.[1] ?? 1, q?.[2] ?? 1, q?.[3] ?? 0); mat.uniforms.uGain.value = q?.[4] ?? 1; mat.uniforms.cell.value.set((i % cols) / cols, Math.floor(i / cols) / rows, 1 / cols, 1 / rows); renderer.setRenderTarget(rt, i); renderer.render(s, c); }
  renderer.setRenderTarget(old); g.dispose(); mat.dispose(); t.packed = rt; return t;
}
