// Coats. The skin itself carries painted hair with a fine pattern on top; over it, close by, lies real fur: a stack of thin shells,
// each showing the hairs that are at least that long. Shells are drawn from the outside in, so hidden layers cost next to nothing.
// Their number falls with distance and follows the detail number of the graphics menu: 0 none (old phones), 1 a few and only close by, 2 all.
import * as THREE from '../../vendor/three.module.js';
import { makeMat } from './globals.js';
import { PHONE } from '../device.js';
import * as menu from '../settings.js';

export const FUR = { fixed: null, steps: [[0, 1, 2], [10, 2, 11], [26, 3, 26], [34, 4, 34]] }; // per detail number: layers, all of them until, none from (metres, for an animal the size of a wolf); 3 is for films
export function setFur(n) { FUR.fixed = n == null ? null : Math.max(0, Math.min(3, Math.round(+n || 0))); } // a fixed number instead of the menu's; null hands it back
export const furDetail = () => FUR.fixed ?? menu.FINE ?? (PHONE ? 0 : 2);

let hair = null; // r = how far up the hair at this spot reaches, g = shade of that hair, ba = the way to the middle of its tuft
function hairTexture(n = 256) {
  if (hair) return hair; let a = 0x5eed; const R = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const H = new Float32Array(n * n), S = new Float32Array(n * n).fill(0.5), D = new Uint8Array(n * n * 4), st = 2.9, m = Math.round(n / st);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = (i + R()) * n / m, y = (j + R()) * n / m, l = 0.42 + 0.58 * Math.pow(R(), 0.6), r = 1.25 + 0.85 * R(), s = R(); for (let v = Math.floor(y - r); v <= y + r; v++) for (let u = Math.floor(x - r); u <= x + r; u++) { const d = Math.hypot(u + 0.5 - x, v + 0.5 - y) / r; if (d >= 1) continue; const h = l * Math.pow(1 - d, 0.55), k = ((v + n) % n) * n + (u + n) % n; if (h > H[k]) { H[k] = h; S[k] = s; } } }
  const g = 9, cs = n / g, C = []; for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) C.push([(i + 0.15 + 0.7 * R()) * cs, (j + 0.15 + 0.7 * R()) * cs]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let bd = 1e9, bx = 0, by = 0; const ci = Math.floor(x / cs), cj = Math.floor(y / cs); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const c = C[((cj + j + g) % g) * g + (ci + i + g) % g]; let dx = c[0] - x, dy = c[1] - y; dx -= Math.round(dx / n) * n; dy -= Math.round(dy / n) * n; const d = dx * dx + dy * dy; if (d < bd) { bd = d; bx = dx; by = dy; } } const k = y * n + x; D[k * 4] = 255 * Math.min(1, H[k]); D[k * 4 + 1] = 255 * S[k]; D[k * 4 + 2] = Math.max(0, Math.min(255, 127.5 + bx / cs * 127)); D[k * 4 + 3] = Math.max(0, Math.min(255, 127.5 + by / cs * 127)); }
  hair = new THREE.DataTexture(D, n, n); hair.wrapS = hair.wrapT = THREE.RepeatWrapping; hair.minFilter = THREE.LinearMipmapLinearFilter; hair.magFilter = THREE.LinearFilter; hair.generateMipmaps = true; hair.anisotropy = 4; hair.needsUpdate = true; hair.userData = { clump: 1 / g }; return hair;
}

const SKIN_VS = /* glsl */`
#include <skinning_pars_vertex>
varying vec3 vW, vN; varying vec2 vUv;
void main(){ vUv=uv; mat4 bX=getBoneMatrix(skinIndex.x), bY=getBoneMatrix(skinIndex.y), bZ=getBoneMatrix(skinIndex.z), bW=getBoneMatrix(skinIndex.w); mat4 sm=bindMatrixInverse*(bX*skinWeight.x+bY*skinWeight.y+bZ*skinWeight.z+bW*skinWeight.w)*bindMatrix;
  vec4 w=modelMatrix*vec4((sm*vec4(position,1.0)).xyz,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*(mat3(sm)*normal)); gl_Position=projectionMatrix*viewMatrix*w; }`;
