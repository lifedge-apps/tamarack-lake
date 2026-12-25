// PBR material for loaded models: static, instanced, skinned, or held in the hand.
import * as THREE from '../../vendor/three.module.js';
import { makeMat, makeDepth, WIND } from './globals.js';
const VS = WIND + /* glsl */`
#ifdef SKIN
#include <skinning_pars_vertex>
#endif
#ifdef INST
attribute vec4 iA, iQ, iE;
vec3 qrot(vec4 q, vec3 v){ return v+2.0*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
#endif
#ifdef VCOL
attribute vec4 color; varying vec3 vC;
#endif
#ifdef VIEWMODEL
uniform mat4 uVMP;
#endif
varying vec3 vW, vN; varying vec2 vUv; varying vec4 vE; uniform vec4 uBend;
void main(){ vUv=uv; vec3 p=position, n=normal; vE=vec4(.5,1.0,0.0,0.0);
  #ifdef VCOL
  vC=color.rgb;
  #endif
  #ifdef SKIN
  mat4 bX=getBoneMatrix(skinIndex.x), bY=getBoneMatrix(skinIndex.y), bZ=getBoneMatrix(skinIndex.z), bW=getBoneMatrix(skinIndex.w); mat4 sm=bX*skinWeight.x+bY*skinWeight.y+bZ*skinWeight.z+bW*skinWeight.w; sm=bindMatrixInverse*sm*bindMatrix; p=(sm*vec4(p,1.0)).xyz; n=mat3(sm)*n;
  #endif
  #ifdef INST
  vec3 w=qrot(iQ,p*iA.w)+iA.xyz; n=qrot(iQ,n); vE=iE;
  #ifdef SWAY
  float hh=sat(position.y/uBend.x); w+=windBend(w,iA.xyz,hh*uBend.y,uBend.z*hh,fract(iE.x*7.3+position.x*3.0),uBend.w*hh); vec2 pd=w.xz-uCam.xz; float pl=length(pd); w.xz+=pd/max(pl,.05)*smoothstep(.75,.15,pl)*.32*hh*step(w.y,uCam.y); w.y-=smoothstep(.6,.1,pl)*.14*hh;
  #endif
  #else
  #ifdef BEND
  { float q=sat((p.y-uBend.x)/uBend.y); p.z-=uBend.z*q*q; p.y-=abs(uBend.z)*.32*q*q*q; }
  #endif
  vec3 w=(modelMatrix*vec4(p,1.0)).xyz; n=mat3(modelMatrix)*n;
  #endif
  vW=w; vN=normalize(n);
  #ifdef VIEWMODEL
  vec4 q=uVMP*viewMatrix*vec4(w,1.0); q.z=q.z*.04-.955*q.w; gl_Position=q;
  #else
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0);
  #endif
}`;
const FS = /* glsl */`
varying vec3 vW, vN; varying vec2 vUv; varying vec4 vE; uniform sampler2D tMap, tNrm, tOrm; uniform float uCoat; uniform vec3 uColor, uEmis; uniform vec4 uP; /* rough, metal, normal scale, translucency */ uniform vec4 uR; /* fuzz, moss, can height, uv scale */ uniform vec2 uSweat; /* how wet his skin shines, how flushed it is */
#ifdef VCOL
varying vec3 vC;
#endif
void main(){ vec2 u=vUv*uR.w; vec4 t=vec4(1.0);
  #ifdef MAP
  t=texture(tMap,u);
  #endif
  #ifdef CUT
  vec2 sz=vec2(textureSize(tMap,0)); vec2 dx=dFdx(u*sz), dy=dFdy(u*sz); float mip=max(0.0,.5*log2(max(dot(dx,dx),dot(dy,dy)))); float a=t.a*(1.0+mip*.25)*vE.y;
  #if A2C
  a=clamp((a-.45)/max(fwidth(a),.0001)+.5,0.0,1.0); if(a<.04) discard;
  #else
  if(a<.45) discard;
  #endif
  #else
  float a=1.0;
  #ifdef INST
  if(vE.y<1.0&&ign(gl_FragCoord.xy)>=vE.y) discard;
  #endif
  #endif
  vec3 n=normalize(vN);
  #ifdef TWO
  if(!gl_FrontFacing) n=-n;
  #endif
  #ifdef NRM
  vec3 nt=texture(tNrm,u).rgb;
  #ifdef NGL
  nt.g=1.0-nt.g;
  #endif
  vec3 n0=n; n=perturb(n,vW,u,nt.rg*2.0-1.0,uP.z);
  #endif
  vec3 alb=t.rgb*uColor; float ro=uP.x, me=uP.y, ao=1.0;
  #ifdef NRO
  ro*=nt.b;
  #endif
  #ifdef RMIN
  ro=max(ro,RMIN);
  #endif
  #ifdef HEAD
  float inm=step(u.x,.225)*step(.595,u.y); alb*=mix(1.0,.55,inm); /* inside his mouth */
  #endif
  #ifdef HIDE
  float hide=sat((alb.r-alb.b)/max(alb.r,.02)*2.2-.35)*smoothstep(.030,.13,alb.r); { float sw=uSweat.x*hide; ro=mix(ro,.30,sw*.8); alb*=mix(vec3(1.0),vec3(1.06,.86,.80),uSweat.y*hide); }
  #endif
  #ifdef ORM
  vec4 o=texture(tOrm,u); ro*=o.g; me*=o.b;
  #ifdef ORMAO
  ao=o.r;
  #endif
  #endif
  #ifdef VCOL
  alb*=vC;
  #endif
  #ifdef INST
  alb*=mix(vec3(.82,.84,.84),vec3(1.16,1.12,1.04),vE.x);
  #endif
  Surf s; s.alb=alb; s.n=n; s.rough=clamp(ro,.08,1.0); s.ao=ao; s.trans=uP.w; s.f0=.04; s.metal=me; s.fuzz=uR.x;
  float can=0.0, vis=1.0, expo=1.0;
  #ifdef VIEWMODEL
  can=textureLod(tMapN,mapUV(uCam.xz),2.0).b; vis=mix(1.0,.42,can); expo=.5;
  #else
  if(max(abs(vW.x),abs(vW.z))<511.0) can=textureLod(tMapN,mapUV(vW.xz),1.0).b; vis=mix(1.0,.36,can); expo=1.0-.6*can;
  #endif
  float room=0.0;
  #ifdef INDOOR
  room=1.0;
  #elif defined(VIEWMODEL)
  room=inCab(uCam);
  #elif !defined(INST)
  room=inCab(vW);
  #endif
  if(room>.5){ expo=0.0; vis=.17; can=0.0; }
  if(uR.y>0.0){ vec4 nz=texture(tNoise,vW.xz*.37+vW.y*.21); float m=smoothstep(.42,.75,n.y*.55+nz.g*.7-.18+can*.2)*uR.y; s.alb=mix(s.alb,vec3(.055,.070,.018)*(.55+nz.r),m); s.rough=mix(s.rough,.95,m); }
  snowK=uCoat; weather(s,n.y,expo*vE.w+expo*(1.0-vE.w),.6); if(vE.z>0.0){ s.alb*=mix(1.0,.55,vE.z); s.rough=mix(s.rough,.3,vE.z*.8); }
  float sun=sunVis(vW,n,can)*cloudShade(vW);
  vec3 em=uEmis;
  #ifdef GLOW
  { float q=texture(tNoise,vW.xz*2.1+vec2(uTime*.011,vW.y*3.3)).r*.62+texture(tNoise,vW.zx*5.3+vec2(vW.y*4.1,-uTime*.027)).g*.5; q=smoothstep(.38,.80,q); em*=q*q*mix(1.0,.22,smoothstep(-.5,.9,n.y)*(GLOW_TOP)); }
  #endif
  vec3 c=shade(s,vW,vis,sun)+em;
  #ifdef HIDE
  { float nl=dot(mix(s.n,n0,.6),uSunDir), dl=sat(dot(s.n,uSunDir)); 
  #ifdef HEAD
  vec3 w=vec3(smoothstep(-.34,.62,nl),smoothstep(-.15,.69,nl),smoothstep(-.08,.74,nl))*vec3(.80,.50,.38);
  #else
  vec3 w=vec3(smoothstep(-.16,.62,nl),smoothstep(-.10,.66,nl),smoothstep(-.07,.70,nl))*vec3(.62,.50,.42); /* an arm is thicker than a nose: hardly any light comes round it */
  #endif
  c+=uSunCol*sun*s.alb*hide*max(w-dl*vec3(.78,.49,.38),vec3(0.0)); }
  #endif
   if(room>.5) c+=s.alb*(1.0-s.metal*.6)*s.ao*cabDay(vW,s.n); vec4 r=outc(c,vW,a);
  #ifdef VIEWMODEL
  r=vec4(min(c*uExposure,vec3(60.0)),1.0);
  #endif
  gl_FragColor=r; }`;
