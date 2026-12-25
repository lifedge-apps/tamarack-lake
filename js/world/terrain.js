// Terrain drawing: a quadtree of 32x32 patches that morph between detail levels, painted from an 8-layer texture array.
import * as THREE from '../../vendor/three.module.js';
import { makeMat, setG } from '../render/globals.js';
import { sheetToArray } from '../render/arrays.js';
import { N, HALF, farHeight, farColor } from './land.js';
import { W } from './worlds/index.js';
import { v3u } from './look.js';
import { noise, smooth } from '../util.js';

const tex8 = (data, n, filterMip = true) => { const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = THREE.LinearFilter; t.minFilter = filterMip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = filterMip; t.anisotropy = 4; t.needsUpdate = true; return t; };
export function landTextures(land) {
  const n = N * N, half = new Uint16Array(n * 2), toH = THREE.DataUtils.toHalfFloat; for (let i = 0; i < n; i++) { const h = land.h[i], a = Math.round(h * 4) / 4; half[i * 2] = toH(a); half[i * 2 + 1] = toH(h - a); }
  const H = new THREE.DataTexture(half, N, N, THREE.RGFormat, THREE.HalfFloatType); H.magFilter = H.minFilter = THREE.LinearFilter; H.needsUpdate = true;
  return { H, N: tex8(land.norm, N), A: tex8(land.splatA, N), B: tex8(land.splatB, N), C: tex8(land.cover, N, false) };
}
export const HGLSL = `uniform sampler2D tH; float landH(vec2 xz){ vec2 h=texture(tH,mapUV(xz)).rg; return h.r+h.g; }`;
const VS = HGLSL + /* glsl */`
attribute vec2 grid; attribute vec4 iP; varying vec3 vW;
float range(float st){ return st<1.5?44.0:st<3.0?96.0:st<6.0?200.0:420.0; } /* the numbers of R in update() */
void main(){ float st=iP.z/32.0; vec2 xz=iP.xy+grid*st; float d=length(xz-uCam.xz); float m=sat((d/iP.w-.70)/.24); xz-=fract(grid*.5)*2.0*st*m;
  float k=iP.w/range(st); vec2 g=grid; for(int i=0;i<3;i++) if(m>=1.0&&st<6.0){ st*=2.0; g=floor(g*.5); m=sat((length(xz-uCam.xz)/(range(st)*k)-.70)/.24); xz-=fract(g*.5)*2.0*st*m; } /* a point that has reached the next grid goes on to the one after it, as the coarser neighbour does; otherwise the border opens on steep ground and the sky shows through */
  vW=vec3(xz.x,landH(xz),xz.y); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0); }`;