const LIT = /* glsl */`
  float can=0.0; if(max(abs(vW.x),abs(vW.z))<511.0) can=textureLod(tMapN,mapUV(vW.xz),1.0).b; float vis=mix(1.0,.36,can), expo=1.0-.6*can, room=inCab(vW); if(room>.5){ expo=0.0; vis=.17; can=0.0; }`;
// By moonlight a dark coat would sink into a black hole. Eyes that are used to the night still make out its edge and its legs, so what light there is counts for a little more.
const NIGHT = /* glsl */`
float nightK(){ return 1.0-smoothstep(.006,.09,dot(ambient(vec3(0.0,1.0,0.0))+uSunCol,vec3(.333))); }
vec3 nightAlb(vec3 a, float k){ return mix(a,max(a,pow(max(a,vec3(.0001)),vec3(.60))*.50),k); }
vec3 nightFill(Surf s, vec3 wp, float vis, float k){ float e=1.0-sat(dot(s.n,normalize(uCam-wp))); return ambient(vec3(0.0,1.0,0.0))*vis*k*(s.alb*(.85+.30*s.n.y)+mix(s.alb,vec3(.5),.16)*e*e*1.15); }
`;
const SKIN_FS = NIGHT + /* glsl */`
varying vec3 vW, vN; varying vec2 vUv; uniform sampler2D tMap, tNrm, tHair; uniform vec4 uS; /* roughness, fuzz, hair pattern per uv, its strength */
void main(){ vec4 t=texture(tMap,vUv); vec3 n=perturb(normalize(vN),vW,vUv,texture(tNrm,vUv).rg*2.0-1.0,1.0); float hairy=smoothstep(.80,.95,t.a); vec3 alb=t.rgb;
  if(uS.w>0.0){ vec4 q=texture(tHair,vUv*uS.z); alb*=1.0+(q.r-.34)*uS.w*hairy+(q.g-.5)*uS.w*.35*hairy; }
  float nk=nightK(); alb=nightAlb(alb,nk*hairy); Surf s; s.alb=alb; s.n=n; s.rough=clamp(mix(.12,uS.x,sat((t.a-.4)/.6)),.08,1.0); s.ao=1.0; s.trans=.03*hairy; s.f0=.04; s.metal=0.0; s.fuzz=uS.y*hairy;`+LIT+`
  snowK=.08; weather(s,n.y,expo,.6); float sun=sunVis(vW,n,can)*cloudShade(vW); vec3 c=shade(s,vW,vis,sun); if(nk>0.0) c+=nightFill(s,vW,vis,nk*hairy); if(room>.5) c+=s.alb*s.ao*cabDay(vW,s.n); gl_FragColor=outc(c,vW,1.0); }`;
// The skin of a furred animal: like any other prop, with gloss where the picture says so (nose, hooves, antlers) and a fine hair pattern
export function coatMat(o) {
  const f = o.fur || {}, m = makeMat({ name: 'coat', vs: SKIN_VS, fs: SKIN_FS, uniforms: { tMap: { value: o.map }, tNrm: { value: o.normalMap }, tHair: { value: hairTexture() }, uS: { value: new THREE.Vector4(o.roughness ?? 0.88, o.fuzz ?? 0.2, f.upm ? 1 / ((f.w || 0.0026) * 88.3 * f.upm) : 1, f.upm ? f.grain ?? 0.75 : 0) } } });
  m.userData.o = { map: o.map, skinned: true }; return m;
}