const V3 = (c) => new THREE.Vector3(c.r ?? c.x ?? c[0], c.g ?? c.y ?? c[1], c.b ?? c.z ?? c[2]);
export const vmProj = { value: new THREE.Matrix4() };
export function propMat(o = {}) {
  const d = {}; if (o.map) d.MAP = 1; if (o.normalMap) d.NRM = 1; if (o.ormMap) d.ORM = 1; if (o.ormAO) d.ORMAO = 1; if (o.cutout) d.CUT = 1; if (o.instanced) d.INST = 1; if (o.skinned) d.SKIN = 1; if (o.vertexColors) d.VCOL = 1; if (o.viewmodel) d.VIEWMODEL = 1; if (o.sway) d.SWAY = 1; if (o.indoor) d.INDOOR = 1; if (o.glow) d.GLOW = 1; if (o.bend) d.BEND = 1; if (o.double && !o.cutout) d.TWO = 1; if (o.nro) d.NRO = 1; if (o.rmin) d.RMIN = o.rmin.toFixed(2); /* cloth never shines like wet plastic, whatever its picture says */ if (o.skin) d.HIDE = 1; if (o.head) d.HEAD = 1; if (o.normalMap && (o.ngl ?? o.normalMap.userData?.gl)) d.NGL = 1; /* scanned relief: green points up the picture */
  const u = { tMap: { value: o.map || null }, tNrm: { value: o.normalMap || null }, tOrm: { value: o.ormMap || null }, uColor: { value: V3(o.color || [1, 1, 1]) }, uEmis: { value: V3(o.emissive || [0, 0, 0]) }, uP: { value: new THREE.Vector4(o.rough ?? 0.8, o.metal ?? 0, o.nscale ?? 1, o.trans ?? 0) }, uR: { value: new THREE.Vector4(o.fuzz ?? 0, o.moss ?? 0, o.vis ?? 1, o.uvScale ?? 1) }, uBend: { value: new THREE.Vector4(...(o.sway || o.bend || [1, 0, 0, 0])) }, uVMP: vmProj, uSweat: { value: new THREE.Vector2(0, 0) }, uCoat: { value: o.snow ?? (o.viewmodel ? 0 : o.skinned ? 0.3 : 1) } }; /* what moves and is warm shakes most of its snow off */
  if (o.glow) d.GLOW_TOP = o.glow === 'coal' ? '0.0' : '1.0';
  const m = makeMat({ name: o.name || 'prop', vs: VS, fs: FS, uniforms: u, defines: d, side: o.double || o.cutout ? THREE.DoubleSide : THREE.FrontSide, cutout: !!o.cutout }); m.userData.o = o; return m;
}
export function propDepth(o = {}) { const d = {}; if (o.cutout) d.CUT = 1; if (o.instanced) d.INST = 1; if (o.skinned) d.SKIN = 1; if (o.sway) d.SWAY = 1; return makeDepth({ name: 'propD', vs: VS, fs: `uniform sampler2D tMap; varying vec2 vUv; varying vec4 vE; void main(){ if(vE.y<.5) discard;\n#ifdef CUT\n if(texture(tMap,vUv).a<.45) discard;\n#endif\n gl_FragColor=vec4(1.0); }`, uniforms: { tMap: { value: o.map || null }, uBend: { value: new THREE.Vector4(...(o.sway || [1, 0, 0, 0])) }, uVMP: vmProj }, defines: d, side: THREE.DoubleSide }); }
export const fromGltf = (m, o = {}) => ({ map: m.map, normalMap: m.normalMap, ngl: !/medical_box/.test(m.name || ''), ormMap: m.roughnessMap || m.metalnessMap, ormAO: !!m.aoMap, color: m.color, rough: m.roughness ?? 0.9, metal: m.metalness ?? 0, cutout: m.alphaTest > 0 || m.alphaMode === 'MASK', ...o });

