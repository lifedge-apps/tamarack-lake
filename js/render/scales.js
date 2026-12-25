// Fish skin. The model says, for every point, which scale of which row lies there, or which ray of a fin and how far out on it; scales and rays are
// drawn from that here, so they stay crisp when a fish is held up to the camera. Over it all lies the film of water a fresh catch comes with.
import * as THREE from '../../vendor/three.module.js';
import { makeMat } from './globals.js';

let tex = null; const N = 256, K = 8; // 8 by 8 scales that lie like roof tiles, tileable; rg = slope of the skin, b = dark hind edge, a = shade of that scale
function scaleTexture() {
  if (tex) return tex; const h2 = (a, b) => { let t = Math.imul((a * 73856093) ^ (b * 19349663) ^ 0x5bd1e995, 0x27d4eb2d); t ^= t >>> 15; t = Math.imul(t, 0x85ebca6b); t ^= t >>> 13; return (t >>> 0) / 4294967296; }, m = (v) => ((v % K) + K) % K;
  const H = new Float32Array(N * N), E = new Float32Array(N * N), A = new Float32Array(N * N), TX = new Float32Array(N * N), TY = new Float32Array(N * N), D = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { // along a the scales follow each other towards the tail, rows are staggered by half; of all that cover a point the foremost lies on top
    const a = (x + 0.5) / N * K, b = (y + 0.5) / N * K, j0 = Math.floor(b); let bc = 1e9, last = -1e9, e = 0, db = 0, i = 0, j = 0;
    for (let jj = j0 - 1; jj <= j0 + 2; jj++) { const d = b - jj; if (Math.abs(d) > 1) continue; const off = (jj & 1) * 0.5, ed = 0.5 - 0.9 * d * d, ii = Math.ceil(a - ed - off - 1e-9), c = ii + off; last = Math.max(last, c - 1 + ed); if (c < bc) { bc = c; e = c + ed - a; db = d; i = ii; j = jj; } }
    const k = y * N + x, q = a - last, r = h2(m(i), m(j)); H[k] = 1 - e - 0.45 * db * db + 0.04 * Math.cos(Math.hypot((1 - e) * 1.0, db) * 26); E[k] = Math.min(1, 0.62 * Math.exp(-((e / 0.12) ** 2)) + Math.exp(-((q / 0.10) ** 2))); A[k] = r; TX[k] = (h2(m(i) + 9, m(j)) - 0.5) * 0.16; TY[k] = (h2(m(i), m(j) + 9) - 0.5) * 0.22;
  }
  const at = (x, y) => H[((y + N) % N) * N + (x + N) % N], c8 = (v) => Math.max(0, Math.min(255, Math.round(127.5 + 127.5 * Math.max(-0.85, Math.min(0.85, v)))));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x, dx = (at(x + 1, y) - at(x - 1, y)) * N / K / 2, dy = (at(x, y + 1) - at(x, y - 1)) * N / K / 2; D[k * 4] = c8(-dx * 0.16 + TX[k]); D[k * 4 + 1] = c8(-dy * 0.20 + TY[k]); D[k * 4 + 2] = 255 * E[k]; D[k * 4 + 3] = 255 * A[k]; }
  tex = new THREE.DataTexture(D, N, N); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true; return tex;
}

const VS = /* glsl */`
#include <skinning_pars_vertex>
attribute vec4 _scl; varying vec3 vW, vN; varying vec2 vUv; varying vec4 vS; /* column, row, how much of a scale | ray, way out, how much of a ray; kind: 0 skin, 1 soft fin, 2 spiny fin, 3 bare */
void main(){ vUv=uv; vS=_scl*vec4(.015625,.015625,.001,.01); mat4 bX=getBoneMatrix(skinIndex.x), bY=getBoneMatrix(skinIndex.y), bZ=getBoneMatrix(skinIndex.z), bW=getBoneMatrix(skinIndex.w); mat4 sm=bindMatrixInverse*(bX*skinWeight.x+bY*skinWeight.y+bZ*skinWeight.z+bW*skinWeight.w)*bindMatrix;
  vec4 w=modelMatrix*vec4((sm*vec4(position,1.0)).xyz,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*(mat3(sm)*normal)); gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = /* glsl */`
