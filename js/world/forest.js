// Draws the forest: two geometry levels near you, view-dependent billboards beyond, all swaying in the same wind.
import * as THREE from '../../vendor/three.module.js';
import { makeMat, makeDepth, eq, COMMON, WIND, U, setG } from '../render/globals.js';
import { propMat, InstSet } from '../render/props.js';
import { sheetToArray } from '../render/arrays.js';
import { LIGHT, CARD } from '../device.js';
import { growAll } from './treegen.js';
import { TREES } from './land.js';
import { W } from './worlds/index.js';
import { clamp, hash2, lerp, mulberry, smooth, TAU } from '../util.js';

const XF = /* glsl */`
attribute vec4 iA, iB, aP; attribute vec3 iC;
#define uH iC.z
varying vec3 vW, vN; varying vec2 vUv; varying vec4 vP; varying vec3 vI; flat varying float vL; flat varying float vCut; varying float vM; invariant gl_Position;
void main(){ float s=iA.w; vCut=iB.w; vM=position.y*s;
  #ifdef LEAF
  if(vCut<0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); vW=iA.xyz; vN=vec3(0.0,1.0,0.0); vP=vec4(0.0); vI=vec3(0.0); vUv=vec2(0.0); vL=0.0; return; }
  #endif
  float hn=sat(position.y/uH); vec3 p=position*s, n=normal; float c=cos(iB.x), q=sin(iB.x); p.xz=vec2(c*p.x+q*p.z,-q*p.x+c*p.z); n.xz=vec2(c*n.x+q*n.z,-q*n.x+c*n.z);
  #ifdef LEAF
  if(aP.z>=.5&&(aP.z-.505)*2.0<uLeafFall) p*=0.0;
  #endif
  float la=length(iC.xy); if(la>.0005){ vec3 k=vec3(iC.y,0.0,-iC.x)/la; float ca=cos(la), sa=sin(la); p=p*ca+cross(k,p)*sa+k*dot(k,p)*(1.0-ca); n=n*ca+cross(k,n)*sa+k*dot(k,n)*(1.0-ca); }
  vec3 w=iA.xyz+p; if(la<.6) w+=windBend(w,iA.xyz,hn*min(1.0,uH*s/11.0),aP.y*min(1.6,.6+s*.4),fract(aP.z*2.0),aP.w*step(.001,aP.y));
  vW=w; vN=n; vP=vec4(aP.x,iB.y,iB.z,step(.5,aP.z)); float can=textureLod(tMapN,mapUV(iA.xz),1.0).b; vI=vec3(can*(1.0-hn*.92),hn,fract(aP.z*2.0));
  #ifdef LEAF
  vUv=uv; vL=0.0;
  #else
  vL=floor(uv.x/16.0+.001); vUv=vec2(uv.x-vL*16.0,uv.y*s); vL=min(vL,5.0);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); }`;
const CUT = `flat varying float vCut; varying float vM; void cutLeaf(vec3 i){ if(vCut>0.0&&vCut<2.0&&i.y<vCut+(i.z-.5)*min(.11,vCut*.4)) discard; }
void cutBark(float hn,vec3 n){ if(vCut==0.0) return; if(vCut<0.0){ if(hn>-vCut) discard; } else if(vCut<2.0){ if(hn<vCut) discard; } else { float st=floor(vCut-2.0), d=abs(atan(n.x,n.z)-fract(vCut)*6.2831853); d=min(d,6.2831853-d); float a=.45+.30*st, q=1.0-d*d/(a*a); if(abs(vM-.5)<(.030+.026*st)*q) discard; } }
`;
const FADE = `void lodFade(float f){ float r=dith(); if(f>=0.0){ if(r>=f) discard; } else if(r<-f) discard; }`;
const LEAF_FS = CUT + FADE + /* glsl */`
uniform sampler2D tCard, tCardN; uniform float uUp; varying vec3 vW, vN; varying vec2 vUv; varying vec4 vP; varying vec3 vI;
void main(){ cutLeaf(vI); vec4 t=texture(tCard,vUv);
  #ifndef EQ
  vec2 px=vUv*${CARD}; vec2 dx=dFdx(px), dy=dFdy(px); float mip=max(0.0,.5*log2(max(dot(dx,dx),dot(dy,dy)))); vec3 gn=normalize(cross(dFdx(vW),dFdy(vW))); float a=t.a*(1.0+mip*.24)*smoothstep(.05,.30,abs(dot(gn,normalize(uCam-vW)))); if(vP.y!=1.0) lodFade(vP.y);
  #ifdef NEAR
  float eq=(texture(tNoise,vUv*vec2(52.0,26.0)).g-.5)*.9, eye=smoothstep(.86,.95,distance(vW,uCam)+eq)*clearView(vW,eq*.6); /* boughs against your face thin out needle by needle */
  #else
  const float eye=1.0;
  #endif
  #if A2C
  a=clamp((a-.45)/max(fwidth(a),.0001)+.5,0.0,1.0)*eye; if(a<.03) discard;
  #else
  if(a<.45||dith()>=eye) discard;
  #endif
  #ifdef PRE
  gl_FragColor=vec4(0.0,0.0,0.0,a); return;
  #endif
  #else
  float a=1.0;
  #endif
  vec4 tn=texture(tCardN,vUv); vec3 n=normalize(vN);
  #ifdef NEAR
  n=perturb(n,vW,vUv,(tn.rg*2.0-1.0)*vec2(1.0,uUp),.75); // uUp: which way green points in this sheet's relief
  #endif
  float hard=step(.5,vP.w); Surf s; s.alb=t.rgb*mix(vec3(.80,.86,.84),vec3(1.16,1.07,.94),vP.z)*mix(vec3(1.34,1.16,.84),vec3(1.0),hard); s.n=n; s.rough=mix(.62,.55,hard); s.ao=vP.x; s.trans=tn.b*mix(.55,1.0,hard); s.f0=.035; s.metal=0.0; s.fuzz=0.0; float vis=mix(1.0,.36,vI.x); vec3 a0=s.alb; float t0=s.trans; weather(s,n.y*.8+vI.y*.25,mix(.45,1.0,1.0-vI.x),.35); if(uSnow>.01){ float nn=texture(tNoise,vW.xz*.47+vW.yy*vec2(.39,.31)).g, keep=1.0-smoothstep(-.10,.80,n.y*.9+(nn-.5)*1.9); s.alb=mix(s.alb,a0*.92,keep*.92); s.trans=mix(s.trans,t0,keep); }
  float sun=sunVis(vW,n,vI.x)*cloudShade(vW)*mix(.55,1.0,vP.x); vec3 c=shade(s,vW,vis,sun); gl_FragColor=outc(c,vW,a); }`;
