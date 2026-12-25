// Ground cover. Grass and fallen leaves are scattered by the graphics card around the camera; ferns, shrubs and
// weeds are real models placed per 8 m cell from a fixed hash, so a place always looks the same when you return.
import * as THREE from '../../vendor/three.module.js';
import { makeMat, makeDepth, WIND } from '../render/globals.js';
import { HGLSL } from './terrain.js';
import { InstSet, propMat, propDepth, fromGltf, bakeGeo } from '../render/props.js';
import { mulberry, hash2, clamp, smooth, TAU } from '../util.js';
import { W } from './worlds/index.js';
import { v3u } from './look.js';
import { CARD } from '../device.js';
import { wedge } from './forest.js';

const GVS = WIND + HGLSL + /* glsl */`
attribute vec4 iG; attribute vec4 aB; /* side, height 0..1, blade id, facing */ uniform sampler2D tCov; uniform vec4 uGr; /* -, spacing, inner radius, outer radius */ uniform vec2 uGo; /* the square you stand in */ uniform vec4 uGs; /* height, width, density gain, channel */ uniform vec4 uClr[6]; varying vec3 vW, vN; varying vec2 vUv; varying vec4 vG;
void main(){ vec2 id=uGo+iG.xy; float h1=h21(id+.5), h2=h21(id*1.7+9.1), h3=h21(id*2.3+31.7); vec2 xz=(id+vec2(h1,h2)*.95)*uGr.y; float d=length(xz-uCam.xz); vec4 cv=textureLod(tCov,mapUV(xz),0.0);
  #ifdef LEAFLIT
  float den=cv.a; float keep=step(h3,den*uGs.z);
  #else
  float den=cv.r*(.62+.8*texture(tNoise,xz*.031).g); float keep=step(h3,den*uGs.z);
  #endif
  float ed=smoothstep(uGr.w,uGr.w*.82,d)*smoothstep(uGr.z*.86,uGr.z,d+.001*step(uGr.z,.01)); if(uGr.z<.01) ed=smoothstep(uGr.w,uGr.w*.80,d); for(int i=0;i<6;i++) ed*=smoothstep(uClr[i].z*.8,uClr[i].z*1.15+.001,distance(xz,uClr[i].xy)); if(keep*ed<=0.0||max(abs(xz.x),abs(xz.y))>505.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); vW=vec3(0.0); vN=vec3(0,1,0); vUv=vec2(0.0); vG=vec4(0.0); return; }
  float y=landH(xz); vec3 o=vec3(xz.x,y,xz.y); float s=(.62+.75*h2)*mix(.65,1.15,sat(den))*ed; float a=h1*6.2831; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vec3 p=position;
  #ifdef LEAFLIT
  s=(.75+.6*h2)*ed; p*=s*uGs.x; p.xz=R*p.xz; float e=.4; vec3 gn=normalize(vec3(y-landH(xz+vec2(e,0.0)),e,y-landH(xz+vec2(0.0,e)))); float tl=(h3/max(den*uGs.z,.01)-.5)*.9; p.y+=p.x*tl*.7+.012+.02*h2; p.y-=dot(p.xz,gn.xz)/gn.y; vec3 w=o+p; vN=normalize(gn+vec3(-tl*.6*cos(a),0.0,-tl*.6*sin(a))); vW=w; vUv=uv; vG=vec4(h1,h2,h21(id+77.0),cv.b);
  #else
  p.xz=R*p.xz; vec3 w=o+vec3(p.x*uGs.y,p.y*uGs.x,p.z*uGs.y)*s; float hh=aB.y; w+=windBend(w,o,hh*.45,hh*.55,h2,hh*.8)*(.35+.65*s); vec2 pd=w.xz-uCam.xz; float pl=length(pd); w.xz+=pd/max(pl,.05)*smoothstep(.7,.1,pl)*.28*hh; w.y-=smoothstep(.55,.1,pl)*.16*hh; w.y-=.02; vW=w; vec3 nn=normal; nn.xz=R*nn.xz; vN=normalize(nn*vec3(.8,1.0,.8)+vec3(0.0,.9,0.0)); vUv=uv; vG=vec4(h2,hh,texture(tNoise,xz*.017).r,textureLod(tMapN,mapUV(xz),1.0).b);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); }`;
