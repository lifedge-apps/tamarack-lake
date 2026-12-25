// Sun, moon, atmosphere, clouds, stars and aurora. The same scattering model runs on the GPU (sky image)
// and on the CPU (light colours), so fog, ambient light and the visible sky always agree.
import * as THREE from '../../vendor/three.module.js';
import { COMMON, U, setG, setGv, getG } from '../render/globals.js';
import { clamp, lerp, smooth, TAU } from '../util.js';
import { W } from './worlds/index.js';

const E0 = 12;
const RG = 6360e3, RT = 6420e3, HR = 8000, HM = 1200, HO = 25000;
const BR = [5.802e-6, 13.558e-6, 33.1e-6], BO = [0.65e-6, 1.881e-6, 0.085e-6];

const ATMO = /* glsl */`
uniform vec3 aSun, aMoon; uniform vec4 aPar; /* mie, moonE, cover, rain */ uniform vec3 aOver, aGlow;
vec2 rsi(vec3 o, vec3 d, float r){ float b=dot(o,d), c=dot(o,o)-r*r, h=b*b-c; if(h<0.0) return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
vec3 dens(float h){ return vec3(exp(-h/8000.0), exp(-h/1200.0), max(0.0,1.0-abs(h-25000.0)/15000.0)); }
const vec3 BR=vec3(5.802e-6,13.558e-6,33.1e-6), BO=vec3(.65e-6,1.881e-6,.085e-6);
vec3 scat(vec3 d, vec3 s, float E, float bm){
  vec3 o=vec3(0.0,6360300.0,0.0); vec2 t=rsi(o,d,6420e3); vec2 g=rsi(o,d,6360e3); float tm=t.y; if(g.x>0.0) tm=min(tm,g.x);
  float mu=dot(d,s), pr=.0597*(1.0+mu*mu), G=.78, pm=.1194*((1.0-G*G)*(1.0+mu*mu))/((2.0+G*G)*pow(1.0+G*G-2.0*G*mu,1.5)); vec3 od=vec3(0.0), L=vec3(0.0); float pt=0.0;
  for(int i=0;i<18;i++){ float q=(float(i)+1.0)/18.0; float tt=tm*q*q; float ds=tt-pt; vec3 p=o+d*(pt+ds*.5); pt=tt; float h=length(p)-6360e3; vec3 dn=dens(max(h,0.0))*ds; od+=dn;
    vec2 gs=rsi(p,s,6360e3); float sh=1.0; if(gs.x>0.0) sh=0.0; vec3 ol=vec3(0.0); vec2 ts=rsi(p,s,6420e3); float sl=ts.y/6.0; for(int j=0;j<6;j++){ vec3 q2=p+s*(float(j)+.5)*sl; ol+=dens(max(length(q2)-6360e3,0.0))*sl; }
    vec3 tv=exp(-(BR*(od.x)+bm*1.1*od.y+BO*od.z)), ta=exp(-(BR*(ol.x)+bm*1.1*ol.y+BO*ol.z))*sh; L+=tv*(ta*(BR*dn.x*pr+bm*dn.y*pm) + exp(-(BR*min(ol.x,1.3e5)*.22+BO*min(ol.z,1.6e5)*.9))*smoothstep(-.12,.10,dot(normalize(p),s))*(BR*dn.x+bm*dn.y)*.021); }
  return L*E;
}
vec3 atmosphere(vec3 d){ vec3 c=scat(d,aSun,12.0,aPar.x); if(aPar.y>0.0) c+=scat(d,aMoon,aPar.y,aPar.x); c+=vec3(.42,.52,.85)*6.5e-4*(1.0-.4*d.y);
  float cv=smoothstep(.35,1.0,aPar.z); vec3 ov=aOver*(.82+.24*d.y); ov*=1.0-.25*aPar.w*(1.0-d.y); return mix(c,ov,cv*.96)+aGlow*(.4+.6*(1.0-d.y)); }
`;
const LUT_FS = COMMON + ATMO + /* glsl */`varying vec2 vUv; void main(){ vec2 e=vUv*2.0-1.0; vec2 p=vec2(e.x-e.y,e.x+e.y)*.5; vec3 d=normalize(vec3(p.x,max(1.0-abs(p.x)-abs(p.y),0.0)+.004,p.y)); gl_FragColor=vec4(atmosphere(d),1.0); }`;
const FSQ = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.0,1.0); }`;
const DOME_FS = COMMON + /* glsl */`
varying vec3 vDir; uniform sampler2D tSky; uniform vec3 aSun, aMoon, aSunDisc, aCloudSun, aCloudAmb; uniform vec4 aPar, aCloud; /* cover, scale offset, density, high cirrus */ uniform vec4 aNight; uniform vec2 aLat; /* sine and cosine of the latitude */ /* stars, aurora, moon phase, star rotation */ uniform vec3 aMoonCol; uniform vec4 aBolt; uniform vec2 aCloudOff;
vec3 lut(vec3 d){ d.y=max(d.y,0.0); vec2 p=d.xz/(abs(d.x)+d.y+abs(d.z)); return texture(tSky,(vec2(p.x+p.y,p.y-p.x)*.5+.5)*.992+.004).rgb; }
float cl(vec2 p){ return texture(tNoise,p).r*.56+texture(tNoise,p*2.13+.17).r*.27+texture(tNoise,p*4.7+.61).g*.17; }
float clo(vec2 p, float cv){ float n=cl(p); return smoothstep(1.02-cv*1.02, 1.26-cv*.92, n+.42*(texture(tNoise,p*.31+.3).r-.5)+.18); }
vec3 stars(vec3 d){ float a=-aNight.w; /* up in the east, down in the west, round the pole against the clock */ mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vec3 q=d; float sl=aLat.x,cl2=aLat.y; q=vec3(q.x,q.y*cl2+q.z*sl,-q.y*sl+q.z*cl2); q.xy=R*q.xy; vec3 s=vec3(0.0);
  vec3 ab=abs(q); vec2 uv; float f; if(ab.x>ab.y&&ab.x>ab.z){uv=q.yz/ab.x;f=q.x>0.0?1.0:2.0;} else if(ab.y>ab.z){uv=q.xz/ab.y;f=q.y>0.0?3.0:4.0;} else {uv=q.xy/ab.z;f=q.z>0.0?5.0:6.0;}
  for(int k=0;k<2;k++){ float sc=k==0?46.0:110.0; vec2 g=uv*sc, c=floor(g); float h=h21(c+f*57.0+float(k)*131.0); if(h>(k==0?.90:.86)){ vec2 o=vec2(h21(c+f+3.1),h21(c+f+9.7))*.7+.15; float r=length(g-c-o)/sc*760.0; float m=pow(h21(c+f*3.0+5.5),9.0)*2.6+.10; m*=k==0?1.0:.4; float tw=.8+.2*sin(uTime*(3.0+h*9.0)+h*90.0); s+=mix(vec3(1.0,.82,.66),vec3(.72,.83,1.0),h21(c+1.7))*m*tw*exp(-r*r*1.5); } }
  vec3 ax=vec3(.6226,.3816,.6829), e1=normalize(cross(ax,vec3(0,1,0))), e2=cross(ax,e1); float lat=dot(q,ax); vec2 mq=vec2(atan(dot(q,e1),dot(q,e2))/6.28318,lat); float mw=exp(-pow(lat*3.1,2.0)); float n=textureLod(tNoise,mq*vec2(4.0,.75),0.0).r, n2=textureLod(tNoise,mq*vec2(13.0,2.4),0.0).g; s+=vec3(.55,.62,.82)*mw*(n*n*1.5)*(.35+n2)*.085; return s; }
