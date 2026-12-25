// Lake, bog pools and running water.
import * as THREE from '../../vendor/three.module.js';
import { makeMat } from '../render/globals.js';
import { HGLSL } from './terrain.js';
import { N, HALF, POI } from './land.js';
import { W as WORLD } from './worlds/index.js';
import { v3u } from './look.js';
import { mulberry, TAU, smooth, clamp } from '../util.js';

function waveTile(n = 256) { // slopes of a tiling sum of ripples
  const r = mulberry(777), W = []; for (let i = 0; i < 46; i++) { const k = 2 + Math.floor(Math.pow(r(), 1.5) * 30), a = r.gauss() * 0.75, kx = Math.round(Math.cos(a) * k), kz = Math.round(Math.sin(a) * k), m = Math.hypot(kx, kz) || 1; W.push([kx || 1, kz, Math.pow(m, -1.05), r() * TAU]); }
  const f = new Float32Array(n * n * 2); let mx = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let sx = 0, sz = 0; for (const [kx, kz, a, p] of W) { const c = Math.cos((i * kx + j * kz) / n * TAU + p) * a; sx += c * kx; sz += c * kz; } const k = (j * n + i) * 2; f[k] = sx; f[k + 1] = sz; mx = Math.max(mx, Math.abs(sx), Math.abs(sz)); }
  const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = 128 + f[i * 2] / mx * 127; d[i * 4 + 1] = 128 + f[i * 2 + 1] / mx * 127; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export const RIPPLES = 12;