const GFS = /* glsl */`
varying vec3 vW, vN; varying vec2 vUv; varying vec4 vG; uniform vec3 uDryA, uDryB, uGrnA, uGrnB; uniform vec2 uGk;
#ifdef CARD
uniform sampler2D tCard;
#endif
void main(){ float a=1.0; vec3 n=normalize(vN); Surf s; s.trans=.32;
  vec3 dry=mix(uDryA,uDryB,vG.x), grn=mix(uGrnA,uGrnB,vG.x); float g=smoothstep(.40,.62,vG.z+.18*(vG.x-.5)+uGk.y); vec3 c=mix(dry,grn,g*uGk.x);
  #ifdef CARD
  vec4 t=texture(tCard,vUv); vec2 dx=dFdx(vUv*${CARD}), dy=dFdy(vUv*${CARD}); float mip=max(0.0,.5*log2(max(dot(dx,dx),dot(dy,dy)))); a=t.a*(1.0+mip*.28); vec3 gn=normalize(cross(dFdx(vW),dFdy(vW))); a*=smoothstep(.02,.22,abs(dot(gn,normalize(uCam-vW)))); c=mix(c,t.rgb*mix(vec3(1.25,1.0,.7),vec3(.85,1.05,.6),g),.62);
  float eq=(texture(tNoise,vUv*vec2(52.0,26.0)).g-.5)*.6, eye=smoothstep(.55,.64,distance(vW,uCam)+eq)*clearView(vW,eq*.8);
  #if A2C
  a=clamp((a-.42)/max(fwidth(a),.0001)+.5,0.0,1.0)*eye; if(a<.04) discard;
  #else
  if(a<.42||dith()>=eye) discard;
  #endif
  #endif
  s.alb=c*mix(.55,1.18,vG.y); s.n=n; s.rough=.62; s.ao=mix(.42,1.0,vG.y); s.f0=.035; s.metal=0.0; s.fuzz=0.0; float can=vG.w, vis=mix(1.0,.40,can); weather(s,.45+.4*vG.y,1.0-.6*can,.4); float sun=sunVis(vW,vec3(0,1,0),can)*cloudShade(vW); gl_FragColor=outc(shade(s,vW,vis,sun),vW,a); }`;
const LFS = /* glsl */`
varying vec3 vW, vN; varying vec2 vUv; varying vec4 vG; uniform vec3 uLitA, uLitB, uLitC, uLitD; /* not a list: choosing between entries of a list gives wrong colors on some Intel chips */ uniform vec2 uLitS; /* share of oval leaves, their width */
void main(){ vec2 p=vUv*2.0-1.0; float r=length(p), a=atan(p.x,p.y+.001); float mk=step(uLitS.x,vG.y); float lob=.46+.36*pow(abs(cos(a*2.5)),1.4)*(.75+.25*cos(a))+.05*cos(a*15.0); float ov=.70*sqrt(max(0.0,1.0-pow(abs(p.x)/uLitS.y,2.0)))/max(abs(cos(a)),.3); float R=mix(min(ov,.95),lob,mk); float al=smoothstep(R+.03,R-.05,r)+step(abs(p.x),.035)*step(p.y,-.2); if(al<.5) discard;
  vec3 c=mix(mix(uLitA,uLitB,step(.28,vG.x)),mix(uLitC,uLitD,step(.74,vG.x)),step(.52,vG.x)); c*=.55+.55*vG.z; float vein=smoothstep(.05,.0,abs(p.x))*.25+smoothstep(.06,.0,abs(abs(p.x)-abs(p.y+.1)*.8))*.12; c*=1.0-vein; vec3 n=normalize(vN+vec3(p.x*.25,0.0,p.y*.25)); if(!gl_FrontFacing) n=-n; if(n.y<0.0) n=-n; float can=textureLod(tMapN,mapUV(vW.xz),1.0).b; Surf s; s.alb=c; s.n=n; s.rough=.58; s.ao=.85; s.trans=.25; s.f0=.04; s.metal=0.0; s.fuzz=0.0; weather(s,n.y,1.0-.6*can,.35); gl_FragColor=outc(shade(s,vW,mix(1.0,.38,can),sunVis(vW,n,can)*cloudShade(vW)),vW,1.0); }`;

