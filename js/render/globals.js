// One shared block of per-frame values for every material, plus the GLSL that uses it.
import * as THREE from '../../vendor/three.module.js';

const defs = [], where = {}; let row = 0, col = 0;
const slot = (name, size, count = 1) => {
  if (count > 1 || size === 4) { if (col) { row++; col = 0; } where[name] = row * 4; defs.push(count > 1 ? `#define ${name}(i) uG[${row}+(i)]` : `#define ${name} uG[${row}]`); row += count; return; }
  if (col + size > 4) { row++; col = 0; } where[name] = row * 4 + col; defs.push(`#define ${name} uG[${row}].${'xyzw'.substr(col, size)}`); col += size; if (col === 4) { row++; col = 0; } };
slot('uCam', 3); slot('uTime', 1);
slot('uSunDir', 3); slot('uExposure', 1);
slot('uSunCol', 3); slot('uWet', 1);
slot('uSH0', 3); slot('uSnow', 1);
slot('uSH1', 3); slot('uFrost', 1);
slot('uSH2', 3); slot('uCloudCover', 1);
slot('uSH3', 3); slot('uCloudShadow', 1);
slot('uZenith', 3); slot('uRain', 1);
slot('uHorizon', 3); slot('uNight', 1);
slot('uFog', 4);                       // density, height falloff, base height, mist amount
slot('uWind', 4);                      // dir x, dir z, strength 0..1, travelled distance
slot('uShadow', 4);                    // near radius, normal bias, texel, far enabled
slot('uSpotPos', 3); slot('uSpotOn', 1);
slot('uSpotDir', 3); slot('uLocalN', 1);
slot('uSpotCol', 3); slot('uSpotRange', 1);
slot('uLP', 4, 4); slot('uLC', 4, 4);
slot('uRes', 2); slot('uNear', 1); slot('uFar', 1);
slot('uCab', 4);                       // the cabin: x, z, cos, sin of its heading
slot('uCabO', 4);                      // floor height, door opening 0..1, exists, -
slot('uLeafFall', 1); slot('uFlash', 1); slot('uDetail', 1); slot('uSkyOnly', 1);
slot('uLand', 1);                      // 1 = the land itself throws shade (landsun.js)
slot('uSee', 4);                       // the man, while the picture is taken from outside him: place, how much
if (col) row++;
export const GN = row, GD = new Float32Array(row * 4);
export const setG = (name, ...v) => { const o = where[name]; for (let i = 0; i < v.length; i++) GD[o + i] = v[i]; };
export const setGv = (name, v, i = 0, w) => { const o = where[name] + i * 4; GD[o] = v.x ?? v.r; GD[o + 1] = v.y ?? v.g; GD[o + 2] = v.z ?? v.b; if (w !== undefined) GD[o + 3] = w; };
export const getG = (name) => GD[where[name]];
export const daylightNow = () => { const l = (n) => { const o = where[n]; return GD[o] * 0.3 + GD[o + 1] * 0.59 + GD[o + 2] * 0.11; }; return l('uSH0') + 0.5 * l('uSunCol') * Math.max(0, GD[where.uSunDir + 1]) + 1e-6; }; // roughly how much light falls on open ground

export const blank = new THREE.DataTexture(new Uint8Array([128, 128, 0, 0]), 1, 1); blank.needsUpdate = true;
export const SM = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()]; // from the world into the near, the far and the lamp's shadow map
// The values above lie in one block of memory on the graphics card. Every material reads that block, so they are sent once when something has changed, and not again for every single thing that is drawn.
export class Shared {
  constructor(gl) { this.gl = gl; this.now = new Float32Array(GN * 4 + 48); this.sent = new Float32Array(this.now.length).fill(NaN); this.k = 0; this.ring = Array.from({ length: 16 }, () => { const b = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, b); gl.bufferData(gl.UNIFORM_BUFFER, this.now.byteLength, gl.DYNAMIC_DRAW); return b; }); }
  flush() { // before anything is drawn
    const { gl, now, sent } = this, n = GN * 4; now.set(GD); for (let i = 0; i < 3; i++) now.set(SM[i].elements, n + i * 16); let same = true; for (let i = 0; i < now.length; i++) if (now[i] !== sent[i]) { same = false; break; } if (same) return;
    sent.set(now); const b = this.ring[this.k = (this.k + 1) % this.ring.length]; gl.bindBuffer(gl.UNIFORM_BUFFER, b); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, now); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, b); // a different piece each time, because the last one may still be in use
  }
}
export const U = { tMapN: { value: blank }, tSky: { value: blank }, tNoise: { value: blank }, tLand: { value: blank }, tShN: { value: null }, tShF: { value: null }, tShS: { value: null } };