vec3 aurora(vec3 d){ if(d.y<.04) return vec3(0.0); vec3 o=vec3(0.0); float dith=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); for(int i=0;i<14;i++){ float h=(float(i)+dith)/14.0; float y=1.0+h*.9; vec2 p=d.xz/(d.y+.10)*y; float south=smoothstep(.8,-.4,p.y); if(south<=0.0) continue; float n=texture(tNoise,vec2(p.x*.045+uTime*.0011,p.y*.022+uTime*.0004)).r; float band=exp(-pow((n-.5)*33.0,2.0))+.4*exp(-pow((n-.585)*48.0,2.0)); float ray=.16+1.5*pow(texture(tNoise,vec2(p.x*.95+n*3.0,.37+uTime*.0045)).g,2.0); vec3 c=mix(vec3(.10,.95,.42),vec3(.42,.16,.72),smoothstep(.22,.95,h)); o+=c*band*ray*exp(-h*2.1)*(1.0-exp(-h*16.0))*south; } return o*smoothstep(.04,.22,d.y)*smoothstep(1.2,-.5,d.z)*.052; }
/* the stroke itself: a jagged line from the cloud to the ground, with a few forks that give out on the way */
float bh(float n){ return fract(sin(n*12.9898+4.137)*43758.5453); }
float bj(float y, float s){ float o=0.0, a=.060, f=7.0; for(int i=0;i<4;i++){ float q=y*f+s, k=floor(q); o+=(mix(bh(k),bh(k+1.0),q-k)-.5)*a; a*=.46; f*=2.3; s+=7.3; } return o; }
float bl(float d, float w){ return smoothstep(w,w*.25,d)*5.0+w*.35/(d+w*.9); }
vec3 stroke(vec3 d){ vec3 b=normalize(vec3(aBolt.x,0.0,aBolt.z)), r=vec3(-b.z,0.0,b.x); float q=dot(d,b); if(q<.3||d.y<-.01) return vec3(0.0); float X=dot(d,r)/q, Y=d.y/q, top=aBolt.y/sqrt(max(1.0-aBolt.y*aBolt.y,.05))+.16, s=floor(aBolt.x*613.0)+floor(aBolt.z*389.0)*1.7; if(abs(X)>.6||Y>top) return vec3(0.0);
  float w=.0026, I=bl(abs(X-bj(Y,s)),w)*smoothstep(top,top-.10,Y);
  for(int k=0;k<4;k++){ float h=bh(s+float(k)*3.7), y0=top*(.92-.2*float(k)), l=top*(.22+.34*bh(h*91.0)), t=(y0-Y)/l; if(t<0.0||t>1.0) continue; float e=s+float(k)*19.0, x=bj(y0,s)+(y0-Y)*(h<.5?-1.0:1.0)*(.35+.6*bh(h*57.0))+bj(Y*1.4,e)-bj(y0*1.4,e); I+=bl(abs(X-x),w*.6)*(1.0-t)*.55; }
  return vec3(.78,.86,1.0)*I; }