const FS = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray tGC, tGN; uniform sampler2D tSA, tSB; uniform vec3 uLeafA, uLeafB, uGrassT; varying vec3 vW;
float scOf(int k){ return k<4?(k<2?(k==0?.46:.42):(k==2?.5:.46)):(k<6?(k==4?.36:.62):(k==6?.22:.5)); }
float mx4(vec4 v){ return max(max(v.x,v.y),max(v.z,v.w)); }
int topL(inout vec4 a, inout vec4 b, out float w){ float p=mx4(a), q=mx4(b); if(p>=q){ w=p; if(a.x==p){ a.x=0.0; return 0; } if(a.y==p){ a.y=0.0; return 1; } if(a.z==p){ a.z=0.0; return 2; } a.w=0.0; return 3; } w=q; if(b.x==q){ b.x=0.0; return 4; } if(b.y==q){ b.y=0.0; return 5; } if(b.z==q){ b.z=0.0; return 6; } b.w=0.0; return 7; }
#ifdef STRATA
uniform vec4 uStrata; // steep rock in beds: thickness of a bed (m), strength of its tones, dark stains where rain runs down, height of the flood line (m)
#define WALL -1.0
bool steep(vec3 dx, vec3 dy){ vec3 g=cross(dx,dy); return g.y*g.y<.45*dot(g,g); } // the triangle itself, not the smoothed normal: the last flat metre before an edge stays flat
void cliff(vec3 dx, vec3 dy, vec3 N, float far, out vec4 c, out vec4 n){ // one flat picture on each of eight sides, melted into the next where two meet; beds by height
  vec4 z=textureLod(tNoise,vW.xz*.0057,0.0); float b=uStrata.x, K=uStrata.y, y=vW.y+(z.r-.5)*6.0+(z.g-.5)*2.4+(textureLod(tNoise,vec2((vW.x+vW.z)*.11,vW.y*.14),0.0).r-.5)*.36, p=(abs(dx.y)+abs(dy.y))/b;
  float y1=y/b+1.2*(textureLod(tNoise,vec2(y*.037,.21),0.0).r-.5), i1=floor(y1), f1=y1-i1, y2=y1*4.3, i2=floor(y2), f2=y2-i2, r1=textureLod(tNoise,vec2(i1*.3711+.013,.427),0.0).a, r2=textureLod(tNoise,vec2(i2*.2917+.031,.713),0.0).a, w1=.035+p*.6, w2=.07+p*2.6;
  float q=atan(N.x,N.z)*1.2732395, i=floor(q), m=smoothstep(.36,.64,q-i+(textureLod(tNoise,vec2(vW.x*.11+vW.y*.07,vW.z*.11),1.0).r-.5)*.5), S=0.0, F=0.0, D=0.0, ro=0.0, hi=0.0; vec2 T=vec2(0.0); c=vec4(0.0);
  for(int e=0;e<2;e++){ float u=e==0?1.0-m:m; if(u<.004) continue; float j=mod(i+float(e)+8.0,8.0), a=j*.7853982; vec2 t=vec2(-cos(a),sin(a)), w=vec2(dot(vW.xz,t),vW.y), px=vec2(dot(dx.xz,t),dx.y), py=vec2(dot(dy.xz,t),dy.y), k=vec2(.22,-.22), o=vec2(j*.37+i1*.618,0.0);
    vec4 a1=textureGrad(tGC,vec3(w*k+o,6.0),px*k,py*k), b1=textureGrad(tGN,vec3(w*k+o,6.0),px*k,py*k); if(far>0.0) a1=mix(a1,textureGrad(tGC,vec3((w*k+o)*.27+vec2(.37,.11),6.0),px*k*.27,py*k*.27),far*.62); c+=u*a1; T+=u*(b1.x*2.0-1.0)*t; D-=u*(b1.y*2.0-1.0); ro+=u*b1.z; hi+=u*b1.a;
    vec2 k1=vec2(.031,.0035), k2=vec2(.15,.008), k3=vec2(.05,.05); S+=u*smoothstep(.5,.7,.55*textureGrad(tNoise,w*k1+vec2(j*.3,.2),px*k1,py*k1).g+.45*textureGrad(tNoise,w*k2+vec2(j*.17,0.0),px*k2,py*k2).r); F+=u*textureGrad(tNoise,w*k3+vec2(j*.3,0.0),px*k3,py*k3).g; }
  float e1=K*(1.0-smoothstep(w1*.4,w1*2.2,min(f1,1.0-f1)))*smoothstep(.36,.55,textureLod(tNoise,vec2(vW.x*.013+i1*.37,vW.z*.013),0.0).g)/(1.0+p*5.0), e2=K*(1.0-smoothstep(w2*.4,w2*2.2,min(f2,1.0-f2)))*smoothstep(.3,.7,fract(r2*7.3))/(1.0+p*21.0);
  float l=dot(c.rgb,vec3(.3,.55,.15)), fl=.8*(1.0-smoothstep(uStrata.w-.7,uStrata.w+.5,vW.y+(F-.5)*3.0)), s=S*.66*uStrata.z*(1.0-fl); vec3 v=mix(c.rgb,l*vec3(2.19,1.31,.775),smoothstep(.6,.95,r1)*.55*K)*mix(vec3(1.0),vec3(.80,.62,.62),(1.0-smoothstep(.05,.34,r1))*K)*(1.0+K*((r1-.5)*.42+(r2-.5)*.24))*(1.0-.66*e1)*(1.0-.34*e2);
  v=mix(v,l*vec3(.46,.32,.275),s); v=mix(v,l*vec3(1.55,1.36,1.10),fl); c=vec4(v*mix(1.0-.5*K,1.0,smoothstep(.1,.65,vW.y+(F-.5)*.9)),c.a*(1.0-.5*e1));
  float up=max(-.7*N.y,D*.8+K/(1.0+p*4.0)*(.42*(smoothstep(.7,1.0,f1)-1.0+smoothstep(0.0,.3,f1))+.16*(smoothstep(.7,1.0,f2)-1.0+smoothstep(0.0,.3,f2))/(1.0+p*9.0))), g=N.y/(N.y+up); n=vec4(.5+.5*((N.xz+T*.9)*g-N.xz)/N.y,ro,hi); }