export const quality = { PCF: 8, FARSHADOW: 1, SPOTSHADOW: 1, LAYERS: 3, A2C: 1, LITE: 0 }; // LITE = the short way round in the shaders, for phones and tablets
const mats = new Set();
const qdef = (d) => { d.PCF = quality.PCF; d.FARSHADOW = quality.FARSHADOW; d.SPOTSHADOW = quality.SPOTSHADOW; d.LAYERS = quality.LAYERS; d.A2C = quality.A2C; d.LITE = quality.LITE; return d; };
export const eq = (m) => { m.depthFunc = THREE.EqualDepth; m.depthWrite = false; m.alphaToCoverage = false; m.userData.cutout = false; m.defines.EQ = 1; return m; }; // colour pass after a depth-only pass
export function applyQuality(q) { Object.assign(quality, q); for (const m of mats) { qdef(m.defines); if (m.userData.cutout) m.alphaToCoverage = !!quality.A2C; m.needsUpdate = true; } }

export const COMMON = /* glsl */`
#define PI 3.14159265
layout(std140) uniform Shared { vec4 uG[${GN}]; mat4 uSM[3]; };
${defs.join('\n')}
uniform sampler2D tMapN, tNoise;
vec2 mapUV(vec2 xz){ return (xz + 512.5) / 1025.0; }
float sat(float x){ return clamp(x,0.0,1.0); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
`;
export const COMMON_FS = /* glsl */`
precision highp sampler2DShadow;
uniform sampler2D tSky, tLand; uniform sampler2DShadow tShN, tShF, tShS;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float dith(){ return ign(gl_FragCoord.xy+5.588238*floor(mod(uTime*60.0,32.0))); }
float clearView(vec3 w, float q){ if(uSee.w<=0.0) return 1.0; vec3 k=uSee.xyz-uCam, r=w-uCam; float t=dot(r,k)/max(dot(k,k),.01); if(t<=0.0||t>=1.0) return 1.0; float R=.22+.74*t; return 1.0-uSee.w*(1.0-smoothstep(.90,1.0,t))*(1.0-smoothstep(R*.70,R*1.15,length(r-k*t)+q)); } /* leaves between the lens and the man it follows thin out one by one */
vec3 skyAt(vec3 d){ d.y=max(d.y,0.0); vec2 p=d.xz/(abs(d.x)+d.y+abs(d.z)); return texture(tSky, (vec2(p.x+p.y,p.y-p.x)*.5+.5)*.992+.004).rgb; }
vec3 fogged(vec3 c, vec3 wp){
  vec3 v=wp-uCam; float d=length(v), b=uFog.y, q=v.y*b; float k=abs(q)>1e-3?(1.0-exp(-q))/q:1.0;
  float t=uFog.x*exp(-b*max(uCam.y-uFog.z,-20.0))*k*d; float f=1.0-exp(-t);
  return mix(c, skyAt(normalize(v+vec3(0,.02*d,0))), f);
}
vec4 outc(vec3 c, vec3 wp, float a){ return vec4(min(fogged(c,wp)*uExposure, vec3(60.0)), a); }
vec3 ambient(vec3 n){ return max(uSH0+uSH1*n.x+uSH2*n.y+uSH3*n.z, vec3(0.0)); }
float inCab(vec3 p){ vec2 d=p.xz-uCab.xy; vec2 l=vec2(d.x*uCab.z-d.y*uCab.w,d.x*uCab.w+d.y*uCab.z); return uCabO.z*step(abs(l.x),2.10)*step(abs(l.y),2.50)*step(uCabO.x-.25,p.y)*step(p.y,uCabO.x+3.9-abs(l.x)*.72); }
vec3 cabDay(vec3 p, vec3 n){ // daylight that comes in through the window and the open door, bounced once off the floor
  vec3 N=vec3(uCab.w,0.0,uCab.z), T=vec3(uCab.z,0.0,-uCab.w), o=vec3(uCab.x,uCabO.x,uCab.y)+N*2.62, sky=max(ambient(normalize(N+vec3(0.0,.3,0.0))),vec3(0.0)); float e=0.0;
  { vec3 v=o+T*1.0+vec3(0.0,1.52,0.0)-p; float r=dot(v,v)+.35; v*=inversesqrt(r); e+=1.15*max(dot(v,N),0.0)*sat(dot(n,v)*.7+.3)/r; }
  { vec3 v=o-T*.87+vec3(0.0,.95,0.0)-p; float r=dot(v,v)+.5; v*=inversesqrt(r); e+=uCabO.y*1.7*max(dot(v,N),0.0)*sat(dot(n,v)*.7+.3)/r; }
  return sky*e*.75; }
vec3 skySpec(vec3 r, float rough){ float t=sat(r.y*.5+.5); vec3 c=mix(uHorizon*.28, mix(uHorizon,uZenith,sqrt(sat(r.y))), smoothstep(-.35*rough-.05,.35*rough+.05,r.y)); return c; }
float cloudShade(vec3 wp){ if(uCloudShadow<.01) return 1.0; vec2 q=(wp.xz+uSunDir.xz/max(uSunDir.y,.15)*max(260.0-wp.y,0.0))*.0011+uWind.xy*uWind.w*-.00022; float n=texture(tNoise,q).r*.65+texture(tNoise,q*2.7).r*.35; return 1.0-uCloudShadow*smoothstep(.62-uCloudCover*.42,.78-uCloudCover*.36,n); }
const vec2 PD[12]=vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
/* where the near shadow is read, in texels: fixed patterns, turned a little, that leave no grain on smooth snow */
#if PCF<5
#define PN 4
const vec2 PK[4]=vec2[4](vec2(-1.05,-.62),vec2(.62,-1.05),vec2(1.05,.62),vec2(-.62,1.05));
#elif PCF<7
#define PN 5
const vec2 PK[5]=vec2[5](vec2(0.0),vec2(-1.36,-.58),vec2(.58,-1.36),vec2(1.36,.58),vec2(-.58,1.36));
#else
#define PN 9
const vec2 PK[9]=vec2[9](vec2(0.0),vec2(-1.20,-.52),vec2(.52,-1.20),vec2(1.20,.52),vec2(-.52,1.20),vec2(-.68,-1.72),vec2(1.72,-.68),vec2(.68,1.72),vec2(-1.72,.68));
#endif
float landVis(vec3 wp, vec3 n){ return uLand>.5?smoothstep(-1.4,min(.7,.8*uSunDir.y/max(length(uSunDir.xz),.01)),wp.y+n.y*.3-texture(tLand,mapUV(wp.xz+n.xz*.6)).r):1.0; } /* the shade of hills and cliffs, see landsun.js */
float mapVis(vec3 wp, vec3 n, float can){
  vec3 p=wp+n*uShadow.y; vec3 a=(uSM[0]*vec4(p,1.0)).xyz; vec2 e=abs(a.xy-.5); float m=max(e.x,e.y); float s=1.0; float far=smoothstep(.40,.485,m);
  if(m<.49){ s=0.0; for(int i=0;i<PN;i++) s+=texture(tShN, vec3(a.xy+PK[i]*uShadow.z, a.z)); s/=float(PN); }
  if(far>0.0){ float f=1.0-.82*can;
  #if FARSHADOW
    vec3 b=(uSM[1]*vec4(wp+n*.5,1.0)).xyz; vec2 g=abs(b.xy-.5); float mm=max(g.x,g.y); if(mm<.495){ float t=.0011; float q=(texture(tShF,vec3(b.xy+vec2(-t,-t*.4),b.z))+texture(tShF,vec3(b.xy+vec2(t*.4,-t),b.z))+texture(tShF,vec3(b.xy+vec2(t,t*.4),b.z))+texture(tShF,vec3(b.xy+vec2(-t*.4,t),b.z)))*.25; f=mix(q,f,smoothstep(.43,.495,mm)); }
  #endif
    s=mix(s,f,far); }
  return s;
}
float sunVis(vec3 wp, vec3 n, float can){ float l=landVis(wp,n); return l>0.0?l*mapVis(wp,n,can):0.0; }
float spotVis(vec3 wp, vec3 n){
  #if SPOTSHADOW
  vec4 a=uSM[2]*vec4(wp+n*.03,1.0); vec3 q=a.xyz/a.w; if(a.w<=0.0||q.x<0.0||q.y<0.0||q.x>1.0||q.y>1.0) return 1.0; float r=6.2832*ign(gl_FragCoord.xy+7.0); mat2 R=mat2(cos(r),sin(r),-sin(r),cos(r)); float s=0.0; for(int i=0;i<4;i++) s+=texture(tShS, vec3(q.xy+R*PD[i]*.0022, q.z-.0006)); return s*.25;
  #else
  return 1.0;
  #endif
}
float ggx(float nh,float nv,float nl,float r){ float a=max(r*r,.002), a2=a*a; float d=nh*nh*(a2-1.0)+1.0; float D=a2/(d*d); float k=a*.5; float V=.25/((nv*(1.0-k)+k)*(nl*(1.0-k)+k)); return D*V; }
struct Surf{ vec3 alb; vec3 n; float rough; float ao; float trans; float f0; float metal; float fuzz; };
vec3 localLight(Surf s, vec3 wp, vec3 V, vec3 F0, vec3 dif){
  vec3 o=vec3(0.0); int c=int(uLocalN+.5); if(s.trans>0.0) dif=mix(vec3(dot(dif,vec3(.34,.56,.10))),dif,dif.g>dif.r?.56:.86); /* needles look greyer by lamplight */
  for(int i=0;i<4;i++){ if(i>=c) break; vec4 lp=uLP(i); vec3 L=lp.xyz-wp; float d2=dot(L,L); float w=sat(1.0-pow(d2/(lp.w*lp.w),2.0)); if(w<=0.0) continue; L*=inversesqrt(d2);
  #ifdef VIEWMODEL
    float at=w*w/(d2+1.1);
  #else
    float at=w*w/(d2+.12);
  #endif
    float nl=dot(s.n,L); vec3 E=uLC(i).rgb*at; float dl=sat(nl); o+=E*dif*(dl+s.trans*sat(-nl)*.8+.06); if(dl>0.0){ vec3 H=normalize(L+V); o+=E*F0*ggx(sat(dot(s.n,H)),sat(dot(s.n,V))+.02,dl,max(s.rough,.12))*dl; } }
  #ifdef VIEWMODEL
  o+=dif*uSpotCol*uSpotOn*.0011*(.7-.3*s.n.y); // the hand behind the lamp only gets what comes back off the ground
  #else
  if(uSpotOn>.001){ vec3 L=uSpotPos-wp; float d2=dot(L,L), d=sqrt(d2); L/=d; float ca=dot(-L,uSpotDir); if(ca>.70&&d<uSpotRange){ float an=acos(min(ca,1.0)); float hot=exp(-an*an*130.0), spill=smoothstep(.62,.30,an)*.11+smoothstep(.44,.40,an)*.035; float ring=exp(-pow((an-.235)*42.0,2.0))*.05; float w=sat(1.0-pow(d/uSpotRange,4.0)); vec3 E=uSpotCol*uSpotOn*(hot+spill+ring)*w*w/(d2+1.4); float nl=dot(s.n,L), dl=sat(nl); if(max(E.r,E.g)>1e-5){ E*=spotVis(wp,s.n); o+=E*dif*(dl+s.trans*sat(-nl)*.7); vec3 H=normalize(L+V); o+=E*F0*ggx(sat(dot(s.n,H)),sat(dot(s.n,V))+.02,dl,max(s.rough,.16))*dl; } } }
  #endif
  return o;
}
vec3 shade(Surf s, vec3 wp, float vis /*sky visibility*/, float sun /*sun visibility*/){
  vec3 V=normalize(uCam-wp); vec3 F0=mix(vec3(s.f0),s.alb,s.metal); vec3 dif=s.alb*(1.0-s.metal); float nl=dot(s.n,uSunDir), nv=sat(dot(s.n,V))+.02; if(s.trans>0.0) nv=max(nv,.55); vec3 c=vec3(0.0);
  float dl=sat(nl); vec3 S=uSunCol*sun;
  if(s.trans>0.0){ float bk=sat(-nl*.8+.2), thru=pow(sat(dot(-V,uSunDir)),6.0); c+=S*dif*(sat(nl*.75+.25)*.95 + s.trans*(bk*.75+thru*.95)*vec3(1.06,1.0,.66)); }
  else c+=S*dif*dl;
  if(dl>0.0&&sun>0.001){ vec3 H=normalize(uSunDir+V); float vh=sat(dot(V,H)); vec3 F=F0+(max(vec3(1.05-s.rough),F0)-F0)*pow(1.0-vh,5.0); /* felt and bark do not turn to glass against the sun */ if(s.trans>0.0) F=min(F,vec3(.12))*.45; c+=S*F*ggx(sat(dot(s.n,H)),nv,dl,s.rough)*dl*PI; }
  vec3 A=ambient(s.n)*vis*s.ao; if(s.trans>0.0) A+=ambient(-s.n)*vis*(.35+.65*s.ao)*s.trans*.45; c+=A*dif;
  vec3 R=reflect(-V,s.n); vec3 Fa=F0+(max(vec3(1.0-s.rough),F0)-F0)*pow(1.0-nv,5.0); float so=sat(pow(nv+s.ao*vis,exp2(-16.0*s.rough-1.0))-1.0+s.ao*vis); c+=skySpec(R,s.rough)*Fa*so*(1.0-.55*s.rough);
  if(s.fuzz>0.0){ float rim=pow(1.0-nv,3.0)*s.fuzz; c+=(A*1.1+S*(sat(nl*.5+.5)+pow(sat(dot(-V,uSunDir)),4.0)*.9)*.5)*mix(s.alb,vec3(1.0),.35)*rim; }
  if(uFlash>.001) c+=dif*uFlash*(.55+.45*s.n.y)*mix(.35,1.0,vis);
  return c+localLight(s,wp,V,F0,dif);
}
float snowK=1.0; /* how readily snow stays on this thing */
void weather(inout Surf s, float upness, float expo, float porous){
  float w=uWet*expo; s.alb*=mix(1.0,mix(.86,.56,porous),w); s.rough=mix(s.rough,mix(.32,.52,porous)*max(s.rough,.45)+.05,w*.85); s.f0=mix(s.f0,max(s.f0,.028),w);
  float sn=smoothstep(.12,.62,upness*1.4-(1.0-uSnow)*1.28-uSnow*.32)*step(.002,uSnow)*expo*snowK; if(sn>0.0){ s.alb=mix(s.alb,vec3(.80,.84,.90),sn); s.rough=mix(s.rough,.72,sn); s.trans*=1.0-sn; }
  if(uFrost>.001){ float fr=uFrost*sat(upness*.7+.35)*expo*.42*min(snowK,1.0); s.alb=mix(s.alb,vec3(.72,.78,.84),fr); s.rough=mix(s.rough,.6,fr); }
}
vec3 perturb(vec3 n, vec3 wp, vec2 uv, vec2 nxy, float k){ vec3 q0=dFdx(wp), q1=dFdy(wp); vec2 a=dFdx(uv), b=dFdy(uv); vec3 T=cross(q1,n)*a.x+cross(n,q0)*b.x, B=cross(q1,n)*a.y+cross(n,q0)*b.y; float m=max(dot(T,T),dot(B,B)); if(m<1e-20) return n; float i=inversesqrt(m); nxy*=k; return normalize(T*i*nxy.x+B*i*nxy.y+n*sqrt(max(.05,1.0-dot(nxy,nxy)))); }
`;
export const WIND = /* glsl */`
vec3 windBend(vec3 wp, vec3 base, float hn, float sway, float phase, float flutter){
  float g=texture(tNoise,(base.xz-uWind.xy*uWind.w*1.0)*.0045).r; float g2=texture(tNoise,(base.xz-uWind.xy*uWind.w*1.25)*.021).r; float s=uWind.z*(.25+1.35*g*g+.45*g2);
  vec3 d=vec3(uWind.x,0.0,uWind.y); float t=uTime; float ph=phase*6.2831;
  float trunk=(s*1.0+uWind.z*.25*sin(t*1.05+base.x*.13+base.z*.17))*hn*hn; vec3 o=d*trunk*.85; o.y-=trunk*trunk*.05;
  float b=sin(t*(1.7+phase)+ph+dot(base.xz,vec2(.3,.21)))*.5+sin(t*(3.1+phase*1.3)+ph*2.0)*.28; o+=(d*.6+vec3(.25,.55,.25))*b*sway*(.05+s*.62);
  float f=sin(t*(9.0+phase*5.0)+ph*4.0+wp.x*2.3+wp.y*1.9)*sin(t*6.3+wp.z*2.1+ph); o+=vec3(.5,.8,-.5)*f*flutter*(.012+s*.085); return o;
}
`;
export function makeMat({ name, vs, fs, uniforms = {}, defines = {}, cutout = false, ...rest }) {
  const m = new THREE.ShaderMaterial({ name, vertexShader: COMMON + vs, fragmentShader: COMMON + COMMON_FS + fs, uniforms: { ...U, ...uniforms }, defines: qdef({ ...defines }), ...rest });
  m.userData.cutout = cutout; if (cutout) m.alphaToCoverage = !!quality.A2C; mats.add(m); m.addEventListener('dispose', () => mats.delete(m)); return m;
}
export function makeDepth({ name, vs, fs, uniforms = {}, defines = {}, ...rest }) {
  return new THREE.ShaderMaterial({ name, vertexShader: COMMON + vs, fragmentShader: COMMON + fs, uniforms: { ...U, ...uniforms }, defines: { DEPTH: 1, ...defines }, colorWrite: false, ...rest });
}