function tuft(blades, seed) { const r = mulberry(seed), P = [], N = [], B = [], U = [], I = []; for (let b = 0; b < blades; b++) { const a = r() * TAU, R = Math.sqrt(r()) * 0.11, bx = Math.cos(a) * R, bz = Math.sin(a) * R, f = r() * TAU, lean = 0.12 + r() * 0.5, H = 0.45 + r() * 0.6, w = 0.0055 + r() * 0.004, cx = Math.cos(f), cz = Math.sin(f), px = -cz, pz = cx, o = P.length / 3, S = 3; for (let k = 0; k <= S; k++) { const t = k / S, y = H * (t - lean * 0.35 * t * t), off = lean * H * t * t, ww = w * (1 - t * t * 0.95); for (const s of k === S ? [0] : [-1, 1]) { P.push(bx + cx * off + px * ww * s, y, bz + cz * off + pz * ww * s); const nx = -cx, ny = 0.35 + lean * t; N.push(nx + px * s * 0.5, ny, -cz + pz * s * 0.5); B.push(s, t * clamp(H), b / blades, f); U.push(s * 0.5 + 0.5, t); } } for (let k = 0; k < S - 1; k++) { const q = o + k * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } const q = o + (S - 1) * 2; I.push(q, q + 1, q + 2); } return { P, N, B, U, I }; }
function cards(n, h, w, cell, seed) { const r = mulberry(seed), P = [], N = [], B = [], U = [], I = []; const c = cell % 8, rw = cell >> 3; for (let k = 0; k < n; k++) { const a = k / n * Math.PI + r() * 0.3, cx = Math.cos(a), cz = Math.sin(a), o = P.length / 3; for (const [s, t] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { P.push(cx * w * s * 0.5, h * t, cz * w * s * 0.5); N.push(-cz * 0.4, 1, cx * 0.4); B.push(s, t, 0, a); U.push((c + 0.01 + 0.98 * (s * 0.5 + 0.5)) / 8, (rw + 0.995 - 0.98 * t) / 2); } I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } return { P, N, B, U, I }; }
// One plant per square of a grid that moves along with you. The list of squares is kept sorted from near to far; every picture gets only those that lie in view (see Cover.sift).
function grid(src, R, sp) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(src.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(src.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(src.U, 2)); if (src.B) g.setAttribute('aB', new THREE.Float32BufferAttribute(src.B, 4)); g.setIndex(src.I);
  const m = Math.ceil(R / sp) + 1, L = []; for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const d = Math.hypot(i, j); if (d * sp < R + sp * 1.5) L.push([i, j, d]); } L.sort((p, q) => p[2] - q[2]); g.userData.at = Int8Array.from(L.flatMap((p) => [p[0], p[1]])); g.userData.sp = sp; g.userData.far = R;
  const d = new THREE.InstancedBufferAttribute(new Int8Array(L.length * 4), 4); d.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iG', d); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3000); return g; }
// a small bush made of leaning branch cards
export function bushGeo(cell, n, h, w, seed, lean = 0.55) { const r = mulberry(seed), P = [], N = [], U = [], I = [], c = cell % 8, rw = cell >> 3; for (let k = 0; k < n; k++) { const a = k / n * TAU + r() * 0.7, l = lean * (0.35 + r()), H = h * (0.75 + r() * 0.5), W = w * (0.8 + r() * 0.4), d = [Math.cos(a) * Math.sin(l), Math.cos(l), Math.sin(a) * Math.sin(l)], s = [-Math.sin(a), 0, Math.cos(a)], o = P.length / 3; for (let q = 0; q <= 2; q++) for (const e of [-1, 1]) { const t = q / 2, b = t * t * 0.22 * H; P.push(d[0] * H * t + s[0] * W * 0.5 * e + Math.cos(a) * b, d[1] * H * t - b * 0.6, d[2] * H * t + s[2] * W * 0.5 * e + Math.sin(a) * b); const L = Math.hypot(d[0], 1, d[2]); N.push(d[0] * 0.9 + s[0] * e * 0.3, 0.75, d[2] * 0.9 + s[2] * e * 0.3); U.push((c + 0.01 + 0.98 * (e * 0.5 + 0.5)) / 8, (rw + 0.995 - 0.985 * t) / 2); } for (let q = 0; q < 2; q++) { const z = o + q * 2; I.push(z, z + 1, z + 2, z + 1, z + 3, z + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }

export class Cover {
  constructor(P, assets, land, T) {
    const K = this.look = W.look.cover; this.P = P; this.land = land; this.meshes = []; this.clears = []; this.reach = 1; const u0 = { uClr: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) }, tCov: { value: T.C }, tH: { value: T.H }, tCard: { value: assets.tex.cards_c }, uDryA: v3u(K.dry[0]), uDryB: v3u(K.dry[1]), uGrnA: v3u(K.green[0]), uGrnB: v3u(K.green[1]), uGk: { value: new THREE.Vector2(...K.greens) }, uLitA: v3u(K.litter[0]), uLitB: v3u(K.litter[1]), uLitC: v3u(K.litter[2]), uLitD: v3u(K.litter[3]), uLitS: { value: new THREE.Vector2(...K.leaf) } }; this.u0 = u0;
    this.mk = (name, geo, fs, gr, gs, defs, order) => { const m = new THREE.Mesh(geo, makeMat({ name, vs: GVS, fs, uniforms: { ...u0, uGr: { value: geo.userData.gr = new THREE.Vector4(...gr) }, uGo: { value: geo.userData.go = new THREE.Vector2() },  uGs: { value: new THREE.Vector4(...gs) } }, defines: defs, side: THREE.DoubleSide, cutout: !!defs.CARD })); m.frustumCulled = false; m.renderOrder = order; P.scene.add(m); this.meshes.push(m); return m; };
    // models placed on the processor
    this.kinds = []; const add = (geo, lod, o, cap, R, lodR, pick, scale) => { const mat = propMat({ ...o, instanced: true, cutout: true }), dep = null; const a = new InstSet(geo, mat, cap), b = lod ? new InstSet(lod, mat, cap * 2) : null; for (const q of [a, b]) if (q) { q.mesh.renderOrder = 7; P.scene.add(q.mesh); } this.kinds.push({ a, b, R, lodR, pick, scale }); };
    const by = (g, re) => { const out = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((m) => { if (m.isMesh && re.test(m.name)) out[m.name] = m; }); return out; }; const fern = by(assets.gltf.ferns, /fern/), names = ['fern_02_b', 'fern_02_c', 'fern_02_a', 'fern_02_d'];
    if (K.fern) names.forEach((n, i) => { const m = fern[n], l = fern[n + '_LOD1']; add(bakeGeo(m), bakeGeo(l), { ...fromGltf(m.material), name: 'fern', color: K.fern, trans: 0.75, rough: 0.7, sway: [0.35, 0.16, 0.10, 0.5] }, 60, 30, 8, { ch: 1, n: 4, id: i, of: 4 }, [1.5, 2.5]); });
    const weed = by(assets.gltf.weeds, /weed/); Object.keys(weed).slice(0, 2).forEach((n, i) => add(bakeGeo(weed[n]), null, { ...fromGltf(weed[n].material), name: 'weed', color: K.weed, trans: 0.5, sway: [0.1, 0.02, 0.02, 0.3] }, 150, 13, 0, { ch: 3, n: 5, id: 10 + i, of: 1, mul: 0.38 }, [1.3, 2.4]));
    const card = assets.tex.cards_c, [sh, sw] = K.shrubSize || [0.62, 0.5]; add(bushGeo(14, 9, sh, sw, 5), bushGeo(14, 5, sh, sw * 1.24, 6), { name: 'shrub', map: card, color: K.shrub, trans: 0.85, rough: 0.6, sway: [0.6, 0.12, 0.1, 0.7] }, 220, 62, 16, { ch: 2, n: 8, id: 20, of: 1, mul: 0.95 }, [0.75, 1.35]);
    this.setDensity(1); this.lx = 1e9; this.lz = 1e9;
  }
  setDensity(k) { this.k = k; this.dispose(); const K = this.look, R = 15 + 4 * Math.min(k, 1.2), sp = 0.36 / Math.sqrt(Math.max(0.3, k)), n = Math.ceil(2 * R / sp); this.mk('grass', grid(tuft(k > 0.7 ? 13 : 9, 3), R, sp), GFS, [n, sp, 0, R], K.grassSize || [0.52, 1.45, 1.0, 0], {}, 8); const R2 = 34 + 30 * Math.min(k, 1.4), s2 = 0.95 / Math.sqrt(Math.max(0.35, k)), n2 = Math.ceil(2 * R2 / s2); this.mk('sedge', grid(cards(2, 1, 1, 15, 4), R2, s2), GFS, [n2, s2, R * 0.78, R2], K.sedgeSize || [0.62, 0.72, 0.95, 0], { CARD: 1 }, 9); const L = 11, s3 = 0.30 / Math.sqrt(Math.max(0.3, k)), n3 = Math.ceil(2 * L / s3); this.mk('litter', grid({ P: [-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], N: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], U: [0, 0, 1, 0, 0, 1, 1, 1], I: [0, 2, 1, 1, 2, 3] }, L, s3), LFS, [n3, s3, 0, L], K.litterSize || [0.042, 1, 0.8, 0], { LEAFLIT: 1 }, 9); this.lx = 1e9; }
  dispose() { for (const m of this.meshes) { this.P.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } this.meshes = []; }
  setClear(list) { this.clears = list; this.lx = 1e9; } // trodden ground: [x, z, radius]
  setVisible(v) { for (const m of this.meshes) m.visible = v; }
  sift(cam) { // only what stands in front of you
    const P = cam.projectionMatrix.elements, w = wedge(cam.matrixWorld.elements, 1 / P[0], 1 / P[5]); for (const { geometry: g } of this.meshes) { const { at, sp, go, gr, far } = g.userData, R = gr.w = gr.z + (far - gr.z) * this.reach, lim = (R / sp + 1.5) ** 2, A = g.attributes.iG, o = A.array, fx = cam.position.x / sp, fz = cam.position.z / sp; go.set(Math.floor(fx), Math.floor(fz)); const ox = 0.5 - fx + go.x, oz = 0.5 - fz + go.y, r = -0.8 - 0.9 / sp; let n = 0;
      for (let i = 0; i < at.length; i += 2) { const x = at[i] + ox, z = at[i + 1] + oz; if (at[i] * at[i] + at[i + 1] * at[i + 1] > lim) break; if (w && (x * w[0] + z * w[1] < r || x * w[2] + z * w[3] < r)) continue; o[n] = at[i]; o[n + 1] = at[i + 1]; n += 4; } g.instanceCount = n / 4; A.clearUpdateRanges(); A.addUpdateRange(0, n); A.needsUpdate = true; }
  }
  update(cam, force) { // refill model scatter when the camera has moved a little
    this.sift(cam);
    const x = cam.position.x, z = cam.position.z; if (!force && Math.hypot(x - this.lx, z - this.lz) < 1.5) return; this.lx = x; this.lz = z; const C = 8, land = this.land, clr = this.clears; clr.sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z)); this.u0.uClr.value.forEach((v, i) => { const c = clr[i]; v.set(c ? c[0] : 0, c ? c[1] : 0, c ? c[2] : 0, 0); });
    for (const K of this.kinds) { K.a.reset(); K.b?.reset(); const R = K.R * Math.min(1.15, 0.6 + 0.45 * this.k), p = K.pick, cap = p.n * (p.mul ?? 1) * Math.min(1.2, this.k); const i0 = Math.floor((x - R) / C), i1 = Math.floor((x + R) / C), j0 = Math.floor((z - R) / C), j1 = Math.floor((z + R) / C);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let n = 0; n < p.n * 3; n++) { const h = hash2(i * 131 + n * 17 + p.id * 7, j * 157 + n * 29 + p.id * 3); if (p.of > 1 && Math.floor(h * 997) % p.of !== p.id) continue; const px = (i + hash2(i * 7 + n, j * 13 + p.id + n * 3)) * C, pz = (j + hash2(i * 11 + n * 5, j * 17 + p.id * 3 + n)) * C, d = Math.hypot(px - x, pz - z); if (d > R || Math.abs(px) > 508 || Math.abs(pz) > 508) continue; const den = land.coverAt(px, pz, p.ch); if (hash2(n * 71 + i, j * 37 + n + p.id) * 3 > den * (p.mul ?? 1) * Math.min(1.25, this.k) * (p.ch === 1 ? 3.2 : 2.6)) continue;
        if (clr.some((c) => (c[0] - px) ** 2 + (c[1] - pz) ** 2 < c[2] * c[2])) continue; const s = p.sc ?? 1, sc = K.scale[0] + (K.scale[1] - K.scale[0]) * hash2(n + 3, i * 3 + j), a = h * 6.283, fade = clamp((R - d) / (R * 0.2)), y = land.height(px, pz) - 0.015, q = [0, Math.sin(a / 2), 0, Math.cos(a / 2)]; const t = K.b && d > K.lodR ? K.b : K.a; t.add(px, y, pz, sc * s * (0.4 + 0.6 * fade), q[0], q[1], q[2], q[3], hash2(n, i + j * 5), 1); }
      K.a.flush(); K.b?.flush(); }
  }
}