varying vec3 vW, vN; varying vec2 vUv; varying vec4 vS; uniform sampler2D tMap, tNrm, tScl; uniform vec4 uK, uK2; /* relief, dark edges, shades, silver | colours of the silver, ray tone, membrane tone, film of water */
void main(){ vec4 t=texture(tMap,vUv); vec3 V=normalize(uCam-vW), n0=normalize(vN), n=perturb(n0,vW,vUv,texture(tNrm,vUv).rg*2.0-1.0,1.0), film=n, alb=t.rgb; float sil=sat((1.0-t.a)/.6), trans=0.0, rough=.46, wet=1.0, rn=0.0;
  if(vS.w<.5){ vec2 q=vS.xy; float px=max(length(dFdx(q)),length(dFdy(q))), on=vS.z*smoothstep(.80,.24,px); vec4 s=texture(tScl,q*.125); vec2 g=s.rg*2.0-1.0; rn=s.a-.5;
    n=perturb(n,vW,q,g,uK.x*on); film=perturb(film,vW,q,g,uK.x*on*.40); alb*=1.0+(rn*uK.z-(s.b-.15)*uK.y*mix(1.15,.38,smoothstep(.12,.62,dot(alb,vec3(.33)))))*on; sil*=1.0+(rn*.7-s.b*.65)*on; }
  else if(vS.w<2.5){ float r=vS.x, o=vS.y, f=fwidth(r), d=r-floor(r+.5), many=smoothstep(.22,.60,f), f1=vS.w<1.5?smoothstep(.30,.62,o):0.0, f2=vS.w<1.5?smoothstep(.66,.95,o):0.0;
    float a=abs(d)-f1*.17, b=abs(a)-f2*.075, w=mix(mix(.17,.115,f1),.075,f2)*(vS.w<1.5?1.0:.8-.35*o), e=abs(b), ray=mix(smoothstep(w+f*.5,w*.35-f*.3,e),.34,many)*vS.z, sg=(d<0.0?-1.0:1.0)*(a<0.0?-1.0:1.0)*(b<0.0?-1.0:1.0);
    float bulge=sg*smoothstep(0.0,w*.8,e)*smoothstep(w*1.35,w*.8,e)*(1.0-many); n=perturb(n,vW,vec2(r,o),vec2(bulge*.45,0.0),1.0); film=normalize(mix(film,n,.55));
    float jo=o*46.0, jt=vS.w<1.5?smoothstep(.80,1.0,abs(fract(jo+floor(r+.5)*.37)-.5)*2.0)*smoothstep(.9,.35,fwidth(jo))*smoothstep(.12,.30,o):0.0;
    alb*=mix(uK2.z,uK2.y,ray)*(1.0-.22*jt*ray); trans=mix(.42,.14,ray)*vS.z; rough=.50; wet=.30;
  } else { wet=.7; }
  float nv=sat(dot(n,V)); sil=sat(sil*uK.w); { vec3 ir=.5+.5*cos(6.2832*(vec3(0.0,.33,.62)+nv*1.15+rn*.30+vS.y*.03)); alb=mix(alb,alb*(.70+.62*ir),sil*uK2.x); }
  Surf s; s.alb=mix(alb,min(alb*1.25+.03,vec3(.92)),sil); s.n=n; s.rough=mix(rough,.33,sil); s.ao=1.0; s.trans=trans; s.f0=.04; s.metal=sil*.62; s.fuzz=0.0;
  float can=0.0; if(max(abs(vW.x),abs(vW.z))<511.0) can=textureLod(tMapN,mapUV(vW.xz),1.0).b; float vis=mix(1.0,.36,can), expo=1.0-.6*can, room=inCab(vW); if(room>.5){ expo=0.0; vis=.17; can=0.0; }
  snowK=.2; weather(s,n.y,expo,.25); float sun=sunVis(vW,n0,can)*cloudShade(vW); vec3 c=shade(s,vW,vis,sun); if(room>.5) c+=s.alb*s.ao*cabDay(vW,s.n);
  wet*=uK2.w*smoothstep(-.10,.02,vW.y); if(wet>0.0){ vec3 R=reflect(-V,film); float fv=sat(dot(film,V)), F=(.025+.24*pow(1.0-fv,5.0))*wet; c=c*(1.0-F)+skySpec(R,.10)*F*vis; float nl=dot(film,uSunDir); if(nl>0.0&&sun>.001){ vec3 H=normalize(uSunDir+V); c+=uSunCol*sun*(.03+.97*pow(1.0-sat(dot(V,H)),5.0))*ggx(sat(dot(film,H)),fv+.02,nl,.21)*nl*PI*wet; } }
  gl_FragColor=outc(c,vW,1.0); }`;
export function scaleMat(o) {
  const k = o.skin || {}, m = makeMat({ name: 'scales', vs: VS, fs: FS, uniforms: { tMap: { value: o.map }, tNrm: { value: o.normalMap }, tScl: { value: scaleTexture() }, uK: { value: new THREE.Vector4(k.relief ?? 0.8, k.edge ?? 0.45, k.vary ?? 0.35, k.silver ?? 1) }, uK2: { value: new THREE.Vector4(k.irid ?? 0.25, k.ray ?? 0.74, k.web ?? 1.12, k.wet ?? 1) } } });
  m.userData.o = { map: o.map, skinned: true }; return m;
}