// float geometry in metres with the node transform applied (source files are quantised)
export function bakeGeo(mesh, extra) { mesh.updateWorldMatrix(true, false); const src = mesh.geometry, g = new THREE.BufferGeometry(), v = new THREE.Vector3(), M = extra ? extra.clone().multiply(mesh.matrixWorld) : mesh.matrixWorld, Nm = new THREE.Matrix3().getNormalMatrix(M); const P = src.attributes.position, Q = src.attributes.normal, T = src.attributes.uv; const p = new Float32Array(P.count * 3), n = new Float32Array(P.count * 3), u = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z; if (Q) { v.fromBufferAttribute(Q, i).applyMatrix3(Nm).normalize(); n[i * 3] = v.x; n[i * 3 + 1] = v.y; n[i * 3 + 2] = v.z; } if (T) { u[i * 2] = T.getX(i); u[i * 2 + 1] = T.getY(i); } } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(src.index); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }

export class InstSet { // one mesh drawn many times: position+scale, rotation, extras {tint, fade, wet, exposed}
  constructor(geo, mat, cap, depth) { this.cap = cap; this.n = 0; const mk = (d) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; }; this.A = mk(); this.Q = mk(); this.E = mk(); const g = this.g = new THREE.InstancedBufferGeometry(); g.setIndex(geo.index); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setAttribute('iA', this.A); g.setAttribute('iQ', this.Q); g.setAttribute('iE', this.E); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3000); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.visible = false; if (depth) { this.shadow = new THREE.Mesh(g, depth); this.shadow.frustumCulled = false; this.shadow.visible = false; } }
  reset() { this.n = 0; }
  add(x, y, z, s, qx, qy, qz, qw, tint = 0.5, fade = 1, wet = 0, ex = 1) { const n = this.n; if (n >= this.cap) return; const i = n * 4, a = this.A.array, q = this.Q.array, e = this.E.array; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = s; q[i] = qx; q[i + 1] = qy; q[i + 2] = qz; q[i + 3] = qw; e[i] = tint; e[i + 1] = fade; e[i + 2] = wet; e[i + 3] = ex; this.n = n + 1; }
  flush() { const on = this.n > 0; this.g.instanceCount = this.n; this.mesh.visible = on; if (this.shadow) this.shadow.visible = on; if (on) for (const q of [this.A, this.Q, this.E]) { q.clearUpdateRanges(); q.addUpdateRange(0, this.n * 4); q.needsUpdate = true; } }
}