const VS = `varying vec3 vW; varying vec4 vR; uniform mat4 uReflM; void main(){ vW=position; vR=uReflM*vec4(position,1.0); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`;
const WAVES = /* glsl */`
uniform sampler2D tWave; uniform vec4 uRip[${RIPPLES}];
vec2 sl(vec2 p){ return texture(tWave,p).rg*2.0-1.00392; }
float ring(vec2 p, float t, float sc, out vec2 g){ vec2 c=floor(p*sc), f=fract(p*sc); float h=h21(c); float a=fract(t*(.9+h*.35)+h*7.0); vec2 o=vec2(h21(c+7.7),h21(c+3.3))*.6+.2; vec2 d=f-o; float r=length(d)+1e-4; float w=sin((r-a*.42)*70.0)*smoothstep(.06,.0,abs(r-a*.42))*(1.0-a)*(1.0-a); g=d/r*w; return w; }
vec2 slope(vec2 p, float dist, float fetch){
  float t=uTime, wd=uWind.z; vec2 w=uWind.xy; float paws=texture(tNoise,(p-w*uWind.w*.8)*.0061).r; float amp=(.010+.16*wd*smoothstep(.28,.72,paws+wd*.35)+.05*wd*wd)*mix(.35,1.0,fetch); mat2 R=mat2(w.x,w.y,-w.y,w.x); vec2 q=p*R;
  vec2 s=sl(q*.055-vec2(t*.030,0))*1.0+sl(q*.131*mat2(.94,.34,-.34,.94)-vec2(t*.052,t*.01))*.8+sl(q*.41*mat2(.86,-.5,.5,.86)-vec2(t*.115,-t*.03))*.6*smoothstep(60.0,15.0,dist); s=R*s*amp;
  for(int i=0;i<${RIPPLES};i++){ vec4 r=uRip[i]; if(r.w<=0.0) continue; vec2 d=p-r.xy; float l=length(d)+1e-3, R0=r.z*.75; float e=exp(-pow((l-R0)*(3.2-min(r.z,2.0)),2.0))*r.w*exp(-r.z*.85); s+=d/l*sin((l-R0)*15.0)*e*.35; }
  if(uRain>.01&&dist<34.0){ vec2 g; vec2 a=vec2(0.0); ring(p,t,1.7,g); a+=g; ring(p+3.7,t+.37,2.6,g); a+=g; ring(p*mat2(.8,.6,-.6,.8),t+.71,3.7,g); a+=g; s+=a*(.25+uRain)*1.05*smoothstep(34.0,8.0,dist); }
  return s; }
`;
const FS = HGLSL + WAVES + /* glsl */`
varying vec3 vW; varying vec4 vR; uniform sampler2D tRefl; uniform vec3 uAbs, uSct; uniform vec4 uIce; /* cover 0..1, snow on it, thickness m, - */
vec3 crack(vec2 p){ vec4 a=texture(tNoise,p*.013), b=texture(tNoise,p*.047+.3); float l1=smoothstep(.030,.0,abs(a.r-.5)), l2=smoothstep(.024,.0,abs(b.r-.5))*.6, l3=smoothstep(.02,.0,abs(texture(tNoise,p*.11+.7).g-.5))*.35; return vec3(max(l1,max(l2,l3)),a.g,b.g); }
void main(){
  float dep=vW.y-landH(vW.xz); vec3 V=uCam-vW; float dist=length(V); V/=dist; float fetch=smoothstep(.3,3.5,dep); vec2 s=slope(vW.xz,dist,fetch); vec3 n=normalize(vec3(-s.x,1.0,-s.y)); if(!gl_FrontFacing) n=-n;
  float nv=sat(dot(n,V)); float F=.02+.98*pow(1.0-max(nv,.02),5.0); vec2 ruv=vR.xy/vR.w; vec2 off=n.xz*vec2(.9,1.3)*min(1.0,9.0/dist+.16); vec3 vr=(viewMatrix*vec4(n.x,0.0,n.z,0.0)).xyz; ruv+=vec2(vr.x,-abs(vr.y)*.6+vr.z*.9)*(.16+.35*uWind.z)*smoothstep(0.0,.5,dep+.05); float lod=clamp(uWind.z*2.6+log2(1.0+dist*.012),0.0,3.6);
  vec3 R=textureLod(tRefl,clamp(ruv,vec2(.002),vec2(.998)),lod).rgb/max(uExposure,1e-6);
  #ifdef NOREFL
  R=skyAt(reflect(-V,n));
  #endif
  vec3 T=exp(-max(dep,0.0)/max(nv*.7+.3,.3)*uAbs); vec3 am=ambient(vec3(0,1,0)); float cs=cloudShade(vW); float can=texture(tMapN,mapUV(vW.xz)).b; float sun=sunVis(vW,vec3(0,1,0),can)*cs;
  vec3 scat=(am*.9+uSunCol*sun*sat(uSunDir.y)*.75)*uSct; vec3 body=scat*(1.0-T); float a=1.0-(1.0-F)*dot(T,vec3(.4,.4,.2)); vec3 c=R*F+body*(1.0-F);
  if(!gl_FrontFacing){ /* from below: a bright window overhead, a dark mirror beyond it */ float s2=1.777*(1.0-nv*nv); vec3 rd=refract(-V,n,1.333); vec3 deep=(am*.9+uSunCol*sun*.5)*uSct; vec3 up=skyAt(normalize(vec3(rd.x,max(rd.y,.03),rd.z)))*exp(-uAbs*.7)*(1.0-uIce.x*.86); gl_FragColor=vec4(outc(mix(deep,up,smoothstep(1.0,.72,s2)),vW,1.0).rgb,1.0); return; }
  vec3 L=uSunDir; vec3 H=normalize(L+V); vec3 ns=normalize(vec3(-s.x*1.25,1.0,-s.y*1.25)); float nl=sat(dot(ns,L)), rr=mix(.055,.16,uWind.z)+dist*.0004; float sp=ggx(sat(dot(ns,H)),nv+.05,nl+.02,rr)*(.02+.98*pow(1.0-sat(dot(V,H)),5.0)); c+=uSunCol*sun*sp*nl*PI*.8;
  Surf q; q.alb=vec3(.02); q.n=n; q.rough=.14; q.ao=1.0; q.trans=0.0; q.f0=.02; q.metal=0.0; q.fuzz=0.0; c+=localLight(q,vW,V,vec3(.02+.5*F),vec3(.015))*.8; if(uFlash>.001) c+=vec3(.75,.82,1.0)*uFlash*F*.35;
  float lap=sin(uTime*.9+vW.x*.55+vW.z*.4)*.5+.5; float fl=dep-.012-lap*.020*(.5+uWind.z); float fm=exp(-pow(fl/(.007+.012*uWind.z),2.0))*smoothstep(.34,.72,texture(tNoise,vW.xz*.83+uTime*.010).g)*(.16+uWind.z*.8); fm+=smoothstep(.72,.95,texture(tNoise,(vW.xz-uWind.xy*uWind.w*.9)*.043).r+uWind.z*.22-.12)*smoothstep(.5,.95,uWind.z)*.35*texture(tNoise,vW.xz*.29).g*fetch; c=mix(c,(am+uSunCol*sun*sat(uSunDir.y))*.75,sat(fm)); a=mix(a,1.0,sat(fm));
  float al=smoothstep(-.005,.028,dep); a*=al;
  if(uIce.x>.002){ /* skins over from the shallows outward; bare black ice first, then white with cracks and wind-packed snow */
    float nz=texture(tNoise,vW.xz*.021).r*.6+texture(tNoise,vW.xz*.09).g*.4, edge=smoothstep(uIce.x*1.55+.16,uIce.x*1.55-.02,.42*smoothstep(.0,3.2,dep)+nz*.62+.16); if(edge>.001){
      vec3 k=crack(vW.xz); float old=smoothstep(.05,.30,uIce.z), sn=sat(uIce.y*1.5-.75+k.y*.55+(texture(tNoise,vW.xz*.31+uWind.xy*.0).g-.5)*.5); sn=smoothstep(.20,.62,sn); vec3 nn=normalize(vec3((k.y-.5)*.05,1.0,(k.z-.5)*.05)); Surf q3; q3.alb=mix(mix(vec3(.016,.022,.026),vec3(.20,.27,.30),old),vec3(.52,.60,.64),k.x*(.25+.6*old)); q3.alb=mix(q3.alb,vec3(.80,.84,.90),sn); q3.n=nn; q3.rough=mix(mix(.07,.30,old*.7+k.x*.3),.72,sn); q3.ao=1.0; q3.trans=0.0; q3.f0=mix(.024,.03,sn); q3.metal=0.0; q3.fuzz=0.0;
      float F2=(.02+.98*pow(1.0-max(sat(V.y),.03),5.0))*(1.0-sn)*(1.0-.55*old); vec3 ci=shade(q3,vW,1.0,sun)*(1.0-F2*.7)+R*F2; c=mix(c/max(a,.03),ci,edge); a=mix(a,al,edge); vec4 oi=outc(c,vW,1.0); gl_FragColor=vec4(oi.rgb*a,a); return; } }
  vec4 o=outc(c/max(a,.03),vW,1.0); gl_FragColor=vec4(o.rgb*a,a);
}`;
const FVS = `attribute vec4 aF; varying vec3 vW; varying vec4 vF; void main(){ vW=position; vF=aF; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`;
const FFS = /* glsl */`
uniform sampler2D tWave; uniform vec3 uAbs, uSct; uniform vec4 uIce; varying vec3 vW; varying vec4 vF; /* across -1..1, along metres, fall 0..1, edge depth */
void main(){ vec3 V=uCam-vW; float dist=length(V); V/=dist; float spd=mix(.55,2.6,vF.z); vec2 q=vec2(vF.x*1.1,vF.y); vec2 s=(texture(tWave,q*vec2(.35,.30)-vec2(0,uTime*spd*.30)).rg-.5)+(texture(tWave,q*vec2(.8,.55)+vec2(.3,-uTime*spd*.62)).rg-.5)*.8; s*=mix(.45,1.5,vF.z); vec3 n=normalize(vec3(-s.x,1.0,-s.y));
  float nv=sat(dot(n,V)), F=.02+.98*pow(1.0-max(nv,.03),5.0); float can=texture(tMapN,mapUV(vW.xz)).b; float vis=mix(1.0,.4,can); vec3 am=ambient(vec3(0,1,0))*vis; float sun=sunVis(vW,vec3(0,1,0),can)*cloudShade(vW); vec3 R=mix(am*.35,skyAt(reflect(-V,n))*vis,sat(reflect(-V,n).y*1.6));
  float dep=(1.0-vF.x*vF.x)*.42; vec3 c=R*F+(am+uSunCol*sun*sat(uSunDir.y))*uSct*1.05*(1.0-exp(-dep*2.0)); vec3 H=normalize(uSunDir+V); c+=uSunCol*sun*ggx(sat(dot(n,H)),nv+.05,sat(dot(n,uSunDir))+.02,.12)*.03*PI*sat(dot(n,uSunDir));
  float w=texture(tNoise,vec2(vF.x*.22,vF.y*.11-uTime*spd*.17)).g*.6+texture(tNoise,vec2(vF.x*.5+.3,vF.y*.31-uTime*spd*.40)).g*.4; float foam=smoothstep(.70-vF.z*.42,.92-vF.z*.36,w)*mix(.35,.95,vF.z); foam=max(foam,smoothstep(.80,1.0,abs(vF.x))*smoothstep(.45,.8,w)*.5);
  Surf q2; q2.alb=vec3(mix(.02,.7,foam)); q2.n=n; q2.rough=.2; q2.ao=1.0; q2.trans=0.0; q2.f0=.02; q2.metal=0.0; q2.fuzz=0.0; c=mix(c,(am+uSunCol*sun*sat(uSunDir.y))*.8,foam)+localLight(q2,vW,V,vec3(.05),q2.alb);
  float a=max(foam,1.0-(1.0-F)*exp(-dep*1.5)); a*=smoothstep(1.0,.86,abs(vF.x))*(1.0-vF.w); if(uIce.x>.01){ float ie=smoothstep(0.0,.12,abs(vF.x)-1.02+uIce.x*(.72-vF.z*.45)+(w-.5)*.22); vec3 ci=(am+uSunCol*sun*sat(uSunDir.y))*mix(vec3(.30,.38,.42),vec3(.80,.84,.90),sat(uIce.y*1.4-.1+(w-.5)*.6)); c=mix(c,ci,ie); a=max(a,ie*smoothstep(1.0,.93,abs(vF.x))); } vec4 o=outc(c,vW,1.0); gl_FragColor=vec4(o.rgb*a,a); }`;