#else
#define WALL .80
#endif
void lay(int k, float w, vec3 dx, vec3 dy, vec3 N, float far, bool two, out vec4 c, out vec4 n, out float h){
#ifdef STRATA
  if(k==6&&steep(dx,dy)){ cliff(dx,dy,N,far,c,n); h=w+(n.a-.5)*.62*smoothstep(0.0,.2,w); return; }
#endif
  float s=scOf(k); vec2 uv=vW.xz*s, gx=dx.xz*s, gy=dy.xz*s; if(k==6&&N.y<WALL){ vec2 t=normalize(vec2(-N.z,N.x)+1e-4); uv=vec2(dot(vW.xz,t),-vW.y)*s; gx=vec2(dot(dx.xz,t),-dx.y)*s; gy=vec2(dot(dy.xz,t),-dy.y)*s; }
#if LITE
  if(far>=1.0){ float l=log2(max(length(gx),1e-5)*float(textureSize(tGC,0).x))+1.0; c=textureLod(tGC,vec3(uv,k),l); n=textureLod(tGN,vec3(uv,k),l); } else /* this far off the small pattern has blurred into its mean colour: no need for the slow filter that keeps slanted views sharp */
#endif
  { c=textureGrad(tGC,vec3(uv,k),gx,gy); n=textureGrad(tGN,vec3(uv,k),gx,gy); }
  if(two&&far>0.0){ mat2 R=mat2(.8,.6,-.6,.8)*.27; c=mix(c,textureGrad(tGC,vec3(R*uv+.37,k),R*gx,R*gy),far*.62); } h=w+(n.a-.5)*.62*smoothstep(0.0,.2,w); }