void main(){
  vec3 d=normalize(vDir); vec3 dd=normalize(vec3(d.x,max(d.y,.0),d.z)); vec3 c=lut(dd); float up=max(d.y,0.0);
  float cover=aCloud.x; vec2 p=dd.xz/(dd.y+.11); float dens=0.0; vec3 cc=vec3(0.0); float mu=dot(d,aSun);
  if(dd.y>.0){ vec2 q=p*.085+aCloudOff; dens=clo(q,cover); vec2 ls=aSun.xz/(max(aSun.y,.12)+.25)*.006; float s1=clo(q+ls,cover), s2=clo(q+ls*2.6,cover); float occ=exp(-(s1*.9+s2*1.3)*(1.0+aCloud.z)); float pw=1.0-exp(-dens*3.0);
    float ph=.45+.55*pow(sat(mu*.5+.5),3.0)+1.8*pow(sat(mu),24.0)*(1.0-dens*.8); cc=aCloudSun*occ*pw*ph*1.25+aCloudAmb*(1.0-.42*dens*aCloud.z*(.6+.4*s1)*(1.0-.75*smoothstep(.82,1.0,cover))); float cir=smoothstep(.52,.95,texture(tNoise,p*vec2(.021,.062)+aCloudOff*.6+.4).r*.7+texture(tNoise,p*vec2(.07,.19)+aCloudOff*.7).g*.4)*aCloud.w; c=mix(c,aCloudSun*(.55+1.2*pow(sat(mu),12.0))+aCloudAmb*.8,cir*.5*smoothstep(0.0,.25,dd.y)); }
  float hz=smoothstep(.015,.20,dd.y); float ca=dens*hz*(.92), open=1.0-smoothstep(.55,.92,cover);
  if(uSkyOnly<.5){ vec3 st=vec3(0.0); if(aNight.x>.001) st+=stars(d)*aNight.x*smoothstep(-.02,.2,d.y)*.034; if(aNight.y>.001) st+=aurora(d)*aNight.y*.2;
    float mm=dot(d,aMoon); if(mm>.9995&&aMoonCol.r>0.0&&open>.01){ vec3 mx=normalize(cross(vec3(0,1,0),aMoon)), my=cross(aMoon,mx); vec2 m=vec2(dot(d,mx),dot(d,my))/.0082; float r2=dot(m,m); if(r2<1.0){ vec3 mn=vec3(m,sqrt(1.0-r2)); float a=aNight.z*6.28318; float lit=sat(dot(mn,vec3(sin(a),.08,-cos(a)))*3.0); float mare=.55+.6*texture(tNoise,m*.16+.31).r; float ed=smoothstep(1.0,.86,r2); c=mix(c,c*.6,ed*open); c+=aMoonCol*(lit*mare+.012)*ed*open; } }
    c+=(aMoonCol*.0045*pow(sat(mm),900.0)+aMoonCol*.0009*pow(sat(mm),40.0))*open; c+=st*(1.0-ca)*open;
    float sd=smoothstep(.99995,.99998,mu); c+=aSunDisc*sd*(1.0-ca)*(1.0-aPar.w); c+=aSunDisc*.0006*pow(sat(mu),220.0)*(1.0-ca*.7); }
  c=mix(c,cc,ca); if(aBolt.w>.001){ float b=pow(sat(dot(dd,normalize(aBolt.xyz))),5.0); c+=vec3(.75,.82,1.0)*aBolt.w*(b*(.35+dens)+.12); }
  c=mix(c,lut(normalize(vec3(d.x,.02,d.z))),sat(1.0-exp(-uFog.x*1500.0*exp(-up*26.0)))*smoothstep(.22,.0,d.y)); if(aBolt.w>.001) c+=stroke(d)*aBolt.w*1.1;
  gl_FragColor=vec4(min(c*uExposure,vec3(60.0)),1.0);
}`;

// CPU twin of scat(), coarser
const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
function scatCPU(d, s, E, bm, out) {
  const oy = RG + 300, tr = (oyy, dx, dy, dz, r) => { const b = oyy * dy, h = b * b - (oyy * oyy - r * r); return h < 0 ? [1e9, -1e9] : [-b - Math.sqrt(h), -b + Math.sqrt(h)]; };
  const T = tr(oy, d.x, d.y, d.z, RT), G = tr(oy, d.x, d.y, d.z, RG); let tm = T[1]; if (G[0] > 0) tm = Math.min(tm, G[0]);
  const mu = d.x * s.x + d.y * s.y + d.z * s.z, pr = 0.0597 * (1 + mu * mu), g = 0.78, pm = 0.1194 * ((1 - g * g) * (1 + mu * mu)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));
  let oa = 0, ob = 0, oc = 0, pt = 0, R = 0, Gc = 0, B = 0; const STEPS = 10;
  for (let i = 0; i < STEPS; i++) { const q = (i + 1) / STEPS, tt = tm * q * q, ds = tt - pt, t = pt + ds * 0.5; pt = tt; const px = d.x * t, py = oy + d.y * t, pz = d.z * t, rr = Math.sqrt(px * px + py * py + pz * pz), h = Math.max(rr - RG, 0);
    const da = Math.exp(-h / HR) * ds, db = Math.exp(-h / HM) * ds, dc = Math.max(0, 1 - Math.abs(h - HO) / 15000) * ds; oa += da; ob += db; oc += dc;
    const b = px * s.x + py * s.y + pz * s.z, hg = b * b - (rr * rr - RG * RG), sh = hg > 0 && -b - Math.sqrt(hg) > 0 ? 0 : 1, sl = (-b + Math.sqrt(Math.max(0, b * b - (rr * rr - RT * RT)))) / 4; let la = 0, lb = 0, lc = 0;
    for (let j = 0; j < 4; j++) { const t2 = (j + 0.5) * sl, x = px + s.x * t2, y = py + s.y * t2, z = pz + s.z * t2, hh = Math.max(Math.sqrt(x * x + y * y + z * z) - RG, 0); la += Math.exp(-hh / HR) * sl; lb += Math.exp(-hh / HM) * sl; lc += Math.max(0, 1 - Math.abs(hh - HO) / 15000) * sl; }
    const ms = smooth(-0.12, 0.1, b / rr) * 0.021;
    for (let c = 0; c < 3; c++) { const tv = Math.exp(-(BR[c] * oa + bm * 1.1 * ob + BO[c] * oc)), ta = sh * Math.exp(-(BR[c] * la + bm * 1.1 * lb + BO[c] * lc)), v = tv * (ta * (BR[c] * da * pr + bm * db * pm) + Math.exp(-(BR[c] * Math.min(la, 1.3e5) * 0.22 + BO[c] * Math.min(lc, 1.6e5) * 0.9)) * ms * (BR[c] * da + bm * db)); if (c === 0) R += v; else if (c === 1) Gc += v; else B += v; } }
  out.x += R * E; out.y += Gc * E; out.z += B * E; return out;
}
function transCPU(s, bm) { // sunlight reaching the ground
  const oy = RG + 200, b = oy * s.y, tl = -b + Math.sqrt(Math.max(0, b * b - (oy * oy - RT * RT))), n = 14; let a = 0, m = 0, o = 0, pt = 0; const bh = b * b - (oy * oy - RG * RG); if (bh > 0 && -b - Math.sqrt(bh) > 0) return [0, 0, 0];
  for (let i = 0; i < n; i++) { const q = (i + 1) / n, tt = tl * q * q, ds = tt - pt, t = pt + ds / 2; pt = tt; const x = s.x * t, y = oy + s.y * t, z = s.z * t, h = Math.max(Math.sqrt(x * x + y * y + z * z) - RG, 0); a += Math.exp(-h / HR) * ds; m += Math.exp(-h / HM) * ds; o += Math.max(0, 1 - Math.abs(h - HO) / 15000) * ds; }
  return [0, 1, 2].map((c) => Math.exp(-(BR[c] * a + bm * 1.1 * m + BO[c] * o)));
}
const DIRS = []; for (let e = 0; e < 4; e++) for (let a = 0; a < 6; a++) { const el = [0.07, 0.32, 0.72, 1.25][e], az = (a + e * 0.5) / 6 * TAU; DIRS.push({ x: Math.cos(el) * Math.cos(az), y: Math.sin(el), z: Math.cos(el) * Math.sin(az), w: [0.32, 0.6, 0.5, 0.26][e] }); }

export class Sky {
  constructor(renderer) {
    this.renderer = renderer; this.sun = new THREE.Vector3(0, 1, 0); this.moon = new THREE.Vector3(0, -1, 0); this.light = new THREE.Vector3(0, 1, 0);
    this.rt = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    U.tSky.value = this.rt.texture;
    const u = this.u = { ...U, aSun: { value: this.sun }, aMoon: { value: this.moon }, aPar: { value: new THREE.Vector4(4e-6, 0, 0, 0) }, aOver: { value: new THREE.Vector3() }, aGlow: { value: new THREE.Vector3() }, aSunDisc: { value: new THREE.Vector3() }, aCloudSun: { value: new THREE.Vector3() }, aCloudAmb: { value: new THREE.Vector3() }, aCloud: { value: new THREE.Vector4(0.4, 0, 0.5, 0.4) }, aNight: { value: new THREE.Vector4() }, aMoonCol: { value: new THREE.Vector3() }, aBolt: { value: new THREE.Vector4() }, aLat: { value: new THREE.Vector2(0.7276, 0.6860) }, aCloudOff: { value: new THREE.Vector2() } };
    const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); quad.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.lutScene = new THREE.Scene(); const { tSky, ...noSky } = u; this.lutScene.add(new THREE.Mesh(quad, new THREE.ShaderMaterial({ vertexShader: FSQ, fragmentShader: LUT_FS, uniforms: noSky, depthTest: false, depthWrite: false }))); this.lutScene.children[0].frustumCulled = false; this.cam = new THREE.Camera();
    const dome = new THREE.Mesh(quad, new THREE.ShaderMaterial({ name: 'sky', vertexShader: `varying vec3 vDir; uniform mat4 uInvP; void main(){ vec3 v=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.0); vDir=transpose(mat3(viewMatrix))*v; gl_Position=vec4(position.xy,1.0,1.0); }`, fragmentShader: DOME_FS, uniforms: u, depthWrite: false, depthFunc: THREE.LessEqualDepth }));
    dome.frustumCulled = false; dome.renderOrder = 50; this.dome = dome; this.timer = 0; this.exposure = 1; this.sunE = 0; this.ambLum = 0.2; this.bolt = 0; this.boltDir = new THREE.Vector3(0, 0.3, -1); this.sh = [v3(), v3(), v3(), v3()]; this.cur = null;
  }
  // Where on earth and when in the year: lat in degrees, doy = day of the year on day 1, noon = clock time at which the sun stands highest
  setPlace(o = W.sky) { this.at = { lat: o.lat, doy: o.doy, noon: o.noon ?? 12, moon: o.moon ?? 0.13 }; const l = o.lat * Math.PI / 180; this.sl = Math.sin(l); this.cl = Math.cos(l); this.u.aLat.value.set(this.sl, this.cl); this.force = true; }
  place(hour, day) { // hour 0..24, day 1 onwards
    if (!this.at) this.setPlace(); const { sl, cl, at } = this, n = day - 1 + hour / 24, decl = -23.44 * Math.cos((at.doy + day - 1 + 10) / 365.24 * TAU) * Math.PI / 180, H = (hour - at.noon) / 24 * TAU;
    const set = (v, dec, h) => { const s = Math.sin(dec), c = Math.cos(dec), y = sl * s + cl * c * Math.cos(h), n = cl * s - sl * c * Math.cos(h), e = -c * Math.sin(h); v.set(e, y, -n).normalize(); };
    set(this.sun, decl, H); this.phase = (at.moon + n * 0.0339) % 1; set(this.moon, decl * 0.4 + 0.4 * Math.sin(-0.467 + (day - 1) * 0.2301), H - this.phase * TAU); this.hour = hour; this.day = day; this.starRot = (hour + day * 24) / 23.93 * TAU;
  }
  daylight(day) { const at = this.at || W.sky, d = -23.44 * Math.cos((at.doy + day - 1 + 10) / 365.24 * TAU) * Math.PI / 180, l = at.lat * Math.PI / 180, c = clamp((Math.sin(-0.0145) - Math.sin(l) * Math.sin(d)) / (Math.cos(l) * Math.cos(d)), -1, 1), h = Math.acos(c) / TAU * 24; return { rise: (at.noon ?? 12) - h, set: (at.noon ?? 12) + h, hours: 2 * h }; }
  update(dt, w) { // w = weather snapshot {cover, rain, snow, fogDensity, mist, haze, aurora, thunder, cloudDensity}
    this.u.aCloudOff.value.x += dt * w.windX * (0.00035 + 0.0012 * w.wind); this.u.aCloudOff.value.y += dt * w.windZ * (0.00035 + 0.0012 * w.wind);
    this.bolt = Math.max(0, this.bolt - dt * 5.5); const fl = this.bolt > 0 ? this.bolt * (0.55 + 0.45 * Math.sin(this.bolt * 47)) : 0; this.u.aBolt.value.set(this.boltDir.x, this.boltDir.y, this.boltDir.z, fl * 1.4 * this.flashK()); setG('uFlash', fl * 1.1 * this.flashK());
    this.timer -= dt; if (this.timer > 0 && !this.force) return; this.timer = 0.12; this.force = false; this.compute(w); this.render();
  }
  flashK() { return Math.min(1, 2 / Math.max(2, this.exposure)) * (this.soft ? 0.25 : 1); } // lightning is judged against what the eyes are used to
  compute(w) {
    const { sun, moon, u } = this, cover = w.cover, bm = lerp(2.6e-6, 1.6e-5, clamp(w.haze)), ts = transCPU(sun, bm), tm = moon.y > 0 ? transCPU(moon, bm) : [0, 0, 0];
    const lit = 0.5 - 0.5 * Math.cos(this.phase * TAU), moonE = moon.y > -0.05 ? E0 * 0.0024 * Math.pow(lit, 1.6) : 0, block = Math.pow(1 - smooth(0.45, 1, cover), 1.7) * (1 - 0.75 * w.rain) * (1 - 0.6 * w.snow);
    const sE = E0 / Math.PI * block * smooth(-0.012, 0.03, sun.y), useMoon = sun.y < -0.035; this.useMoon = useMoon; const tl = transCPU(sun, lerp(bm, 3e-6, 0.3)), tY = tl[0] * 0.3 + tl[1] * 0.55 + tl[2] * 0.15, low = lerp(0.2, 0, smooth(0.03, 0.34, sun.y)); // eyes discount part of the red of a low sun
    const mE = moonE / Math.PI * block * smooth(0, 0.09, moon.y); const L = useMoon ? tm.map((t, i) => t * mE * [0.78, 0.9, 1.18][i]) : tl.map((t) => lerp(t, tY, low) * sE);
    this.light.copy(useMoon ? moon : sun); if (this.light.y < 0.03) { this.light.y = 0.03; this.light.normalize(); }
    setGv('uSunDir', this.light); setG('uSunCol', ...L); this.sunE = L[0] * 0.3 + L[1] * 0.55 + L[2] * 0.15;
    // overcast luminance: light that gets through the deck
    const day = Math.max(0, sun.y), diff = 0.05 + 1.15 * Math.pow(day, 0.85), thick = lerp(1, 0.36, clamp(w.cloudDensity)), tw = smooth(-0.16, 0.02, sun.y); const ov = [diff * 0.93, diff * 0.985, diff * 1.06].map((c) => c * thick * (0.12 + tw) * smooth(-0.14, 0.05, sun.y) * 0.62 + (moonE * lit * 0.012 * smooth(0, 0.2, moon.y) + 3.4e-4) * thick); u.aOver.value.set(...ov);
    u.aPar.value.set(bm, moonE > 0 ? moonE : 0, cover, w.rain); u.aGlow.value.setScalar(0);
    const d = v3(), sh = [v3(), v3(), v3(), v3()], cv = smooth(0.35, 1, cover) * 0.96; let W = 0; const zen = v3(), hor = v3(); let hw = 0;
    for (const q of DIRS) { d.x = 0; d.y = 0; d.z = 0; scatCPU(q, sun, E0, bm, d); if (moonE > 0) scatCPU(q, moon, moonE, bm, d); d.x += 2.7e-4; d.y += 3.4e-4; d.z += 5.5e-4; const o = 0.82 + 0.24 * q.y; d.x = lerp(d.x, ov[0] * o, cv); d.y = lerp(d.y, ov[1] * o, cv); d.z = lerp(d.z, ov[2] * o, cv); const part = clamp(cover * 1.6) * (1 - cv) * 0.3, cl = L[1] * 0.16; d.x += part * cl; d.y += part * cl; d.z += part * cl;
      const ww = q.w; W += ww; const add = (s, k) => { s.x += d.x * k; s.y += d.y * k; s.z += d.z * k; }; add(sh[0], ww); add(sh[1], ww * q.x); add(sh[2], ww * q.y); add(sh[3], ww * q.z); if (q.y > 0.9) add(zen, 1 / 6); if (q.y < 0.3) { add(hor, 1 / 6); hw++; } }
    // hemisphere average -> irradiance/pi with a warm bounce from the forest floor
    const g = [0.105, 0.085, 0.055], sunUp = Math.max(0, this.light.y), k0 = 1 / W, out = [v3(), v3(), v3(), v3()]; const bn = [g[0] * (L[0] * sunUp + sh[0].x * k0), g[1] * (L[1] * sunUp + sh[0].y * k0), g[2] * (L[2] * sunUp + sh[0].z * k0)];
    const mix = (s, k, f) => { s.x += f.x * k; s.y += f.y * k; s.z += f.z * k; }; mix(out[0], k0 * 0.5, sh[0]); mix(out[1], k0 * 0.5, sh[1]); mix(out[2], k0 * 0.5, sh[0]); mix(out[3], k0 * 0.5, sh[3]); out[0].x += bn[0] * 0.5; out[0].y += bn[1] * 0.5; out[0].z += bn[2] * 0.5; out[2].x -= bn[0] * 0.5; out[2].y -= bn[1] * 0.5; out[2].z -= bn[2] * 0.5;
    for (const q of out) { const l = q.x * 0.3 + q.y * 0.55 + q.z * 0.15, k = lerp(0.72, 0.34, smooth(0.02, 0.3, sun.y)); q.x += (l - q.x) * k; q.y += (l - q.y) * k; q.z += (l - q.z) * k; } // the eye discounts some of the blue of skylight
    { const k = 1 + 1.7 * (1 - smooth(-0.13, 0.02, sun.y)); for (const q of out) { q.x *= k; q.y *= k; q.z *= k; } } // dark-adapted eyes: starlight reads a little brighter than it measures
    for (let i = 0; i < 4; i++) setGv('uSH' + i, out[i]); setGv('uZenith', zen); setGv('uHorizon', hor); this.zen = zen; this.hor = hor; this.sh = out;
    this.ambLum = (out[0].x + out[2].x) * 0.3 + (out[0].y + out[2].y) * 0.55 + (out[0].z + out[2].z) * 0.15; this.night = 1 - smooth(-0.13, 0.04, sun.y); setG('uNight', this.night);
    u.aSunDisc.value.set(ts[0], ts[1], ts[2]).multiplyScalar(900 * smooth(-0.02, 0.01, sun.y)); const cs = useMoon ? 1.0 : 1.0; u.aCloudSun.value.set(L[0], L[1], L[2]).multiplyScalar(0.62 * cs / Math.max(block, 0.12) * lerp(1, 0.25, smooth(0.5, 1, cover))); u.aCloudAmb.value.set(out[0].x + out[2].x, out[0].y + out[2].y, out[0].z + out[2].z).multiplyScalar(lerp(1.05, 0.62, clamp(w.cloudDensity))); if (cv > 0) u.aCloudAmb.value.lerp(new THREE.Vector3(...ov).multiplyScalar(0.98), cv);
    u.aCloud.value.set(cover, 0, w.cloudDensity, w.cirrus ?? 0.35); u.aNight.value.set(smooth(0.02, -0.16, sun.y) * (1 - 0.35 * lit * smooth(0, 0.3, moon.y)), w.aurora * smooth(-0.1, -0.2, sun.y), this.phase, this.starRot); u.aMoonCol.value.set(1, 0.95, 0.86).multiplyScalar(moon.y > -0.02 ? lerp(0.25, 0.11, smooth(-0.1, 0.1, sun.y) * 0 + this.night) * 1.4 : 0);
    setG('uCloudCover', cover); setG('uCloudShadow', (1 - smooth(0.62, 0.95, cover)) * smooth(0.12, 0.35, cover) * 0.72);
  }
  render() { const r = this.renderer, old = r.getRenderTarget(); r.setRenderTarget(this.rt); r.render(this.lutScene, this.cam); r.setRenderTarget(old); }
  strike(dir, power = 1) { this.bolt = power; this.boltDir.copy(dir); }
}