const BARK_FS = CUT + FADE + /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray tBC, tBN; uniform float uMoss; varying vec3 vW, vN; varying vec2 vUv; varying vec4 vP; varying vec3 vI; flat varying float vL;
void main(){ cutBark(vI.y,vN); if(vP.y!=1.0) lodFade(vP.y); vec4 t=texture(tBC,vec3(vUv,vL)), q=texture(tBN,vec3(vUv,vL)); vec3 n=normalize(vN);
  #ifdef NEAR
  n=perturb(n,vW,vUv,(q.rg*2.0-1.0)*vec2(1.0,-1.0),1.2); // scanned: green points up the picture
  #endif
  Surf s; s.alb=t.rgb*mix(.85,1.12,vP.z); s.n=n; s.rough=clamp(q.b,.45,1.0); s.ao=vP.x; s.trans=0.0; s.f0=.03; s.metal=0.0; s.fuzz=0.0;
  float ms=texture(tNoise,vec2(atan(vN.z,vN.x)*.16,vW.y*.12)+vW.xz*.05).g; float moss=smoothstep(.50,.78,ms+(-vN.z)*.13+.22*vI.x-.30*smoothstep(.0,.16,vI.y))*(vL==3.0||vL==4.0?.25:.75); s.alb=mix(s.alb,vec3(.050,.066,.018)*(.6+.9*q.b),moss*uMoss);
  float drift=(1.0-uSnow)*.0+uSnow*smoothstep(.62,.98,dot(n,-vec3(uWind.x,-.2,uWind.y))*.8+ms*.45); weather(s,n.y,mix(.4,1.0,1.0-vI.x),.85); s.alb=mix(s.alb,vec3(.78,.82,.88),drift*.75*step(.01,uSnow));
  float vis=mix(1.0,.34,vI.x); float sun=sunVis(vW,n,vI.x)*cloudShade(vW); vec3 c=shade(s,vW,vis,sun); gl_FragColor=outc(c,vW,1.0); }`;
const LEAF_DEPTH = CUT + `uniform sampler2D tCard; varying vec2 vUv; varying vec3 vI; void main(){ cutLeaf(vI); vec2 px=vUv*${CARD}; vec2 dx=dFdx(px), dy=dFdy(px); float mip=max(0.0,.5*log2(max(dot(dx,dx),dot(dy,dy)))); if(texture(tCard,vUv).a*(1.0+mip*.2)<.42) discard; gl_FragColor=vec4(1.0); }`;
const BAKE_VS = `attribute vec4 aP; uniform mat3 uRot; varying vec3 vN; varying vec2 vUv; varying vec4 vP; flat varying float vL; void main(){ vN=normal; vP=aP;
 #ifdef LEAF
 vUv=uv; vL=0.0;
 #else
 vL=min(floor(uv.x/16.0+.001),5.0); vUv=vec2(uv.x-floor(uv.x/16.0+.001)*16.0,uv.y);
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`;
const BAKE_FS = `precision highp sampler2DArray; uniform sampler2D tCard,tCardN; uniform sampler2DArray tBC; uniform float uMode; varying vec3 vN; varying vec2 vUv; varying vec4 vP; flat varying float vL; void main(){
 #ifdef LEAF
 vec4 t=texture(tCard,vUv,-1.0); if(t.a<.42) discard; vec3 alb=t.rgb*(vP.z>=.5?vec3(1.0):vec3(1.34,1.16,.84));
 #else
 vec3 alb=texture(tBC,vec3(vUv,vL)).rgb;
 #endif
 if(uMode<.5) gl_FragColor=vec4(alb,1.0); else gl_FragColor=vec4(normalize(vN)*.5+.5,vP.x); }`;
const PACK = 16, LEVELS = 5; // far trees are drawn in packs of neighbours; each picture is cut out along five levels, because empty corners cost as much as leaves
const IMP_VS = /* glsl */`
attribute float aC; uniform highp sampler2D tTr; uniform vec4 uTy[20], uHu[40]; uniform vec4 uLod; varying vec3 vW; varying vec2 vC; varying vec4 vQ; flat varying vec4 vK; varying vec3 vI; invariant gl_Position;
void main(){ int id=int(aC+.5)*${PACK}+int(position.z+.5); ivec2 at=ivec2((id&255)*2,id>>8); vec4 iA=texelFetch(tTr,at,0), iB=texelFetch(tTr,at+ivec2(1,0),0); int ty=int(iB.y+.5); vec4 T=uTy[ty]; vec3 c=iA.xyz; float ht=iA.w; vec4 h0=uHu[ty*2], h1=uHu[ty*2+1]; int lv=int(position.y+.5); vec2 corner=lv==0?vec2(h0.w,0.0):lv==1?vec2(h1.x,h0.x):lv==2?vec2(h1.y,h0.y):lv==3?vec2(h1.z,h0.z):vec2(h1.w,1.0); corner.x=.5+(position.x-.5)*corner.x;
  #ifdef SUNFACE
  vec3 v=uSunDir*1000.0;
  #else
  vec3 v=uCam-c;
  #endif
  float d=length(v.xz); vec2 f=v.xz/max(d,.01); vec3 rt=vec3(f.y,0.0,-f.x); float fade=1.0;
  #if !defined(SUNFACE) && !defined(REFL)
  if(iB.w<-.5||iB.w>1.5){ fade=clamp((uLod.x-abs(iB.w)+10.0)/uLod.y,0.0,1.0); if(iB.w<0.0) fade=1.0-fade; } /* iB.w: 0 = shown, 1 = tree is gone, 10+t = appearing since t, -10-t = giving way to the mesh since t */
  #endif
  if((iB.w>.5&&iB.w<1.5)||fade<=0.0||ht<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); vW=c; vC=vec2(0.0); vQ=vec4(0.0); vK=vec4(0.0); vI=vec3(0.0); return; }
  vec2 q=corner; float hn=q.y; vec3 w=c+rt*((q.x*2.0-1.0)*T.x*ht)+vec3(0.0,mix(T.y,T.z,q.y)*ht,0.0); w+=windBend(w,c,hn*min(1.0,ht/11.0),0.0,.3,0.0); vW=w; vC=q;
  float a=(atan(f.x,f.y)-iB.x)/6.2831853*8.0; a=mod(a+16.0,8.0); float k0=floor(a), w1=a-k0; float k1=mod(k0+1.0,8.0); vK=vec4(float((ty%4)*8)+k0,float((ty%4)*8)+k1,float(ty/4),fade); vQ=vec4(w1,iB.x,iB.z,T.w); float can=textureLod(tMapN,mapUV(c.xz),1.0).b; if(max(abs(c.x),abs(c.z))>511.0) can=.7; vI=vec3(can,hn,T.x*ht);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); }`;
const IMP_FS = FADE + /* glsl */`
uniform sampler2D tIC, tIN; uniform vec2 uAt; varying vec3 vW; varying vec2 vC; varying vec4 vQ; flat varying vec4 vK; varying vec3 vI;
vec2 cell(float k){ vec2 q=clamp(vC,.004,.996); return vec2((k+q.x)*uAt.x,(vK.z+q.y)*uAt.y); }
void main(){ vec2 u0=cell(vK.x), u1=cell(vK.y); float wb=smoothstep(.25,.75,vQ.x); vec4 t=mix(texture(tIC,u0),texture(tIC,u1),wb); float mx=max(t.r,max(t.g,t.b)), lf=step(.5,vQ.w)*smoothstep(.36,.60,(mx-min(t.r,min(t.g,t.b)))/max(mx,.002))*uLeafFall; /* a crown that has dropped its leaves is a haze of twigs */
  #ifndef EQ
  vec2 px=vC*vec2(128.0,256.0); vec2 dx=dFdx(px), dy=dFdy(px); float mip=max(0.0,.5*log2(max(dot(dx,dx),dot(dy,dy)))); float thin=1.0-lf*mix(.62,.30,smoothstep(1.5,4.0,mip))*(.7+.6*texture(tNoise,vC*vec2(5.0,9.0)+vQ.zz).g); float a=t.a*thin*(1.0+mip*.30);
  if(vK.w<1.0){ if(dith()<1.0-vK.w) discard; }
  #if A2C
  a=clamp((a-.42)/max(fwidth(a),.0001)+.5,0.0,1.0)*(1.0-.58*lf); if(a<.03) discard;
  #else
  if(a<.42||dith()<.52*lf) discard;
  #endif
  #ifdef PRE
  gl_FragColor=vec4(0.0,0.0,0.0,a); return;
  #endif
  #else
  float a=1.0;
  #endif
  vec4 nn=mix(texture(tIN,u0),texture(tIN,u1),wb)/max(t.a,.03); vec3 l=normalize(nn.rgb*2.0-1.0+1e-4); float c0=cos(vQ.y), s0=sin(vQ.y); vec3 n=vec3(c0*l.x+s0*l.z,l.y,-s0*l.x+c0*l.z); Surf s; s.alb=t.rgb/max(t.a,.03)*mix(vec3(.80,.86,.84),vec3(1.16,1.07,.94),vQ.z); s.alb=mix(s.alb,vec3(.105,.088,.074)*(.6+.8*nn.a),lf); snowK=mix(.62,.26,lf); s.n=n; s.rough=.8; s.ao=nn.a; s.trans=vQ.w; s.f0=.03; s.metal=0.0; s.fuzz=0.0; float ca=vI.x*(1.0-vI.y*.92), vis=mix(1.0,.36,ca); weather(s,n.y*.8+vI.y*.25,mix(.45,1.0,1.0-ca),.35);
  vec3 wp=vW+uSunDir*vI.z*.9+n*vI.z*.4; float sun=sunVis(wp,n,ca)*cloudShade(vW)*mix(.5,1.0,nn.a); vec3 c=shade(s,vW,vis,sun); gl_FragColor=outc(c,vW,a); }`;
const IMP_DEPTH = `uniform sampler2D tIC; uniform vec2 uAt; varying vec2 vC; varying vec4 vQ; flat varying vec4 vK; varying vec3 vI; void main(){ vec2 q=clamp(vC,.004,.996); vec2 u=vec2(((vQ.x<.5?vK.x:vK.y)+q.x)*uAt.x,(vK.z+q.y)*uAt.y); if(texture(tIC,u).a<.42) discard; gl_FragColor=vec4(1.0); }`;

const BLEND = 0.45; // seconds a tree takes to change its level of detail
const UP = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _k = new THREE.Vector3(), _u = new THREE.Vector3(), _sp = new THREE.Sphere();
function ringTex() { // the end of a log: rings, heart, a few cracks, bark round the edge
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = mulberry(31), H = N / 2; g.fillStyle = '#41352a'; g.fillRect(0, 0, N, N); const ring = (q, o, s, w) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, k = q * H * (1 + 0.018 * Math.sin(a * 3 + q * 4) + 0.012 * Math.sin(a * 7 + 2)) + o; g.lineTo(H + 3 + Math.cos(a) * k, H - 2 + Math.sin(a) * k); } if (w) { g.lineWidth = w; g.strokeStyle = s; g.stroke(); } else { g.fillStyle = s; g.fill(); } }; ring(0.90, 0, '#c39a63'); ring(0.86, 0, '#cfa973'); ring(0.52, 0, '#bf9159'); ring(0.36, 0, '#a97a47'); for (let q = 0.05; q < 0.88; q += 0.022 + r() * 0.026) ring(q, 0, `rgba(${86 + r() * 20 | 0},${52 + r() * 14 | 0},24,${0.22 + r() * 0.3})`, 0.8 + r() * 1.1);
  for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * 0.6 * H, l = 16 + r() * 50, t = r() * TAU; g.save(); g.translate(H + Math.cos(a) * d, H + Math.sin(a) * d); g.rotate(t); g.fillStyle = r() < 0.5 ? 'rgba(255,232,190,.10)' : 'rgba(60,34,14,.10)'; g.fillRect(-l / 2, -5 - r() * 9, l, 8 + r() * 16); g.restore(); } g.strokeStyle = 'rgba(48,28,14,.75)'; for (let i = 0; i < 5; i++) { const a = r() * TAU, l = (0.3 + r() * 0.5) * H; g.lineWidth = 1 + r() * 1.3; g.beginPath(); g.moveTo(H + 3, H - 2); g.lineTo(H + Math.cos(a) * l * 0.5 + 3, H + Math.sin(a) * l * 0.5); g.lineTo(H + Math.cos(a + 0.08) * l, H + Math.sin(a + 0.08) * l); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function faceGeo() { // what an axe leaves: a blunt, faceted point; radius one
  const r = mulberry(12), S = 14, R = [[1.05, -0.05], [0.92, 0.03], [0.52, 0.17], [0, 0.25]], P = [], U = [], I = []; for (let j = 0; j < 4; j++) for (let i = 0; i <= S; i++) { const a = (i % S) / S * TAU, k = R[j][0] * (j === 1 || j === 2 ? 1 + 0.10 * Math.sin(i * 2.7 + j) : 1), x = Math.cos(a) * k, z = Math.sin(a) * k; P.push(x, R[j][1] + (j === 1 || j === 2 ? 0.05 * Math.sin(i * 4.1 + j * 2) : 0), z); U.push(0.5 + x * 0.47, 0.5 + z * 0.47); } for (let j = 0; j < 3; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } void r; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

// where a place lies along a curve that visits every part of a square without jumping: neighbours on the curve are neighbours on the ground
function hilbert(x, y) { let d = 0; x = clamp(Math.floor(x), 0, 127); y = clamp(Math.floor(y), 0, 127); for (let s = 64; s > 0; s >>= 1) { const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0; d += s * s * ((3 * rx) ^ ry); if (!ry) { if (rx) { x = 127 - x; y = 127 - y; } [x, y] = [y, x]; } } return d; }
// the slimmest outline of five levels that still holds the whole tree, from whichever side it is seen: three heights in between and five widths
function hull(m) {
  const N = 24, f = new Float32Array(N), y0 = m.y0 * m.H, dy = (m.y1 - m.y0) * m.H / N, R = m.hw * m.H; for (const g of [m.lod0.bark, m.lod0.leaf]) { const p = g.attributes.position.array, I = g.index.array; for (let i = 0; i < I.length; i++) { const a = I[i] * 3, b = I[i % 3 === 2 ? i - 2 : i + 1] * 3; let u = (p[a + 1] - y0) / dy, v = (p[b + 1] - y0) / dy, A = Math.hypot(p[a], p[a + 2]), B = Math.hypot(p[b], p[b + 2]); if (u > v) { [u, v] = [v, u]; [A, B] = [B, A]; } for (let k = Math.max(0, Math.floor(u)); k <= Math.min(N - 1, Math.floor(v)); k++) { const s = v - u > 1e-6 ? clamp((k - u) / (v - u)) : 0, t = v - u > 1e-6 ? clamp((k + 1 - u) / (v - u)) : 1; f[k] = Math.max(f[k], A + (B - A) * s, A + (B - A) * t); } } } for (let k = 0; k < N; k++) f[k] = Math.min(1, f[k] / R * 1.02 + 0.012);
  let best = 1e9, out = null; const L = [0, 0, 0, 0, N], w = [0, 0, 0, 0, 0]; for (L[1] = 1; L[1] < N - 2; L[1]++) for (L[2] = L[1] + 1; L[2] < N - 1; L[2]++) for (L[3] = L[2] + 1; L[3] < N; L[3]++) { for (let i = 0; i < 5; i++) w[i] = Math.max(L[i] < N ? f[L[i]] : 0, L[i] > 0 ? f[L[i] - 1] : 0); let area = 0; for (let i = 0; i < 4; i++) { const n = L[i + 1] - L[i]; for (let k = L[i]; k < L[i + 1]; k++) for (let e = 0; e < 2; e++) { const t = (k + e - L[i]) / n, q = f[k] - (w[i] * (1 - t) + w[i + 1] * t); if (q > 0) { w[i] += q; w[i + 1] += q; } } } for (let i = 0; i < 4; i++) area += (w[i] + w[i + 1]) * (L[i + 1] - L[i]); if (area < best) { best = area; out = [L[1] / N, L[2] / N, L[3] / N, ...w.map((q) => Math.min(1, q))]; } }
  return [new THREE.Vector4(out[0], out[1], out[2], out[3]), new THREE.Vector4(out[4], out[5], out[6], out[7])];
}
// The two upright planes that hold everything a camera sees, as normals pointing inwards; null when it looks so steeply that every direction is in view.
const _w = [0, 0, 0, 0];
export function wedge(e, th, tv) {
  const fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz); if (l < 0.2) return null; const cx = fx / l, cz = fz / l; let s = 0; for (const [a, b] of [[th, tv], [-th, tv], [th, -tv], [-th, -tv]]) { const x = e[0] * a + e[4] * b - e[8], z = e[2] * a + e[6] * b - e[10], f = x * cx + z * cz, q = Math.abs(z * cx - x * cz); if (f < 0.09 * q) return null; s = Math.max(s, q / f); }
  const n = Math.hypot(1, s), c = s / n, d = 1 / n; _w[0] = cx * c - cz * d; _w[1] = cz * c + cx * d; _w[2] = cx * c + cz * d; _w[3] = cz * c - cx * d; return _w;
}

export class Forest {
  constructor(P, assets, land) {
    this.P = P; this.land = land; const r = P.r; this.models = growAll(TREES); const card = assets.tex.cards_c, cardN = assets.tex.cards_n; const bu = { tC: { value: assets.tex.bark_c }, tN: { value: assets.tex.bark_n } };
    const BC = this.BC = sheetToArray(r, { cols: 3, rows: 2, count: 6, size: 1024, srgb: true, uniforms: bu, grade: W.look.bark, fs: `uniform sampler2D tC; void main(){ gl_FragColor=vec4(grd(texture(tC,at(vUv)).rgb),1.0); }` }), BN = this.BN = sheetToArray(r, { cols: 3, rows: 2, count: 6, size: 1024, uniforms: bu, fs: `uniform sampler2D tN; void main(){ gl_FragColor=vec4(texture(tN,at(vUv)).rgb,1.0); }` });
    const lu = { tCard: { value: card }, tCardN: { value: cardN }, uUp: { value: W.look.cards === 'cards_au' ? 1 : -1 } }, bk = { tBC: { value: BC }, tBN: { value: BN }, uMoss: { value: W.look.moss ?? 1 } }; this.bake(r, { ...lu, ...bk });
    const lm = (near, d) => makeMat({ name: 'leaf' + near, vs: WIND + XF, fs: LEAF_FS, uniforms: lu, defines: { LEAF: 1, ...(near ? { NEAR: 1 } : {}), ...d }, side: THREE.DoubleSide, cutout: true }), pre = (m) => { m.colorWrite = false; return m; };
    const mk = (near) => ({ leaf: eq(lm(near, {})), pre: pre(lm(near, { PRE: 1 })), bark: makeMat({ name: 'bark' + near, vs: WIND + XF, fs: BARK_FS, uniforms: bk, defines: near ? { NEAR: 1 } : {}, side: near ? THREE.DoubleSide : THREE.BackSide }) }); // tube() winds inward, so the outside of a trunk is its back face
    const mats = [mk(1), mk(0), { leaf: makeDepth({ name: 'leafD', vs: WIND + XF, fs: LEAF_DEPTH, uniforms: lu, defines: { LEAF: 1 }, side: THREE.DoubleSide }), bark: makeDepth({ name: 'barkD', vs: WIND + XF, fs: CUT + 'varying vec3 vI, vN; void main(){ cutBark(vI.y,vN); gl_FragColor=vec4(1.0); }' }) }]; // one set for all kinds of tree, so that going from one kind to the next costs next to nothing
    this.sets = [[], [], []]; const CAP = [40, 420, 460]; // near, mid, shadow
    this.models.forEach((m) => { for (let l = 0; l < 3; l++) { const n = CAP[l], D = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 11), 11), A = new THREE.InterleavedBufferAttribute(D, 4, 0), B = new THREE.InterleavedBufferAttribute(D, 4, 4), C = new THREE.InterleavedBufferAttribute(D, 3, 8); D.setUsage(THREE.DynamicDrawUsage); const set = { D, H: m.H, n: 0, cap: n, geos: [], meshes: [] }; for (const part of l < 2 ? ['bark', 'leaf', 'pre'] : ['bark', 'leaf']) { const src = m[l === 0 ? 'lod0' : 'lod1'][part === 'pre' ? 'leaf' : part], g = new THREE.InstancedBufferGeometry(); g.setIndex(src.index); for (const k of ['position', 'normal', 'uv', 'aP']) g.setAttribute(k, src.attributes[k]); g.setAttribute('iA', A); g.setAttribute('iB', B); g.setAttribute('iC', C); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3000); const mesh = new THREE.Mesh(g, mats[l][part]); mesh.frustumCulled = false; mesh.renderOrder = part === 'pre' ? -4 + l : l === 0 ? (part === 'bark' ? 2 : 4) : part === 'bark' ? 5 : 6; mesh.visible = false; set.geos.push(g); set.meshes.push(mesh); (l === 2 ? P.shadowScene : P.scene).add(mesh); } this.sets[l].push(set); } });
    this.R0 = 24; this.R1 = 74; this.uLod = { value: new THREE.Vector4(0, BLEND, 0, 0) }; this.fr = 0; this.meshy = []; this.told = []; this.index(); this.impostors(); this.faces = new InstSet(faceGeo(), propMat({ name: 'cut', map: ringTex(), instanced: true, rough: 0.88 }), 220); P.scene.add(this.faces.mesh); this.wood = propMat({ name: 'nick', vertexColors: true, rough: 0.86, double: true });
  }
  bake(r, uni) { // photograph every type from eight sides into one sheet
    const CW = LIGHT ? 96 : 128, CH = CW * 2, cols = 32, rows = 5, mk = (srgb) => new THREE.WebGLRenderTarget(cols * CW, rows * CH, { samples: LIGHT ? 0 : 4, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2 }); this.tIC = mk(true); this.tIN = mk(false); const um = { value: 0 }; const mm = (leaf) => new THREE.ShaderMaterial({ vertexShader: BAKE_VS, fragmentShader: BAKE_FS, uniforms: { ...uni, uMode: um }, defines: leaf ? { LEAF: 1 } : {}, side: THREE.DoubleSide }); const ml = mm(1), mb = mm(0); const s = new THREE.Scene(), a = new THREE.Mesh(undefined, mb), b = new THREE.Mesh(undefined, ml); a.frustumCulled = b.frustumCulled = false; s.add(a, b); const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200); const old = r.getClearColor(new THREE.Color()), oa = r.getClearAlpha(); r.setClearColor(0, 0);
    for (const [k, t] of [this.tIC, this.tIN].entries()) { um.value = k; t.scissorTest = false; t.viewport.set(0, 0, t.width, t.height); r.setRenderTarget(t); r.clear(true, true, false); this.models.forEach((m, i) => { a.geometry = m.lod0.bark; b.geometry = m.lod0.leaf; c.left = -m.hw * m.H; c.right = m.hw * m.H; c.bottom = m.y0 * m.H; c.top = m.y1 * m.H; c.updateProjectionMatrix(); for (let v = 0; v < 8; v++) { const an = v / 8 * Math.PI * 2; c.position.set(Math.sin(an) * 60, 0, Math.cos(an) * 60); c.up.set(0, 1, 0); c.lookAt(0, 0, 0); c.updateMatrixWorld(); const last = i === this.models.length - 1 && v === 7; t.texture.generateMipmaps = last; t.viewport.set(((i % 4) * 8 + v) * CW, (i >> 2) * CH, CW, CH); r.setRenderTarget(t); r.render(s, c); } }); t.viewport.set(0, 0, t.width, t.height); }
    r.setRenderTarget(null); r.setClearColor(old, oa); this.atCell = { value: new THREE.Vector2(1 / cols, 1 / rows) }; this.uTy = { value: this.models.map((m, i) => new THREE.Vector4(m.hw, m.y0, m.y1, TREES[i].leafy ? 0.75 : 0.22)) };
  }
  index() { // 32 m cells
    const T = this.trees = this.land.trees, C = this.cells = Array.from({ length: 1024 }, () => ({ t: [], y0: 1e9, y1: -1e9 })); T.forEach((t, i) => { t.i = i; t.s = t.ht / this.models[t.t].H; t.tint = hash2(t.id, 7); t.lx = t.lean ? Math.sin(t.la) * t.lean : 0; t.lz = t.lean ? Math.cos(t.la) * t.lean : 0; t.gone = t.m = t.q = t.on = false; t.mt = t.qt = t.v = -9; const c = C[(Math.min(31, Math.floor((t.z + 512) / 32))) * 32 + Math.min(31, Math.floor((t.x + 512) / 32))]; c.t.push(t); c.y0 = Math.min(c.y0, t.y); c.y1 = Math.max(c.y1, t.y + t.ht); }); this.box = new THREE.Box3(); this.extra = []; }
  impostors() {
    const land = this.land.trees.slice(), far = this.land.farTrees(), sorted = (L, half) => { for (const t of L) t.h = hilbert((t.x + half) / half * 64, (t.z + half) / half * 64); return L.sort((a, b) => a.h - b.h); }; sorted(land, 512); sorted(far, 1160); const nl = this.packsLand = Math.ceil(land.length / PACK), N = this.packs = nl + Math.ceil(far.length / PACK), rows = Math.ceil(N * PACK / 256), D = this.tab = new Float32Array(rows * 256 * 8);
    this.cx = new Float32Array(N); this.cz = new Float32Array(N); this.cr = new Float32Array(N); const fill = (L, p0) => { for (let i = 0; i < L.length; i++) { const t = L[i], k = t.k = p0 * PACK + i; D.set([t.x, t.y, t.z, t.ht, t.rot, t.t, t.tint ?? hash2(k, 3), 0], k * 8); } for (let i = 0; i < L.length; i += PACK) { const g = L.slice(i, i + PACK), p = p0 + i / PACK, x = g.reduce((a, t) => a + t.x, 0) / g.length, z = g.reduce((a, t) => a + t.z, 0) / g.length; this.cx[p] = x; this.cz[p] = z; this.cr[p] = Math.max(...g.map((t) => Math.hypot(t.x - x, t.z - z) + t.ht * (this.models[t.t].hw + 0.12))); } }; fill(land, 0); fill(far, nl);
    const T = this.tTr = new THREE.DataTexture(D, 512, rows, THREE.RGBAFormat, THREE.FloatType); T.needsUpdate = true; this.dot = new Float32Array(4); const P = [], I = []; for (let t = 0; t < PACK; t++) for (let l = 0; l < LEVELS; l++) { const o = P.length / 3; P.push(0, l, t, 1, l, t); if (l < LEVELS - 1) I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const base = new THREE.BufferGeometry(); base.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(P), 3)); base.setIndex(I); const geo = (n, list) => { const g = new THREE.InstancedBufferGeometry(); g.setIndex(base.index); g.setAttribute('position', base.attributes.position); const a = new THREE.InstancedBufferAttribute(list || new Float32Array(n), 1); if (!list) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aC', a); g.instanceCount = list ? n : 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3000); return g; };
    this.ig = geo(N); this.order = new Uint16Array(N); this.dist = new Uint8Array(N); this.count = new Uint16Array(65); const u = { tIC: { value: this.tIC.texture }, tIN: { value: this.tIN.texture }, uAt: this.atCell, uTy: this.uTy, uHu: { value: this.models.flatMap((m) => hull(m)) }, uLod: this.uLod, tTr: { value: T } };
    const mk = (d, f) => { const m = new THREE.Mesh(this.ig, makeMat({ name: 'imp' + Object.keys(d), vs: WIND + IMP_VS, fs: IMP_FS, uniforms: u, defines: d, side: THREE.DoubleSide, cutout: true })); f?.(m.material); m.frustumCulled = false; m.renderOrder = 14; return m; }; this.imp = mk({}, eq); this.impP = mk({ PRE: 1 }, (q) => { q.colorWrite = false; }); this.impP.renderOrder = 13; this.P.scene.add(this.imp, this.impP); this.impR = mk({ REFL: 1 }); this.P.reflScene.add(this.impR);
    const sm = new THREE.Mesh(geo(nl, Float32Array.from({ length: nl }, (_, i) => i)), makeDepth({ name: 'impD', vs: WIND + IMP_VS, fs: IMP_DEPTH, uniforms: u, defines: { SUNFACE: 1 }, side: THREE.DoubleSide })); sm.frustumCulled = false; this.P.farShadowScene.add(sm); this.impS = sm;
  }
  // Which packs can be seen? The wedge of directions the camera covers, seen from above: the picture in the water needs the same ones. The nearest come first, so that they hide what stands behind them before any work goes into it.
  far(cam) {
    const e = cam.matrixWorld.elements, p = cam.projectionMatrix.elements, th = 1 / p[0], tv = 1 / p[5], w = wedge(e, th, tv), x0 = cam.position.x, z0 = cam.position.z, { cx, cz, cr, order, dist, count, packs: N } = this; count.fill(0); let n = 0;
    for (let i = 0; i < N; i++) { const x = cx[i] - x0, z = cz[i] - z0, r = -cr[i]; if (w && (x * w[0] + z * w[1] < r || x * w[2] + z * w[3] < r)) continue; const d = Math.sqrt(x * x + z * z) + r, b = d <= 0 ? 0 : Math.min(63, d < 256 ? d >> 3 : 32 + ((d - 256) >> 5)); order[n] = i; dist[n++] = b; count[b + 1]++; }
    for (let b = 1; b < 65; b++) count[b] += count[b - 1]; const A = this.ig.attributes.aC, a = A.array; for (let i = 0; i < n; i++) a[count[dist[i]]++] = order[i]; this.ig.instanceCount = n; A.clearUpdateRanges(); A.addUpdateRange(0, n); A.needsUpdate = true; this.farN = n;
  }
  dispose() { this.tTr.dispose(); for (const m of this.models) for (const l of ['lod0', 'lod1']) for (const k of ['bark', 'leaf']) m[l][k].dispose(); for (const s of this.sets.flat()) for (const g of s.geos) g.dispose(); } // the shapes it was all grown from
  setRange(k) { this.R0 = 24 * k; this.R1 = 74 * Math.min(1.35, Math.max(0.55, k)); }
  restore() { this.extra.length = 0; let any = false; this.land.trees.forEach((t) => { if (t.cut) this.nick(t, 0); if (t.gone) { t.gone = t.m = false; t.mt = -9; this.tell(t, 0); any = true; } }); if (any) this.P.farDirty = true; }
  remove(t) { this.nick(t, 0); t.gone = true; this.tell(t, 1); this.P.farDirty = true; }
  // where a trunk is and how thick, y metres above its foot; one entry for every stem
  trunk(e, y) { const s = e.s, la = Math.hypot(e.lx, e.lz); _q.setFromAxisAngle(UP, e.rot); if (la > 5e-4) _q.premultiply(_q2.setFromAxisAngle(_k.set(e.lz / la, 0, -e.lx / la), la)); return this.models[e.t].trunk.map((T) => { let k = 1; while (k < T.length - 1 && T[k][1] * s < y) k++; const a = T[k - 1], b = T[k], u = clamp((y / s - a[1]) / (b[1] - a[1] || 1)); return { p: new THREE.Vector3(lerp(a[0], b[0], u) * s, y, lerp(a[2], b[2], u) * s).applyQuaternion(_q).add(e), up: new THREE.Vector3(0, 1, 0).applyQuaternion(_q), r: lerp(a[3], b[3], u) * s, on: y <= T[T.length - 1][1] * s }; }); }
  // the cut you are making in a standing tree: a hole in the bark, and the wood inside it. k = how far through, a = the side it is on
  nick(t, k, a = 0) {
    if (t.nk) { this.P.scene.remove(t.nk); t.nk.geometry.dispose(); t.nk = null; } t.cut = 0; if (!(k > 0) || t.ht < 2.5) return; const st = Math.min(3, Math.floor(k * 4)), A = 0.45 + 0.30 * st, h = 0.030 + 0.026 * st, r = mulberry(t.id + 5), P = [], C = [], I = [], N = 10; t.cut = 2 + st + Math.min(0.9999, ((a / TAU) % 1 + 1) % 1);
    for (const w of this.trunk(t, 0.5)) for (const s of [1, -1]) { const b = P.length / 3, R = w.r; for (let i = 0; i <= N; i++) { const u = i / N, d = lerp(-A, A, u), q = 1 - (d / A) ** 2, e0 = a - A, e1 = a + A, j = 0.94 + 0.12 * r(); P.push(w.p.x + Math.sin(a + d) * R * 1.07, w.p.y + s * h * (q * 1.08 + 0.03), w.p.z + Math.cos(a + d) * R * 1.07, w.p.x + lerp(Math.sin(e0), Math.sin(e1), u) * R * j, w.p.y - h * 0.18 * q + (r() - 0.5) * 0.006, w.p.z + lerp(Math.cos(e0), Math.cos(e1), u) * R * j); const c = 0.86 + 0.22 * r(), f = s > 0 ? 0.80 : 1; C.push(0.62 * c, 0.45 * c, 0.27 * c, 1, 0.56 * c * f * 0.8, 0.37 * c * f * 0.8, 0.20 * c * f * 0.8, 1); if (i < N) { const v = b + i * 2; if (s > 0) I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); else I.push(v, v + 2, v + 1, v + 2, v + 3, v + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); t.nk = new THREE.Mesh(g, this.wood); this.P.scene.add(t.nk);
  }
  tell(t, w) { this.tab[t.k * 8 + 7] = w; this.told.push(t.k); }
  passOn() { // changes in the table go to the graphics card one tree at a time
    const L = this.told, r = this.P.r, tex = r.properties.get(this.tTr).__webglTexture; if (!L.length) return; if (!tex || L.length > 60) this.tTr.needsUpdate = true; else { const gl = this.P.gl, d = this.dot; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const k of L) { for (let i = 0; i < 4; i++) d[i] = this.tab[k * 8 + 4 + i]; gl.texSubImage2D(gl.TEXTURE_2D, 0, (k & 255) * 2 + 1, k >> 8, 1, 1, gl.RGBA, gl.FLOAT, d); } } L.length = 0;
  }
  put(set, t, fade, lx = t.lx, lz = t.lz) { const n = set.n; if (n >= set.cap) return; const a = set.D.array, i = n * 11; a[i] = t.x; a[i + 1] = t.y; a[i + 2] = t.z; a[i + 3] = t.s; a[i + 4] = t.rot; a[i + 5] = fade; a[i + 6] = t.tint; a[i + 7] = t.cut || 0; a[i + 8] = lx; a[i + 9] = lz; a[i + 10] = set.H; set.n = n + 1; }
  flush(l) { for (const s of this.sets[l]) { const on = s.n > 0; for (const g of s.geos) g.instanceCount = s.n; for (const m of s.meshes) m.visible = on; if (on) { s.D.clearUpdateRanges(); s.D.addUpdateRange(0, s.n * 11); s.D.needsUpdate = true; } } }
  each(x, z, R, fr, fn) { const a = Math.max(0, Math.floor((x - R + 512) / 32)), b = Math.min(31, Math.floor((x + R + 512) / 32)), c = Math.max(0, Math.floor((z - R + 512) / 32)), d = Math.min(31, Math.floor((z + R + 512) / 32)), bx = this.box; for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const q = this.cells[j * 32 + i]; if (!q.t.length) continue; bx.min.set(i * 32 - 520, q.y0 - 1, j * 32 - 520); bx.max.set(i * 32 - 472, q.y1 + 2, j * 32 - 472); if (fr && !fr.intersectsBox(bx)) continue; for (const t of q.t) { if (t.gone) continue; const dx = t.x - x, dz = t.z - z; const dd = dx * dx + dz * dz; if (dd < R * R) fn(t, Math.sqrt(dd)); } } }
  // Pick levels of detail for this frame. Distance decides which one a tree gets, but the change itself is a short blend that then is over, so no tree is left half and half. now = finish every blend at once.
  update(cam, frustum, now = false) {
    const [S0, S1] = this.sets, { R0, R1, meshy: L } = this, c = cam.position, T = this.P.time, fr = ++this.fr; for (const s of S0) s.n = 0; for (const s of S1) s.n = 0; this.uLod.value.x = T; let near = 0; const X = this.faces; X.reset();
    for (const e of this.extra) { // felled trees and the stumps they leave come first, so that a full stand can never crowd them out
      const d = Math.hypot(e.x - c.x, e.z - c.z), low = e.cut < 0; if (d > (low ? 70 : 140)) continue; _sp.center.set(e.x, e.y, e.z); _sp.radius = low ? 1.5 : e.ht * 1.05; if (frustum && !frustum.intersectsSphere(_sp)) continue; this.put(d < (low ? 14 : R0) ? S0[e.t] : S1[e.t], e, 1, e.lx, e.lz); if (d > 48 || !e.cut) continue; for (const w of this.trunk(e, Math.abs(e.cut) * e.ht)) if (w.on) { _q2.setFromUnitVectors(UP, low ? w.up : _u.copy(w.up).negate()); X.add(w.p.x, w.p.y, w.p.z, w.r, _q2.x, _q2.y, _q2.z, _q2.w, hash2(e.id, 5)); } } X.flush();
    const show = (t, m, at) => { t.m = m; t.mt = at; this.tell(t, m ? -10 - at : 10 + at); if (m && !t.on) { t.on = true; L.push(t); } };
    this.each(c.x, c.z, R1 + 6, frustum, (t, d) => {
      const cut = now || t.v !== fr - 1, at = cut ? T - 2 * BLEND : T; t.v = fr; // a tree that was out of sight changes at once
      const m = d < (t.m ? R1 : R1 - 5), q = d < (t.q ? R0 : R0 * 0.9); if (m !== t.m || (cut && T - t.mt < BLEND)) show(t, m, at); if (q !== t.q || (cut && T - t.qt < BLEND)) { t.q = q; t.qt = at; }
      const a = clamp((T - t.mt) / BLEND), b = clamp((T - t.qt) / BLEND), mesh = t.m ? a : 1 - a, full = t.q ? b : 1 - b; if (mesh <= 0) return;
      if (full > 0) { this.put(S0[t.t], t, Math.min(full, mesh)); near++; } if (full < 1) this.put(S1[t.t], t, full > 0 ? -full : mesh);
    });
    let n = 0; for (const t of L) { // trees left behind while nobody looked go back to their picture
      if (!t.gone && t.m && t.v !== fr && (t.x - c.x) ** 2 + (t.z - c.z) ** 2 > R1 * R1) show(t, false, T - 2 * BLEND);
      if (t.gone || (!t.m && T - t.mt >= BLEND)) t.on = false; else L[n++] = t;
    } L.length = n;
    this.passOn(); this.far(cam);
    this.near = near; this.flush(0); this.flush(1);
  }
  updateShadow(cx, cz, R, cam) { const S = this.sets[2]; for (const s of S) s.n = 0; const f = this.sf ||= new THREE.Frustum(), m = this.sm ||= new THREE.Matrix4(); m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); f.setFromProjectionMatrix(m); for (const e of this.extra) if (Math.abs(e.x - cx) < R + 20 && Math.abs(e.z - cz) < R + 20) this.put(S[e.t], e, 1, e.lx, e.lz); this.each(cx, cz, R, f, (t) => this.put(S[t.t], t, 1)); this.flush(2); }
}