const VS = /* glsl */`
#include <skinning_pars_vertex>
attribute vec4 _fur; uniform vec4 uF; /* hair pattern per uv, longest hair, layers, how flat it lies */ uniform vec4 uLag;
varying vec3 vW, vN, vT; varying vec2 vUv; varying vec2 vH;
void main(){ vUv=uv; float h=1.0-(float(gl_InstanceID)+.25)/uF.z; float L=_fur.w*uF.y*uLag.w; vH=vec2(h,_fur.w);
  mat4 bX=getBoneMatrix(skinIndex.x), bY=getBoneMatrix(skinIndex.y), bZ=getBoneMatrix(skinIndex.z), bW=getBoneMatrix(skinIndex.w); mat4 sm=bindMatrixInverse*(bX*skinWeight.x+bY*skinWeight.y+bZ*skinWeight.z+bW*skinWeight.w)*bindMatrix;
  vec3 p=(sm*vec4(position,1.0)).xyz, n=normalize(mat3(sm)*normal), c=mat3(sm)*_fur.xyz; float k=uF.w;
  vec3 up=n*(1.0-k)*(h-.30*h*h)*1.25, along=c*k*(h+.35*h*h)*.80; vec3 lag=uLag.xyz*h*h; lag-=n*min(0.0,dot(lag,n))*.8; p+=(up+along+lag)*L;
  vT=mat3(modelMatrix)*normalize(n*(1.0-k)*(1.0-.6*h)+c*k*(1.0+.7*h)); vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; vN=mat3(modelMatrix)*n;
  gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = NIGHT + /* glsl */`