export const PM = { transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, side: THREE.DoubleSide };

export class Water {
  constructor(land, T) {
    this.land = land; this.rip = Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 0, 0)); this.ri = 0; const wave = waveTile();
    this.u = { tRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, tWave: { value: wave }, uRip: { value: this.rip }, tH: { value: T.H }, uAbs: v3u(WORLD.look.water.absorb), uSct: v3u(WORLD.look.water.scatter), uIce: this.uIce = { value: new THREE.Vector4(0, 0, 0, 0) } }; this.ice = 0;
    const P = [], I = [], W = land.water, lake = (i, j) => W[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)] === 0, vmap = new Map(); const vert = (x, z) => { const k = x * 4096 + z; let v = vmap.get(k); if (v === undefined) { v = P.length / 3; P.push(x - HALF, 0, z - HALF); vmap.set(k, v); } return v; };
    const quad = (i, j, s) => { const a = vert(i, j), b = vert(i + s, j), c = vert(i, j + s), d = vert(i + s, j + s); I.push(a, c, b, b, c, d); };
    for (let j = 0; j < 1024; j += 8) for (let i = 0; i < 1024; i += 8) { let all = true, any = false; for (let q = 0; q <= 8; q += 1) for (let p = 0; p <= 8; p += 1) { if (lake(i + p, j + q)) any = true; else all = false; } if (all) quad(i, j, 8); else if (any) for (let q = 0; q < 8; q += 2) for (let p = 0; p < 8; p += 2) { let hit = false, bad = 0; for (let b = -1; b <= 3 && !hit; b++) for (let a = -1; a <= 3; a++) if (lake(i + p + a, j + q + b)) { hit = true; break; } for (let b = 0; b <= 2; b++) for (let a = 0; a <= 2; a++) { const k = (j + q + b) * N + i + p + a; if (W[k] < -0.5 && W[k] > -900) bad++; } if (hit && !bad) quad(i + p, j + q, 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeBoundingSphere(); g.computeBoundingBox(); this.box = g.boundingBox;
    const tiles = new Map(); for (let i = 0; i < I.length; i += 3) { const k = I[i] * 3, x = Math.floor(P[k] / 48), z = Math.floor(P[k + 2] / 48), n = x * 64 + z; if (!tiles.has(n)) tiles.set(n, new THREE.Sphere(new THREE.Vector3(x * 48 + 24, 0, z * 48 + 24), 40)); } this.tiles = [...tiles.values()]; this.hid = 0; this.asked = null;
    this.mesh = new THREE.Mesh(g, makeMat({ name: 'lake', vs: VS, fs: FS, uniforms: this.u, ...PM })); this.mesh.renderOrder = 60;
    this.flows = new THREE.Group(); const fm = makeMat({ name: 'creek', vs: FVS, fs: FFS, uniforms: { tWave: { value: wave }, uAbs: this.u.uAbs, uSct: this.u.uSct, uIce: this.uIce }, ...PM, depthWrite: false }); /* clear shallow water must not cut a hole into the lake it runs into */ for (const s of land.streams) if (s.draw) this.flows.add(this.ribbon(s.path, s.draw[0], s.draw[1], fm, s.draw[2], s.draw[3]));
  }
  ribbon(path, w0, w1, mat, end, seep = 0) { /* seep: metres over which it comes out of the sand */ const P = [], F = [], I = [], X = 5; let along = 0; const n = path.length - end; for (let i = 0; i < n; i++) { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], p = path[i]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; if (i) along += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); const out = seep ? clamp(along / seep) : 1, w = (w0 + (w1 - w0) * i / path.length) * (0.12 + 0.88 * out); const fall = clamp((a[2] - b[2]) / l * 1.5 - 0.1); for (let k = 0; k < X; k++) { const s = k / (X - 1) * 2 - 1; P.push(p[0] - tz * s * w, p[2] + 0.015, p[1] + tx * s * w); F.push(s, along, fall, 1 - out); } if (i) for (let k = 0; k < X - 1; k++) { const o = (i - 1) * X + k; I.push(o, o + 1, o + X, o + 1, o + X + 1, o + X); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 4)); g.setIndex(I); const m = new THREE.Mesh(g, mat); m.renderOrder = 59; return m; }
  // Is there any lake to be seen? First by where the camera looks, then by asking the graphics card whether the last look at it left a single dot on the screen: hills and trees hide it more often than not.
  seen(frustum, gl, fr) {
    let near = false; for (const t of this.tiles) if (frustum.intersectsSphere(t)) { near = true; break; } this.gl = gl; this.q ||= gl.createQuery(); this.mesh.visible = near; if (!near) { this.hid = 0; this.away = true; return false; } if (this.away) { this.away = false; this.hid = 0; this.skip = this.asked; }
    if (this.asked && fr % 3 === 0 && gl.getQueryParameter(this.q, gl.QUERY_RESULT_AVAILABLE)) { this.asked = false; if (this.skip) this.skip = false; else this.hid = gl.getQueryParameter(this.q, gl.QUERY_RESULT) ? 0 : this.hid + 1; } if (!this.asked) this.ask = true; return this.hid < 2;
  }
  setIce(m, snow) { this.ice = m; this.uIce.value.set(clamp(m / 0.06), snow, m, 0); } // m = thickness in metres; it bears a person from about 0.1
  ripple(x, z, power = 1) { if (this.ice > 0.03) return; const r = this.rip[this.ri = (this.ri + 1) % RIPPLES]; r.set(x, z, 0, power); }
  update(dt) { for (const r of this.rip) if (r.w > 0) { r.z += dt; if (r.z > 6) r.w = 0; } }
  heightAt(x, z, t, wind) { return Math.sin(t * 1.3 + x * 0.35) * 0.012 * (0.4 + 3 * wind) + Math.sin(t * 2.1 + z * 0.5 + x * 0.2) * 0.008 * (0.4 + 4 * wind); }
}
export function lakeMaskTexture(land) { const n = 128, d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -512 + (i + 0.5) * 8, z = -512 + (j + 0.5) * 8, s = land.shoreDist(x, z), h = land.height(x, z); const m = Math.max(smooth(42, -14, s), smooth(1.2, 0.2, h) * 0.9, POI.meadow ? smooth(90, 30, Math.hypot(x - POI.meadow.x, z - POI.meadow.z)) * 0.75 : 0); const k = (j * n + i) * 4; d[k] = m * 255; d[k + 1] = clamp(Math.max(h, 0) / 64) * 255; d[k + 2] = land.canopy(x, z) * 255; d[k + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

// Water standing in the bottom of a boat. `hull(t, s, inset)` gives its skin, `stations` the cross-sections.
const BVS = `attribute float aD; varying vec3 vW; varying float vD; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vD=aD; gl_Position=projectionMatrix*viewMatrix*w; }`;
const BFS = HGLSL + /* glsl */`uniform sampler2D tWave; varying vec3 vW; varying float vD; void main(){ vec3 V=uCam-vW; float dist=length(V); V/=dist; vec2 s=(texture(tWave,vW.xz*.31+uTime*.021).rg-.5)+(texture(tWave,vW.zx*.67-uTime*.035).rg-.5); vec3 n=normalize(vec3(-s.x*.34,1.0,-s.y*.34)); float nv=sat(dot(n,V)), F=.02+.98*pow(1.0-max(nv,.03),5.0), can=texture(tMapN,mapUV(vW.xz)).b; float sun=sunVis(vW,vec3(0,1,0),can)*cloudShade(vW); vec3 lit=ambient(vec3(0,1,0))+uSunCol*sun*sat(uSunDir.y); vec3 c=skyAt(reflect(-V,n))*F+lit*vec3(.062,.058,.036)*(1.0-exp(-vD*26.0)); Surf q; q.alb=vec3(.02); q.n=n; q.rough=.14; q.ao=1.0; q.trans=0.0; q.f0=.02; q.metal=0.0; q.fuzz=0.0; c+=localLight(q,vW,V,vec3(.02+.5*F),vec3(.015)); float a=(1.0-(1.0-F)*exp(-vD*26.0))*smoothstep(0.0,.010,vD); vec4 o=outc(c,vW,1.0); gl_FragColor=vec4(o.rgb*a,a); }`;
export class Bilge {
  constructor(parent, hull, stations, wave) {
    this.hull = hull; this.T = stations.map((t) => t * 0.97); const n = stations.length, X = 5; this.X = X; this.pos = new THREE.BufferAttribute(new Float32Array(n * X * 3), 3); this.dep = new THREE.BufferAttribute(new Float32Array(n * X), 1); const I = []; for (let i = 0; i + 1 < n; i++) for (let k = 0; k + 1 < X; k++) { const o = i * X + k; I.push(o, o + X, o + 1, o + 1, o + X, o + X + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', this.pos); g.setAttribute('aD', this.dep); g.setIndex(I); this.mesh = new THREE.Mesh(g, makeMat({ name: 'bilge', vs: BVS, fs: BFS, uniforms: { tWave: { value: wave } }, ...PM })); this.mesh.renderOrder = 57; this.mesh.frustumCulled = false; this.mesh.userData.nolink = true; this.mesh.visible = false; this.at = -1; parent.add(this.mesh);
  }
  set(fill) { // 0 dry .. 1 awash
    this.mesh.visible = fill > 0.02; if (!this.mesh.visible || Math.abs(fill - this.at) < 0.008) return; this.at = fill; const y = -0.098 + 0.19 * Math.pow(Math.min(1, fill), 0.8), P = this.pos.array, D = this.dep.array, X = this.X; this.T.forEach((t, i) => { const low = this.hull(t, 1e-4, 0.014); let a = 0, b = 1; const top = this.hull(t, 1, 0.014); if (low.y < y) { if (top.y < y) a = 1; else for (let q = 0; q < 12; q++) { const m = (a + b) / 2; if (this.hull(t, m, 0.014).y < y) a = m; else b = m; } } const e = low.y < y ? this.hull(t, Math.max(a, 1e-4), 0.014) : low; for (let k = 0; k < X; k++) { const u = k / (X - 1) * 2 - 1, j = i * X + k; P[j * 3] = Math.abs(e.x) * u; P[j * 3 + 1] = y; P[j * 3 + 2] = e.z; D[j] = Math.max(0, y - low.y) * (1 - Math.pow(Math.abs(u), 2.4)); } }); this.pos.needsUpdate = this.dep.needsUpdate = true;
  }
}