void main(){
  vec2 muv=mapUV(vW.xz); vec4 mp=texture(tMapN,muv); vec3 N; N.xz=(mp.xy*255.0-128.0)/127.0; N.y=sqrt(max(.05,1.0-dot(N.xz,N.xz))); float can=mp.z, shore=mp.w; float dist=length(vW-uCam);
  vec4 nz=texture(tNoise,vW.xz*.093); vec2 suv=muv+(nz.rg-.5)*(1.7/1025.0); vec4 a=texture(tSA,suv), b=texture(tSB,suv); float wLeaf=a.y, wMud=a.w, wRock=b.z, wGrass=b.w;
  vec3 dx=dFdx(vW), dy=dFdy(vW); float far=smoothstep(7.0,38.0,dist);
  #ifdef STRATA
  { vec3 g=cross(dx,dy); float gy=max(abs(g.y)/max(length(g),1e-7),.10), st=smoothstep(.78,.58,gy), hl=length(N.xz); if(st>0.0&&hl>.02) N=normalize(mix(N,vec3(N.xz/hl*sqrt(1.0-gy*gy),gy),st)); }
  #endif
  float w0,w1,w2=0.0; int k0=topL(a,b,w0), k1=topL(a,b,w1); vec4 c0,n0,c1=vec4(0.0),n1=vec4(.5,.5,.8,0.0),c2=vec4(0.0),n2v=vec4(.5,.5,.8,0.0); float h0,h1=-9.0,h2=-9.0;
  lay(k0,w0,dx,dy,N,far,true,c0,n0,h0); if(w1>.03) lay(k1,w1,dx,dy,N,far,w1>.3,c1,n1,h1);
  #if LAYERS>2
  if(dist<28.0){ int k2=topL(a,b,w2); if(w2>.06) lay(k2,w2,dx,dy,N,far,false,c2,n2v,h2); }
  #endif
  float mx=max(h0,max(h1,h2))-.17; vec3 q3=max(vec3(h0,h1,h2)-mx,0.0); q3/=q3.x+q3.y+q3.z; vec4 col=c0*q3.x+c1*q3.y+c2*q3.z, nrm=n0*q3.x+n1*q3.y+n2v*q3.z;
  float leaf=wLeaf, macro=texture(tNoise,vW.xz*.0113).r; col.rgb=mix(col.rgb,col.rgb*mix(uLeafA,uLeafB,smoothstep(.35,.65,macro)),leaf*.75); col.rgb*=mix(vec3(1.0),uGrassT,wGrass*.8); col.rgb*=.80+.42*macro;
  float under=0.0; vec3 n2=vec3(0.0); vec2 nxy=nrm.xy*2.0-1.0; float fl=1.0-smoothstep(30.0,95.0,dist)*.8; vec3 n=normalize(vec3(N.x+nxy.x*fl*N.y,N.y,N.z+nxy.y*fl*N.y));
  Surf s; s.alb=col.rgb; s.n=n; s.rough=mix(.95,nrm.b,.8); s.ao=mix(1.0,col.a,fl); s.trans=0.0; s.f0=.032; s.metal=0.0; s.fuzz=0.0;
  float vis=mix(1.0,.34,can*can)*mix(1.0,.8,can); float expo=mix(1.0,.35,can);
  if(vW.y<mix(.012,-.06,smoothstep(.2,.55,uSnow))&&shore>.9){ under=1.0; s.alb*=.62; s.rough=.7; s.f0=.02; }
  else { s.alb*=mix(1.0,.5,shore*(1.0-wRock*.4)*(1.0-smoothstep(.2,.55,uSnow))); s.rough=mix(s.rough,.60,shore*.8); weather(s,mix(N.y,n.y,.5)+(nrm.a-.5)*.35,expo,1.0-.7*wRock);
    float pud=uWet*smoothstep(.55,1.0,uWet)*smoothstep(.985,.998,N.y)*smoothstep(.60,.72,nz.r+(.5-nrm.a)*.35+wMud*.12)*(1.0-uSnow)*(1.0-.85*can)*smoothstep(26.0,8.0,dist); if(pud>0.0){ s.rough=mix(s.rough,.05,pud); s.alb*=1.0-.45*pud; s.n=normalize(mix(s.n,vec3(0,1,0),pud)); s.ao=mix(s.ao,1.0,pud); s.f0=mix(s.f0,.024,pud); } }
  #ifdef STRATA
  vec3 sp=vW+N*2.8*smoothstep(.80,.45,N.y);
  #else
  vec3 sp=vW;
  #endif
  float sun=landVis(vW,N); if(sun>0.0) sun*=mapVis(sp,N,can)*cloudShade(vW); vec3 c=shade(s,vW,vis,sun);
  if(under>.5){ float dep=-vW.y; vec2 q=vW.xz*.31; float t=uTime*.035; float c1=texture(tNoise,q+vec2(t,t*.6)).g, c2=texture(tNoise,q*1.31-vec2(t*.8,-t*.5)).g; float ca=pow(sat(1.0-abs(c1-c2)*5.5),4.0); c+=s.alb*uSunCol*sun*ca*.75*exp(-dep*.55)*smoothstep(0.0,.25,dep)*sat(uSunDir.y*2.0); }
  gl_FragColor=outc(c,vW,1.0);
}`;

// Bare mountains, miles away: noise seen from three sides so that steep faces are not smeared, in sizes that never repeat together. Snow lies where it can hold; rock shows where it cannot.
const CRAGS = /* glsl */`varying vec3 vW,vN,vC;
vec3 tz(vec3 p, vec3 w){ return texture(tNoise,p.zy).rgb*w.x+texture(tNoise,p.xz).rgb*w.y+texture(tNoise,p.xy).rgb*w.z; }
vec3 bumped(vec3 n, float h){ vec3 q0=dFdx(vW), q1=dFdy(vW), a=cross(q1,n), b=cross(n,q0); float d=dot(q0,a); return normalize(abs(d)*n-sign(d)*(dFdx(h)*a+dFdy(h)*b)); }
void main(){
  vec3 n=normalize(vN); if(n.y<0.0) n=-n; vec3 w=n*n; w*=w; w/=w.x+w.y+w.z; vec3 q=vW*vec3(1.0,.42,1.0); // gullies run downhill
  vec3 A=tz(q*.00173+vec3(.13,.41,.72),w), B=tz(q.zyx*.0061+vec3(.31,.27,.64),w), C=tz(q*.0227+vec3(.05,.6,.2),w);
  float s0=sat((vC.g-.13)/.84), top=smoothstep(.55,.95,s0), lo=min(vC.r,min(vC.g,vC.b)), hi=max(vC.r,max(vC.g,vC.b));
  vec3 c=mix(max((vC-vec3(.94,.98,1.04)*s0)/max(1.0-s0,.12),vec3(.02)),vec3(.135,.128,.120),top);
  float bare=max(max(top,s0),max(smoothstep(.62,.82,lo/max(hi,.001)),smoothstep(.88,.70,n.y)));
  float rg=1.0-abs(B.r*2.0-1.0), h=A.r*62.0+(rg*13.0+C.g*4.2)*mix(.35,1.0,bare); vec3 m=normalize(mix(n,bumped(n,h),mix(.35,.92,bare)));
  float k=(A.g-.5)*.8+(rg-.55)*.55+(C.g-.5)*.5, sn=smoothstep(.40,.60,s0+k*smoothstep(.02,.3,s0)*smoothstep(1.25,.55,s0)+(m.y-.50)*1.05*top-.06);
  vec3 rock=c*(.52+.62*B.g+.42*C.r)*mix(1.0,.86+.28*smoothstep(.35,.65,texture(tNoise,vec2(vW.y*.0105+A.r*.35,.37)).g),bare), veg=c*mix(1.0,(.45+1.1*C.g)*(.8+.5*B.r),GRAIN);
  Surf s; s.alb=mix(mix(veg,rock,bare),vec3(.84,.885,.95)*(.93+.10*C.r),sn); s.n=m; s.rough=mix(.95,.78,sn); s.ao=mix(1.0,.50+.42*A.r+.30*C.g,mix(.35,.75,bare)*(1.0-.45*sn)); s.trans=0.0; s.f0=.03; s.metal=0.0; s.fuzz=0.0;
  weather(s,m.y,.8,.6); gl_FragColor=outc(shade(s,vW,.75,cloudShade(vW)),vW,1.0); }`;
export class Terrain {
  constructor(renderer, assets, land, T) {
    this.land = land; this.r = renderer; const at = { tC: { value: assets.tex.ground_c }, tN: { value: assets.tex.ground_n }, tHA: { value: assets.tex.ground_h } };
    const GC = sheetToArray(renderer, { cols: 4, rows: 2, count: 8, size: 1024, srgb: true, uniforms: at, aniso: 6, grade: W.look.ground, fs: `uniform sampler2D tC,tHA; void main(){ vec2 u=at(vUv); gl_FragColor=vec4(grd(texture(tC,u).rgb), texture(tHA,u).g); }` });
    const GN = sheetToArray(renderer, { cols: 4, rows: 2, count: 8, size: 1024, uniforms: at, fs: `uniform sampler2D tN,tHA; void main(){ vec2 u=at(vUv); gl_FragColor=vec4(texture(tN,u).rgb, texture(tHA,u).r); }` });
    this.mat = makeMat({ name: 'terrain', vs: VS, fs: FS, uniforms: { tH: { value: T.H }, tGC: { value: GC }, tGN: { value: GN }, tSA: { value: T.A }, tSB: { value: T.B }, uLeafA: v3u(W.look.leafA), uLeafB: v3u(W.look.leafB), uGrassT: v3u(W.look.grass), uStrata: { value: new THREE.Vector4(...(W.look.strata || [1, 0, 0, 0])) } }, defines: W.look.strata ? { STRATA: 1 } : {} }); this.GC = GC; this.GN = GN;
    const g = []; for (let j = 0; j <= 32; j++) for (let i = 0; i <= 32; i++) g.push(i, j); const ix = []; for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const a = j * 33 + i; ix.push(a, a + 33, a + 1, a + 1, a + 33, a + 34); }
    this.gridAttr = new THREE.Float32BufferAttribute(g, 2); this.gridIx = new THREE.Uint16BufferAttribute(ix, 1); this.bounds(); this.main = this.view(); this.refl = this.view();
    this.far = this.farRing(T);
  }
  setAniso(k) { const P = this.r, gl = P.getContext(), x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) for (const t of [this.GC, this.GN]) { const id = P.properties.get(t).__webglTexture; if (!id) continue; P.state.activeTexture(gl.TEXTURE0); P.state.bindTexture(gl.TEXTURE_2D_ARRAY, id); gl.texParameterf(gl.TEXTURE_2D_ARRAY, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(k, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); } }
  view() { const geo = new THREE.InstancedBufferGeometry(); geo.setIndex(this.gridIx); geo.setAttribute('grid', this.gridAttr); geo.setAttribute('position', this.gridAttr); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2000); const arr = new Float32Array(400 * 4), at = new THREE.InstancedBufferAttribute(arr, 4); at.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iP', at); geo.instanceCount = 0; const mesh = new THREE.Mesh(geo, this.mat); mesh.frustumCulled = false; mesh.renderOrder = 11; return { geo, arr, at, mesh }; }
  bounds() { this.mm = []; for (let lod = 0; lod < 5; lod++) { const s = 32 << lod, n = 1024 / s, a = new Float32Array(n * n * 2); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let mn = 1e9, mx = -1e9; if (lod === 0) { for (let z = j * 32; z <= j * 32 + 32; z += 2) for (let x = i * 32; x <= i * 32 + 32; x += 2) { const h = this.land.h[z * N + x]; if (h < mn) mn = h; if (h > mx) mx = h; } } else { const p = this.mm[lod - 1], m = n * 2; for (let q = 0; q < 4; q++) { const k = ((j * 2 + (q >> 1)) * m + i * 2 + (q & 1)) * 2; mn = Math.min(mn, p[k]); mx = Math.max(mx, p[k + 1]); } } a[(j * n + i) * 2] = mn - 0.5; a[(j * n + i) * 2 + 1] = mx + 0.5; } this.mm.push(a); } }
  update(v, cx, cz, frustum, k = 1, w = null) { // choose patches; w = the wedge of directions in view, see forest.js
    const R = [44 * k, 96 * k, 200 * k, 420 * k, 4000]; let n = 0; const box = this._b ||= new THREE.Box3(), arr = v.arr;
    const rec = (i, j, lod) => { const s = 32 << lod, x = i * s - HALF, z = j * s - HALF, dx = Math.max(x - cx, 0, cx - x - s), dz = Math.max(z - cz, 0, cz - z - s), d = Math.hypot(dx, dz); const m = this.mm[lod], q = (j * (1024 / s) + i) * 2; box.min.set(x, m[q], z); box.max.set(x + s, m[q + 1], z + s); if (frustum && !frustum.intersectsBox(box)) return; if (w) { const mx = x + s / 2 - cx, mz = z + s / 2 - cz, r = -s * 0.7072; if (mx * w[0] + mz * w[1] < r || mx * w[2] + mz * w[3] < r) return; }
      if (lod === 0 || d > R[lod - 1]) { if (n < 400) { arr[n * 4] = x; arr[n * 4 + 1] = z; arr[n * 4 + 2] = s; arr[n * 4 + 3] = R[lod]; n++; } } else { const f = (cx > x + s / 2 ? 1 : 0) | (cz > z + s / 2 ? 2 : 0); for (let q = 0; q < 4; q++) { const p = f ^ q; rec(i * 2 + (p & 1), j * 2 + (p >> 1), lod - 1); } } }; // the quarter you stand in first: near ground hides far ground
    { const f = (cx > 0 ? 1 : 0) | (cz > 0 ? 2 : 0); for (let q = 0; q < 4; q++) { const p = f ^ q; rec(p & 1, p >> 1, 4); } }
    v.geo.instanceCount = n; v.at.clearUpdateRanges(); v.at.addUpdateRange(0, n * 4); v.at.needsUpdate = true; return n;
  }
  farRing(T) { // wooded hills beyond the playable square: canopy-coloured, no separate trees up close
    const pos = [], col = [], ix = [], R = [], A = W.look.far?.around ?? 160, st = W.look.far?.steps ?? [1.035, 1.075]; let r = 0.985; while (r < 5.4) { R.push(r); r *= r < 1.4 ? st[0] : st[1]; }
    for (const q of R) for (let a = 0; a < A; a++) { const t = (a / A) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = 512 / Math.max(Math.abs(c), Math.abs(s)), sq = smooth(2.2, 1.0, q), rad = q * (k * sq + 600 * (1 - sq)), x = c * rad, z = s * rad; let y = farHeight(x, z); y += q < 1.0 ? -3 : smooth(1, 1.5, q) * 6 * (0.6 + 0.5 * noise(x * 0.03, z * 0.03)); pos.push(x, y, z);
      const e = W.look.far?.slope ? 14 : 0; col.push(...farColor(x, z, y, e ? 1 / Math.hypot(1, (farHeight(x + e, z) - farHeight(x - e, z)) / (2 * e), (farHeight(x, z + e) - farHeight(x, z - e)) / (2 * e)) : 1)); }
    for (let j = 0; j < R.length - 1; j++) for (let a = 0; a < A; a++) { const b = (a + 1) % A, p = j * A + a, q = j * A + b, u = p + A, w = q + A; ix.push(p, q, u, q, w, u); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
    const fk = W.look.far || {}, gr = (fk.grain ?? 1).toFixed(2), bu = (fk.bump ?? 4).toFixed(2); // how much of the forest's grain shows: little on bare rock and snow
    const m = makeMat({ name: 'far', vs: `varying vec3 vW,vN,vC; attribute vec3 color; void main(){ vW=position; vN=normal; vC=color; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`, side: THREE.DoubleSide,
      fs: fk.slope ? CRAGS.replace('GRAIN', gr) : `varying vec3 vW,vN,vC; void main(){ vec4 a=texture(tNoise,vW.xz*.021), b=texture(tNoise,vW.xz*.0052+.3); float e=1.0/90.0; float h=a.g*.6+texture(tNoise,vW.xz*.06).g*.4; float hx=texture(tNoise,(vW.xz+vec2(3.0,0))*.021).g-a.g, hz=texture(tNoise,(vW.xz+vec2(0,3.0))*.021).g-a.g; vec3 n=normalize(vN); if(n.y<0.0) n=-n; n=normalize(n+vec3(-hx,0.0,-hz)*${bu}); Surf s; s.alb=vC*mix(1.0,(.45+1.1*h)*(.8+.5*b.r),${gr}); s.n=n; s.rough=.95; s.ao=mix(1.0,.55+.45*h,${gr}); s.trans=0.0; s.f0=.03; s.metal=0.0; s.fuzz=0.0; weather(s,n.y,.8,.6); vec3 c=shade(s,vW,.75,cloudShade(vW)*mix(1.0,.55+.45*h,${gr})); gl_FragColor=outc(c,vW,1.0); }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 12; return mesh;
  }
}