varying vec3 vW, vN, vT; varying vec2 vUv; varying vec2 vH; uniform sampler2D tMap, tHair; uniform vec4 uF, uTip, uFs; /* tuft size, tuft strength, sheen, root shade */ uniform vec4 uR2; /* snow, fuzz, brightness of the coat where tips begin and where they are full */
void main(){ if(vH.y<.012) discard; vec2 q=vUv*uF.x; float h=vH.x; vec4 a=texture(tHair,q); vec2 cl=(a.ba*2.0-1.0)*uFs.x*uFs.y*h*h*smoothstep(.15,.75,vH.y); vec4 t=texture(tHair,q+cl);
  float many=smoothstep(.9,2.6,max(length(dFdx(q)),length(dFdy(q)))*256.0); // several hairs within one pixel: lone tips would sparkle, so the coat draws in a little
  float hk=h*(1.0+(.85-.45*many)*(texture(tNoise,vUv*uF.x*.031).r-.42))*(1.0+.42*many)+.5*(1.0-smoothstep(.02,.13,vH.y)); // the shortest hair is left to the skin's own pattern: single tips would look like dots
  #if A2C
  float cov=clamp((t.r-hk)/max(fwidth(t.r)*1.1,.035)+.5,0.0,1.0); if(cov<.06) discard;
  #else
  float cov=1.0; if(t.r<hk) discard;
  #endif
  vec3 V=normalize(uCam-vW), T=normalize(vT), n=normalize(vN); vec4 m=texture(tMap,vUv); vec3 alb=m.rgb; float g=t.g-.5;
  alb*=mix(uFs.w,1.12,smoothstep(0.0,.85,h))*(1.0+g*.55); alb=mix(alb,uTip.rgb*(.8+.5*t.g),uTip.a*smoothstep(.45,.95,h)*smoothstep(.35,.75,t.g)*sat((dot(m.rgb,vec3(.33))-uR2.z)/(uR2.w-uR2.z)));
  float nk=nightK(); alb=nightAlb(alb,nk); n=normalize(n+(cross(T,V)*g*1.1)); Surf s; s.alb=alb; s.n=n; s.rough=.88; s.ao=mix(.38,1.0,h); s.trans=.10; s.f0=.02; s.metal=0.0; s.fuzz=uR2.y*h;
`+LIT+`
  snowK=uR2.x*smoothstep(.50,.92,h)*smoothstep(.40,.72,texture(tNoise,vUv*uF.x*.13).g)*1.5; /* snow hangs in the tips here and there; it is no film over the whole back */ weather(s,n.y,expo,.6); float sun=sunVis(vW,n,can)*cloudShade(vW); vec3 c=shade(s,vW,vis,sun);
  { vec3 H=normalize(uSunDir+V); float th=dot(normalize(T+n*g*.62),H), sp=pow(sqrt(max(0.0,1.0-th*th)),70.0); float bk=pow(sat(dot(-V,uSunDir)),3.0)*h; c+=uSunCol*sun*((mix(alb,vec3(.45),.10)*sp*uFs.z*sat(dot(n,uSunDir)*.8+.3))+alb*bk*.55); }
  if(nk>0.0) c+=nightFill(s,vW,vis,nk*mix(.45,1.0,h)); if(room>.5) c+=s.alb*s.ao*cabDay(vW,s.n); gl_FragColor=outc(c,vW,cov); }`;

export function furMat(o, ex) {
  const f = ex.fur, tx = hairTexture(), px = f.w || 0.0026, uvs = 1 / (px * 88.3 * f.upm); // px = distance between hairs in metres (88.3 of them side by side in the pattern)
  const m = makeMat({ name: 'fur', vs: VS, fs: FS, uniforms: { tMap: { value: o.map }, tHair: { value: tx }, uF: { value: new THREE.Vector4(uvs, f.len || 0.04, 1, f.lay ?? 0.62) }, uTip: { value: new THREE.Vector4(...(f.tip || [0, 0, 0, 0])) }, uFs: { value: new THREE.Vector4(tx.userData.clump, f.tuft ?? 0.55, f.sheen ?? 0.10, f.root ?? 0.42) }, uR2: { value: new THREE.Vector4(0.3, f.fuzz ?? 0.15, ...(f.tl || [0.03, 0.12])) }, uLag: { value: new THREE.Vector4(0, 0, 0, 1) } }, cutout: true });
  return m;
}
const _c = new THREE.Vector3(), _o = new THREE.Vector3();
// only the triangles that carry hair: noses, claws, hooves, antlers and the inside of the mouth need no layers
function hairy(geo) {
  let ix = geo.userData.hairy; if (ix) return ix; const I = geo.index.array, F = geo.attributes._fur, o = []; for (let t = 0; t < I.length; t += 3) if (Math.max(F.getW(I[t]), F.getW(I[t + 1]), F.getW(I[t + 2])) > 0.013) o.push(I[t], I[t + 1], I[t + 2]);
  ix = new THREE.BufferAttribute(new (geo.attributes.position.count > 65535 ? Uint32Array : Uint16Array)(o), 1); geo.userData.hairy = ix; return ix;
}
// A second mesh on the same skeleton: the layers. It decides for itself, each time it is drawn, how many of them this distance deserves.
export function furMesh(geo, mat, rig) {
  const g = new THREE.InstancedBufferGeometry(); g.setIndex(hairy(geo)); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.boundingSphere = geo.boundingSphere; g.boundingBox = geo.boundingBox; g.instanceCount = 0;
  const m = new THREE.SkinnedMesh(g, mat); m.name = 'fur'; m.renderOrder = 0.5; m.userData.nolink = true; m.userData.noShadow = true; m.userData.part = 'fur'; m.castShadow = false;
  m.onBeforeRender = (r, s, cam) => {
    _c.setFromMatrixPosition(cam.matrixWorld); _o.setFromMatrixPosition(rig.root.matrixWorld); const big = Math.max(0.55, rig.bounds.length * 0.62), zoom = (cam.projectionMatrix.elements[5] || 1.5) / 1.54, d = Math.max(0.2, (_c.distanceTo(_o) - rig.bounds.length * 0.4)) / (zoom * big);
    const [most, near, far] = FUR.steps[furDetail()] || FUR.steps[2], k = Math.max(0, Math.min(1, 1 - (d - near) / (far - near))), n = most && k > 0 ? Math.max(3, Math.round(most * (0.28 + 0.72 * k * k))) : 0; g.instanceCount = n; if (!n) return;
    const u = mat.uniforms, L = rig.furLag; u.uF.value.z = n; u.uLag.value.set(L ? L[0] : 0, L ? L[1] : 0, L ? L[2] : 0, Math.min(1, k * 5)); mat.uniformsNeedUpdate = true;
  };
  return m;
}
