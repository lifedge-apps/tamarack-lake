// Frame pipeline: shadows -> reflection -> HDR scene -> ambient occlusion -> mist and light shafts -> bloom -> grade.
import * as THREE from '../../vendor/three.module.js';
import { COMMON, COMMON_FS, U, SM, Shared, GD, setG, setGv, getG, daylightNow } from './globals.js';
import { clamp, damp, lerp } from '../util.js';

const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const QVS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;
class Pass { constructor(fs, uniforms, defines = {}) { this.u = uniforms; this.mat = new THREE.ShaderMaterial({ vertexShader: QVS, fragmentShader: fs, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); const m = new THREE.Mesh(tri, this.mat); m.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(m); this.cam = new THREE.Camera(); }
  draw(r, target) { r.setRenderTarget(target); if (Pass.wipe) r.clear(true, false, false); r.render(this.scene, this.cam); } } // wipe: on a phone it costs nothing to clear a picture, but a lot to read back an old one that is painted over anyway
const val = (v) => ({ value: v });
const DEPTHF = `uniform sampler2D tDepth; uniform vec4 uProj; /* 1/P00, 1/P11, near, far */ float vz(float d){ float n=uProj.z,f=uProj.w; return n*f/(f-d*(f-n)); }`;

const AO_FS = /* glsl */`precision highp float; varying vec2 vUv; uniform vec4 uAO; /* w,h of target, radius, proj scale px */ ${DEPTHF}
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 vp(vec2 u, float z){ return vec3((u*2.0-1.0)*uProj.xy*z,-z); }
void main(){ float d=texture(tDepth,vUv).r; if(d<.06||d>.99999){ gl_FragColor=vec4(1.0,4000.0,0.0,1.0); return; } float z=vz(d); vec3 P=vp(vUv,z); vec2 px=1.0/uAO.xy;
  vec2 ux=vec2(px.x,0.0), uy=vec2(0.0,px.y); vec3 r=vp(vUv+ux,vz(texture(tDepth,vUv+ux).r)), l=vp(vUv-ux,vz(texture(tDepth,vUv-ux).r)), t=vp(vUv+uy,vz(texture(tDepth,vUv+uy).r)), b=vp(vUv-uy,vz(texture(tDepth,vUv-uy).r));
  vec3 dx=abs(r.z-P.z)<abs(P.z-l.z)?r-P:P-l, dy=abs(t.z-P.z)<abs(P.z-b.z)?t-P:P-b; vec3 n=normalize(cross(dx,dy)); float R=uAO.z*(1.0+z*.035), rp=min(uAO.w*R/z,uAO.y*.22); if(rp<1.5||z>140.0){ gl_FragColor=vec4(1.0,z,0.0,1.0); return; }
  float a=6.2832*ign(gl_FragCoord.xy), s=0.0; const int K=11; for(int i=0;i<K;i++){ float q=(float(i)+.5)/float(K); float an=a+q*6.2832*3.0; vec2 o=vec2(cos(an),sin(an))*rp*q; vec2 u=vUv+o*px; float dd=texture(tDepth,u).r; if(dd<.06) continue; vec3 Q=vp(u,vz(dd)); vec3 v=Q-P; float vv=dot(v,v), vn=dot(v,n)-.012*z*.12-.01; float f=max(R*R-vv,0.0); s+=f*f*f*max(vn/(vv+.02),0.0); }
  float ao=max(0.0,1.0-s*5.0/(pow(R,6.0)*float(K))); ao=mix(ao,1.0,smoothstep(80.0,140.0,z)); gl_FragColor=vec4(ao,z,0.0,1.0); }`;
const AOB_FS = /* glsl */`varying vec2 vUv; uniform sampler2D tA; uniform vec2 px; void main(){ vec2 c=texture(tA,vUv).rg; float s=0.0,w=0.0; for(int j=-2;j<2;j++) for(int i=-2;i<2;i++){ vec2 q=texture(tA,vUv+(vec2(i,j)+.5)*px).rg; float k=exp(-abs(q.g-c.g)/(c.g*.03+.02)); s+=q.r*k; w+=k; } gl_FragColor=vec4(w>.01?s/w:c.r,c.g,0.0,1.0); }`;

const VOL_FS = COMMON + COMMON_FS + /* glsl */`varying vec2 vUv; ${DEPTHF} uniform mat4 uInvV; uniform sampler2D tLake; uniform vec4 uVol; /* shaft, mist, max distance, moving */
#ifdef LEAN
float far(){ vec2 e=1.0/vec2(textureSize(tDepth,0)); float a=texture(tDepth,vUv-e).r, b=texture(tDepth,vUv+e).r, c=texture(tDepth,vUv+vec2(e.x,-e.y)).r, f=texture(tDepth,vUv+vec2(-e.x,e.y)).r, m=texture(tDepth,vUv).r, lo=max(min(a,b),min(c,f)), hi=min(max(a,b),max(c,f)); return max(min(lo,hi),min(max(lo,hi),m)); } // one dot in nine is worked out, so it takes the middle one of five depths: otherwise a speck of sky between the leaves would fog the leaves around it
#else
float far(){ return texture(tDepth,vUv).r; }
#endif
void main(){ float d=far(); if(d<.06){ gl_FragColor=vec4(0.0,0.0,0.0,1.0); return; } float z=d>.99999?uVol.z:vz(d); vec3 vd=vec3((vUv*2.0-1.0)*uProj.xy,-1.0); float len=length(vd); vec3 dir=(uInvV*vec4(vd/len,0.0)).xyz; float D=min(z*len,uVol.z); float mu=dot(dir,uSunDir); float g=.72; float ph=(1.0-g*g)/pow(1.0+g*g-2.0*g*mu,1.5)*.25+.18; vec3 am=ambient(vec3(0,1,0));
  float j=ign(gl_FragCoord.xy); vec3 L=vec3(0.0); float T=1.0, pt=0.0;
  for(int i=0;i<VSTEPS;i++){ float q=(float(i)+j)/float(VSTEPS); float t=D*pow(q,1.7); float dt=t-pt; if(i==0) dt=t; pt=t; vec3 p=uCam+dir*t; 
    float den=0.0; if(uVol.y>.002){ vec4 lk=texture(tLake,mapUV(p.xz)); float hh=p.y-lk.g*64.0*.6; float n=texture(tNoise,p.xz*.006-uWind.xy*uWind.w*.004+vec2(0.0,p.y*.012)).r, n2=texture(tNoise,p.xz*.021-uWind.xy*uWind.w*.010+vec2(p.y*.03,0.0)).g; float wis=smoothstep(.30,.72,n*.62+n2*.38+uVol.y*.10-max(hh,0.0)*.028); den=uVol.y*lk.r*wis*exp(-max(hh,0.0)*mix(.62,.20,uVol.y))*.085; }
    float vis=1.0; vec3 a=(uSM[0]*vec4(p,1.0)).xyz; if(all(lessThan(abs(a.xy-.5),vec2(.49)))) vis=texture(tShN,a); else {
    #if FARSHADOW
      vec3 b=(uSM[1]*vec4(p,1.0)).xyz; if(all(lessThan(abs(b.xy-.5),vec2(.49)))) vis=texture(tShF,b);
    #endif
    }
    float hz=uVol.x*exp(-max(p.y,0.0)*.018)*.0040; vec3 S=uSunCol*ph*(mix(.4,1.0,vis)*den*1.45+vis*hz)+am*den*.95; float e=den*1.25+hz*.25; float tr=exp(-e*dt); L+=T*S*dt; T*=tr;
    if(uLocalN>.5){ for(int k=0;k<4;k++){ if(float(k)>=uLocalN) break; vec4 lp=uLP(k); vec3 v=lp.xyz-p; float r2=dot(v,v); L+=T*uLC(k).rgb*sat(1.0-r2/(lp.w*lp.w))/(r2+.8)*(den*.30+.0022+.012*uFog.x*100.0*.05)*min(dt,3.0); } }
    if(uSpotOn>.01){ vec3 v=p-uSpotPos; float r=length(v); float ca=dot(v/r,uSpotDir); float an=acos(min(ca,1.0)); L+=T*uSpotCol*uSpotOn*exp(-an*an*110.0)/(r*r+2.0)*(den*.4+.0002+uRain*.0004)*min(dt,4.0)*.5; }
  }
  gl_FragColor=vec4(min(L*uExposure,vec3(30.0)),T); }`;
const DOWN_FS = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=texture(tA,vUv+o*px).rgb; return first>.5?min(c,vec3(24.0)):c; } void main(){ vec3 c=s(vec2(0))*.125+(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125+(s(vec2(0,-2))+s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2)))*.0625+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125; gl_FragColor=vec4(c,1.0); }`;
// The same blur for phones: four soft lookups in place of thirteen, and nine.
const DOWN4_FS = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=texture(tA,vUv+o*px).rgb; return first>.5?min(c,vec3(24.0)):c; } void main(){ gl_FragColor=vec4((s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.25,1.0); }`;
const UP4_FS = `varying vec2 vUv; uniform sampler2D tA,tB; uniform vec2 px; uniform float mixk; vec3 s(vec2 o){ return mix(texture(tB,vUv+o*px*.25).rgb,texture(tA,vUv+o*px*.6).rgb,mixk); } void main(){ gl_FragColor=vec4((s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.25,1.0); }`; // the finer picture is softened too, or a single bright dot would glow as a square
const UP_FS = `varying vec2 vUv; uniform sampler2D tA,tB; uniform vec2 px; uniform float mixk; void main(){ vec3 c=vec3(0.0); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) c+=texture(tA,vUv+vec2(i,j)*px).rgb*float((2-abs(i))*(2-abs(j))); gl_FragColor=vec4(mix(texture(tB,vUv).rgb,c/16.0,mixk),1.0); }`;
const COMP_FS = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tC,tA,tV,tB; ${DEPTHF} uniform vec4 fA,fB,fC,fD; uniform vec2 hpx, res, fE; uniform float tm;
/* fA: ao on, vol on, bloom, vignette | fB: frost, hurt, desat, fade | fC: underwater, warmth, sharpen, grain | fD: contrast, sat, gamma, wake */
const mat3 M1=mat3(vec3(.6274,.0691,.0164),vec3(.3293,.9195,.0880),vec3(.0433,.0113,.8956)), M2=mat3(vec3(1.6605,-.1246,-.0182),vec3(-.5876,1.1329,-.1006),vec3(-.0728,-.0083,1.1187));
const mat3 AI=mat3(vec3(.856627153315983,.137318972929847,.11189821299995),vec3(.0951212405381588,.761241990602591,.0767994186031903),vec3(.0482516061458583,.101439036467562,.811302368396859)), AO=mat3(vec3(1.1271005818144368,-.1413297634984383,-.14132976349843826),vec3(-.11060664309660323,1.157823702216272,-.11060664309660294),vec3(-.016493938717834573,-.016493938717834257,1.2519364065950405));
vec3 agx(vec3 c){ c=AI*(M1*c); c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.0,1.0); vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232; float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.0),vec3(fD.x)); c=l*(1.0-fD.y)*0.0+mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,fD.y); c=AO*c; return clamp(M2*pow(max(c,0.0),vec3(2.2)),0.0,1.0); }
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 uv=vUv; if(fC.x>.5) uv+=vec2(sin(uv.y*22.0+tm*2.1),cos(uv.x*19.0+tm*1.7))*.0035; vec3 c=texture(tC,uv).rgb; float d=texture(tDepth,uv).r, z=vz(d);
  #ifndef LEAN
  if(fC.z>0.0&&d>.06){ vec3 n=texture(tC,uv+vec2(0,res.y)).rgb+texture(tC,uv-vec2(0,res.y)).rgb+texture(tC,uv+vec2(res.x,0)).rgb+texture(tC,uv-vec2(res.x,0)).rgb; vec3 q=c/(1.0+c), m=n*.25; m=m/(1.0+m); q=clamp(q+(q-m)*fC.z,0.0,.985); c=q/(1.0-q); }
  #endif
  if(fA.x>.5&&d>.06){ float a=0.0,w=0.0; for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec2 q=texture(tA,uv+(vec2(i,j)-.5)*res*2.0).rg; float k=exp(-abs(q.g-z)/(z*.04+.03))+1e-4; a+=q.r*k; w+=k; } a/=w; a+=.32*(1.0-a)*(1.0-a); /* light that bounced once more */ float lum=dot(c,vec3(.3,.6,.1)); c*=mix(mix(a,1.0,smoothstep(.6,3.0,lum)*.55),1.0,0.0)*mix(vec3(1.0),vec3(1.03,1.0,.97),1.0-a); }
  #ifdef LEAN
  if(fA.y>.5&&d>.06){ vec4 v=(texture(tV,uv+vec2(-.7,-.7)*hpx)+texture(tV,uv+vec2(.7,-.7)*hpx)+texture(tV,uv+vec2(-.7,.7)*hpx)+texture(tV,uv+vec2(.7,.7)*hpx))*.25; c=c*v.a+v.rgb; }
  #else
  if(fA.y>.5&&d>.06){ vec4 v=vec4(0.0); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) v+=texture(tV,uv+vec2(i,j)*hpx*1.2)*float((2-abs(i))*(2-abs(j))); v/=16.0; c=c*v.a+v.rgb; }
  #endif
  if(fC.x>.5){ float t=clamp(z,0.0,30.0); c=mix(vec3(.018,.022,.012)*(.35+.65*uv.y)*1.8,c*vec3(.55,.62,.34),exp(-t*.42)); }
  c=mix(c,texture(tB,uv).rgb,fA.z); vec2 p=uv-.5; float r=dot(p,p); c*=1.0-fA.w*smoothstep(.08,.62,r)*1.1; c*=mix(vec3(1.0),vec3(1.05,1.0,.92),fC.y);
  if(fE.y>.01){ float sl=dot(c,vec3(.3,.6,.1))/fE.x, sc=fE.y*(1.0-smoothstep(6e-5,5e-4,sl)); c=mix(c,dot(c,vec3(.24,.60,.16))*vec3(.82,.96,1.20),sc*.72); } // night sight has little colour
  vec3 o=agx(c*1.25); float g=dot(o,vec3(.3,.59,.11)); o=mix(o,vec3(g),fB.z);
  if(fB.x>.001){ float e=smoothstep(.10,.42,r+(vn(uv*vec2(9.0,6.0))-.5)*.10-.13*(fB.x-.5)); float f1=vn(uv*vec2(60.0,38.0)+vn(uv*17.0)*7.0), f2=vn(uv*vec2(210.0,130.0)+f1*9.0); float fr=e*fB.x*smoothstep(.25,.95,f1*.6+f2*.55); o=mix(o,vec3(.78,.86,.93)*(.35+.65*g+.18),fr*.62); }
  if(fB.y>.001){ o=mix(o,vec3(.30,.02,.01)*(.3+g),fB.y*smoothstep(.05,.42,r)*.85); }
  o=mix(o,vec3(0.0),fB.w); o=pow(max(o,0.0),vec3(fD.z)); o=mix(1.055*pow(o,vec3(1.0/2.4))-.055,o*12.92,step(o,vec3(.0031308))); if(fD.w>0.0){ float l=smoothstep(fD.w*.62,fD.w*.62-.10,abs(p.y)*(1.0+.35*p.x*p.x)); o*=l; }
  #ifdef LEAN
  gl_FragColor=vec4(o,dot(o,vec3(.299,.587,.114))); /* the last pass wants to know how bright each dot is */
  #else
  o+=(h(gl_FragCoord.xy+fract(tm)*61.0)-.5)*(1.0/255.0+fC.w*.035*(1.0-g*.6)); gl_FragColor=vec4(o,1.0);
  #endif
}`;
// The last step on phones does three things at once: it smooths the steps along edges, fills a finer screen from a smaller picture, and gives back the bite that stretching takes away.
const LEAN_FS = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tC; uniform vec4 sz; /* 1/size of the picture, time, grain */ uniform float uBite;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 px=sz.xy; vec4 m=texture(tC,vUv), a=texture(tC,vUv+vec2(-.6,-.6)*px), b=texture(tC,vUv+vec2(.6,-.6)*px), c=texture(tC,vUv+vec2(-.6,.6)*px), d=texture(tC,vUv+vec2(.6,.6)*px); float mn=min(min(a.a,b.a),min(c.a,d.a)), mx=max(max(a.a,b.a),max(c.a,d.a)); vec3 lo=min(min(a.rgb,b.rgb),min(c.rgb,min(d.rgb,m.rgb))), hi=max(max(a.rgb,b.rgb),max(c.rgb,max(d.rgb,m.rgb))), o=m.rgb, w=(a.rgb+b.rgb+c.rgb+d.rgb)*.25;
  if(max(mx,m.a)-min(mn,m.a)>.035){ vec2 g=vec2((a.a+c.a)-(b.a+d.a),(a.a+b.a)-(c.a+d.a)), t=vec2(-g.y,g.x); t/=max(min(abs(t.x),abs(t.y))+(a.a+b.a+c.a+d.a)*.02+.004,1e-4); t=clamp(t,vec2(-6.0),vec2(6.0))*px; vec4 p=(texture(tC,vUv+t*.17)+texture(tC,vUv-t*.17))*.5, q=p*.5+(texture(tC,vUv+t*.5)+texture(tC,vUv-t*.5))*.25; o=q.a<min(mn,m.a)||q.a>max(mx,m.a)?p.rgb:q.rgb; }
  o=clamp(o+(o-w)*uBite,lo,hi); float y=dot(o,vec3(.3,.59,.11)); o+=(h(gl_FragCoord.xy+fract(sz.z)*61.0)-.5)*(1.0/255.0+sz.w*.035*(1.0-y*.6)); gl_FragColor=vec4(o,1.0); }`;
const FXAA_FS = /* glsl */`varying vec2 vUv; uniform sampler2D tC; uniform vec2 px; float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){ vec3 m=texture(tC,vUv).rgb; float M=L(m), nw=L(texture(tC,vUv+vec2(-1,-1)*px).rgb), ne=L(texture(tC,vUv+vec2(1,-1)*px).rgb), sw=L(texture(tC,vUv+vec2(-1,1)*px).rgb), se=L(texture(tC,vUv+vec2(1,1)*px).rgb); float mn=min(M,min(min(nw,ne),min(sw,se))), mx=max(M,max(max(nw,ne),max(sw,se))); if(mx-mn<max(.03,mx*.10)){ gl_FragColor=vec4(m,1.0); return; }
  vec2 d=vec2(-((nw+ne)-(sw+se)),((nw+sw)-(ne+se))); float r=max((nw+ne+sw+se)*.03125,.0078); float i=1.0/(min(abs(d.x),abs(d.y))+r); d=clamp(d*i,vec2(-8.0),vec2(8.0))*px; vec3 a=.5*(texture(tC,vUv+d*(1.0/3.0-.5)).rgb+texture(tC,vUv+d*(2.0/3.0-.5)).rgb), b=a*.5+.25*(texture(tC,vUv-d*.5).rgb+texture(tC,vUv+d*.5).rgb); float lb=L(b); gl_FragColor=vec4(lb<mn||lb>mx?a:b,1.0); }`;

// Fills a high-density screen from a smaller picture: finds which way each edge runs and stretches a small Lanczos kernel along it.
// After the EASU step of AMD FidelityFX Super Resolution 1.0 (MIT licence, see vendor/fsr1.LICENSE.txt), rewritten for WebGL 2.
const CRISP_FS = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tC; uniform vec4 sz; /* picture size, time, grain */
vec3 T(ivec2 p){ return texelFetch(tC,clamp(p,ivec2(0),ivec2(sz.xy)-1),0).rgb; }
float L(vec3 c){ return c.g+.5*(c.r+c.b); }
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void edge(inout vec2 d,inout float n,float w,float a,float b,float c,float e,float f){ float x=e-b, y=f-a, k; d+=vec2(x,y)*w; k=clamp(abs(x)/max(max(abs(e-c),abs(c-b)),1e-5),0.0,1.0); n+=k*k*w; k=clamp(abs(y)/max(max(abs(f-c),abs(c-a)),1e-5),0.0,1.0); n+=k*k*w; }
void tap(inout vec4 s,vec2 o,vec2 d,vec2 l,float lob,float cl,vec3 c){ vec2 v=vec2(dot(o,d),dot(o,vec2(-d.y,d.x)))*l; float q=min(dot(v,v),cl), b=.4*q-1.0, a=lob*q-1.0; a*=a; b*=b; float w=(1.5625*b-.5625)*a; s+=vec4(c*w,w); }
void main(){ vec2 p=vUv*sz.xy-.5, q=floor(p); p-=q; ivec2 i=ivec2(q); vec3 f=T(i), g=T(i+ivec2(1,0)), j=T(i+ivec2(0,1)), k=T(i+ivec2(1,1)), mn=min(min(f,g),min(j,k)), mx=max(max(f,g),max(j,k)), o;
  vec3 r=mx-mn; if(max(r.r,max(r.g,r.b))<.012) o=mix(mix(f,g,p.x),mix(j,k,p.x),p.y);
  else { vec3 b=T(i+ivec2(0,-1)), c=T(i+ivec2(1,-1)), e=T(i+ivec2(-1,0)), H=T(i+ivec2(2,0)), I=T(i+ivec2(-1,1)), l=T(i+ivec2(2,1)), n=T(i+ivec2(0,2)), u=T(i+ivec2(1,2)); float lb=L(b),lc=L(c),le=L(e),lf=L(f),lg=L(g),lh=L(H),li=L(I),lj=L(j),lk=L(k),ll=L(l),ln=L(n),lu=L(u);
    vec2 d=vec2(0.0); float s=0.0; edge(d,s,(1.0-p.x)*(1.0-p.y),lb,le,lf,lg,lj); edge(d,s,p.x*(1.0-p.y),lc,lf,lg,lh,lk); edge(d,s,(1.0-p.x)*p.y,lf,li,lj,lk,ln); edge(d,s,p.x*p.y,lg,lj,lk,ll,lu);
    float m=dot(d,d); d=m<3e-5?vec2(1.0,0.0):d*inversesqrt(m); s*=.5; s*=s; float st=1.0/max(abs(d.x),abs(d.y)); vec2 z=vec2(1.0+(st-1.0)*s,1.0-.5*s); float lob=.5-.29*s, cl=1.0/lob; vec4 a=vec4(0.0);
    tap(a,vec2(0,-1)-p,d,z,lob,cl,b); tap(a,vec2(1,-1)-p,d,z,lob,cl,c); tap(a,vec2(-1,1)-p,d,z,lob,cl,I); tap(a,vec2(0,1)-p,d,z,lob,cl,j); tap(a,-p,d,z,lob,cl,f); tap(a,vec2(-1,0)-p,d,z,lob,cl,e); tap(a,vec2(1,1)-p,d,z,lob,cl,k); tap(a,vec2(2,1)-p,d,z,lob,cl,l); tap(a,vec2(2,0)-p,d,z,lob,cl,H); tap(a,vec2(1,0)-p,d,z,lob,cl,g); tap(a,vec2(1,2)-p,d,z,lob,cl,u); tap(a,vec2(0,2)-p,d,z,lob,cl,n); o=clamp(a.rgb/a.w,mn,mx); }
  float y=dot(o,vec3(.3,.59,.11)); o+=(h(gl_FragCoord.xy+fract(sz.z)*61.0)-.5)*(1.0/255.0+sz.w*.035*(1.0-y*.6)); gl_FragColor=vec4(o,1.0); }`;

// How bright is the scene? Any question put to the graphics chip that needs a number back holds the game up until everything already sent off has been drawn: 60 to 200 thousandths of a second on a busy phone, several times a second.
// So the answer comes as a thermometer. Each mark is one point that is only drawn if the scene is brighter than that mark, and "was anything drawn?" is a question whose answer arrives by itself a few pictures later.
const MARKS = [-6, -3, -1.5, -0.75, -0.25, 0.25, 0.75, 1.5, 3, 6], LW = 14, LH = 9;
const MET_VS = `precision highp float; uniform sampler2D tA; uniform vec3 uT; /* middle and spacing of the marks (0 = the value itself), exposure */ varying float vV;
void main(){ float s=0.0,k=0.0; for(int j=0;j<${LH};j++) for(int i=0;i<${LW};i++){ vec2 u=(vec2(i,j)+.5)/vec2(${LW}.0,${LH}.0); float w=max(.15,1.15-length((u-vec2(.5,.42))*vec2(1.5,1.0))); vec3 c=textureLod(tA,u,0.0).rgb; s+=w*log2(max(dot(c,vec3(.3,.59,.11)),1e-5)/uT.z+1e-6); k+=w; }
  vV=s/k; gl_PointSize=1.0; gl_Position=uT.y==0.0||vV>uT.x+uT.y*position.x?vec4(0.0,0.0,0.0,1.0):vec4(4.0,4.0,4.0,1.0); }`;
class Thermometer {
  constructor(gl) {
    this.gl = gl; this.q = MARKS.map(() => gl.createQuery()); this.out = false; this.at = 0; this.v = -3; this.k = 1; this.u = { tA: val(null), uT: { value: new THREE.Vector3() } }; this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); this.rt = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    const mat = new THREE.ShaderMaterial({ vertexShader: MET_VS, fragmentShader: 'varying float vV; void main(){ float e=clamp((vV+24.0)/36.0,0.0,1.0)*255.0; gl_FragColor=vec4(floor(e)/255.0,fract(e),0.0,1.0); }', uniforms: this.u, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    MARKS.forEach((m, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([m, 0, 0], 3)); const o = new THREE.Points(g, mat); o.frustumCulled = false; o.renderOrder = i; o.onBeforeRender = () => { if (!this.now) gl.beginQuery(gl.ANY_SAMPLES_PASSED, this.q[i]); }; o.onAfterRender = () => { if (!this.now) gl.endQuery(gl.ANY_SAMPLES_PASSED); }; this.scene.add(o); }); this.one = this.scene.children.slice(1); this.px = new Uint8Array(4);
  }
  read(r, tex, exposure) { // the value at once, waiting for it: only at a cut, when the picture is black anyway
    this.u.tA.value = tex; this.u.uT.value.set(0, 0, exposure); this.now = true; for (const o of this.one) o.visible = false; r.setRenderTarget(this.rt); r.render(this.scene, this.cam); const gl = this.gl; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.px); for (const o of this.one) o.visible = true; this.now = false; this.v = (this.px[0] + this.px[1] / 255) / 255 * 36 - 24; this.k = 0.3; this.off = 0; this.out = false;
  }
  ask(r, tex, exposure, fr) { this.u.tA.value = tex; this.u.uT.value.set(this.v, this.k, exposure); r.setRenderTarget(this.rt); r.render(this.scene, this.cam); this.out = true; this.at = fr; }
  tell(fr) { // true when there is something new
    const gl = this.gl, q = this.q; if (!this.out || fr - this.at < 2 || !gl.getQueryParameter(q[q.length - 1], gl.QUERY_RESULT_AVAILABLE)) return false; this.out = false; let n = 0; for (const a of q) if (gl.getQueryParameter(a, gl.QUERY_RESULT)) n++; else break;
    const N = MARKS.length, lo = n ? MARKS[n - 1] : MARKS[0] - 4, hi = n < N ? MARKS[n] : MARKS[N - 1] + 4, mid = Math.abs(lo + hi) < 1e-6; this.off = mid ? 0 : Math.abs((lo + hi) / 2 * this.k); this.v = clamp(this.v + (lo + hi) / 2 * this.k, -21, 8); this.k = mid ? Math.max(0.2, this.k * 0.5) : n === 0 || n === N ? 1.6 : clamp((hi - lo) * this.k * 0.8, 0.2, 1); return true; // the marks close in on the value, and spread out again when it runs away
  }
}
const depthTarget = (s) => { const t = new THREE.WebGLRenderTarget(s, s, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); const d = new THREE.DepthTexture(s, s, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; t.depthTexture = d; return t; };
let pose = 0; { const p = THREE.Skeleton.prototype, work = p.update; p.update = function () { if (this.pose !== pose) { this.pose = pose; work.call(this); } }; } // an animal stands the same way in every pass of a picture, so its bones are worked out and sent only once
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export class Pipeline {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: /[?&]gpu=low\b/.test(location.search) ? 'low-power' : 'high-performance', preserveDrawingBuffer: false });
    r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; r.setPixelRatio(1); r.shadowMap.enabled = false; r.sortObjects = true; r.debug.checkShaderErrors = /[?&]dev/.test(location.search);
    this.gl = r.getContext(); { const all = this.shared = new Shared(this.gl), draw = r.render; r.render = (scene, cam) => { if (!this.busy) pose++; all.flush(); draw.call(r, scene, cam); }; } this.o = { scale: 1, msaa: 4, ao: 1, vol: 14, bloom: 1, refl: 0.5, shadow: 2048, shadowR: 58, shadowEvery: 2, spot: 1024, far: 1 };
    { const gl = this.gl; gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); const can = (a, b, c) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, a, 4, 4, 0, b, c, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); return ok; }; this.o.hdr10 = can(gl.R11F_G11F_B10F, gl.RGB, gl.UNSIGNED_INT_10F_11F_11F_REV) ? 1 : 0; this.rg = can(gl.RG16F, gl.RG, gl.HALF_FLOAT); while (gl.getError()); r.resetState(); } // some phones cannot draw into the smaller formats
    this.scene = new THREE.Scene(); this.scene.matrixAutoUpdate = false; this.shadowScene = new THREE.Scene(); this.farShadowScene = new THREE.Scene(); this.reflScene = new THREE.Scene(); this.spotScene = this.shadowScene; this.placed = false; // the engine would work out again for every pass where everything is; once per picture is enough
    for (const s of [this.scene, this.shadowScene, this.farShadowScene, this.reflScene]) { s.matrixWorldAutoUpdate = false; if (s !== this.scene) s.addEventListener('childadded', (e) => { if (e.child.matrixWorldAutoUpdate) e.child.updateMatrixWorld(true); }); }
    this.fx = { frost: 0, hurt: 0, desat: 0, fade: 0, under: 0, warmth: 0, wake: 0 }; this.grade = { contrast: 1.31, sat: 1.3, gamma: 1, vignette: 0.3, grain: 0.4, sharpen: 0.16 };
    this.sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400); this.farCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1400); this.spotCam = new THREE.PerspectiveCamera(62, 1, 0.25, 60); this.reflCam = new THREE.PerspectiveCamera(); this.fr = 0; this.exposure = 0.2; this.lum = 0.2; this.evBias = 0; this.time = 0; this.tq = null; this.timings = {};
    const pj = this.uProj = val(new THREE.Vector4()), dep = this.uDepth = val(null);
    this.pAO = new Pass(AO_FS, { tDepth: dep, uProj: pj, uAO: val(new THREE.Vector4()) }); this.pAOB = new Pass(AOB_FS, { tA: val(null), px: val(new THREE.Vector2()) });
    this.pVol = new Pass(VOL_FS, { ...U, tDepth: dep, uProj: pj, uInvV: val(new THREE.Matrix4()), tLake: val(null), uVol: val(new THREE.Vector4(1, 0, 260, 0)) }, { VSTEPS: 14, FARSHADOW: 1, PCF: 1, SPOTSHADOW: 0, LAYERS: 1 });
    this.pDown = new Pass(DOWN_FS, { tA: val(null), px: val(new THREE.Vector2()), first: val(0) }); this.pUp = new Pass(UP_FS, { tA: val(null), tB: val(null), px: val(new THREE.Vector2()), mixk: val(0.55) });
    this.pComp = new Pass(COMP_FS, { tC: val(null), tA: val(null), tV: val(null), tB: val(null), tDepth: dep, uProj: pj, fA: val(new THREE.Vector4()), fB: val(new THREE.Vector4()), fC: val(new THREE.Vector4()), fD: val(new THREE.Vector4()), fE: val(new THREE.Vector2(1, 0)), hpx: val(new THREE.Vector2()), res: val(new THREE.Vector2()), tm: val(0) }); this.pFx = new Pass(FXAA_FS, { tC: val(null), px: val(new THREE.Vector2()) }); this.pUpscale = new Pass(CRISP_FS, { tC: val(null), sz: val(new THREE.Vector4()) });
    this.pDown4 = new Pass(DOWN4_FS, this.pDown.u); this.pUp4 = new Pass(UP4_FS, this.pUp.u); this.pComp4 = new Pass(COMP_FS, this.pComp.u, { LEAN: 1 }); this.pLean = new Pass(LEAN_FS, { tC: val(null), sz: val(new THREE.Vector4()), uBite: val(0.9) });
    this.eye = new Thermometer(this.gl); this.configure(this.o);
  }
  configure(o) {
    Object.assign(this.o, o); const q = this.o;
    if (!this.shN || this.shN.width !== q.shadow) { this.shN?.dispose(); this.shN = depthTarget(q.shadow); U.tShN.value = this.shN.depthTexture; } const fs = !q.far ? 16 : q.shadow >= 4096 ? 2048 : 1024; if (!this.shF || this.shF.width !== fs) { this.shF?.dispose(); this.shF = depthTarget(fs); U.tShF.value = this.shF.depthTexture; } if (!this.shS || this.shS.width !== q.spot) { this.shS?.dispose(); this.shS = depthTarget(q.spot); U.tShS.value = this.shS.depthTexture; }
    for (const t of [this.shN, this.shF, this.shS]) { this.r.setRenderTarget(t); this.r.clear(true, true, false); } this.r.setRenderTarget(null);
    Pass.wipe = !!q.lean; this.pVol.mat.defines.VSTEPS = Math.max(6, q.vol); this.pVol.mat.defines.FARSHADOW = q.far ? 1 : 0; if (q.lean) this.pVol.mat.defines.LEAN = 1; else delete this.pVol.mat.defines.LEAN; this.pVol.mat.needsUpdate = true; this.farDirty = true; if (this.w) this.resize(this.w, this.h, true);
  }
  // w,h = window size in CSS pixels. Three sizes follow from it: the scene (W,H), the finished frame (lw,lh) and the canvas.
  resize(w, h, force) {
    const o = this.o, r = this.r, dpr = Math.min(window.devicePixelRatio || 1, 2), s = Math.min(o.scale * clamp(Math.sqrt(1.3e6 / (w * h)), 1, 2), Math.max(o.scale, dpr)); // a small window gets a finer picture for the same work
    const d = o.lean ? Math.min(window.devicePixelRatio || 1, Math.max(s, Math.sqrt(o.lean / (w * h)))) : o.up ? Math.min(dpr, Math.sqrt(6.6e6 / (w * h))) : Math.min(dpr, s), k = d < 1.1 ? 1 : d; if (!force && w === this.w && h === this.h && k === this.k) return; this.w = w; this.h = h; this.k = k; r.setSize(Math.round(w * k), Math.round(h * k), false);
    const W = Math.max(64, Math.round(w * s)), H = Math.max(64, Math.round(h * s)); this.W = W; this.H = H; const hw = W >> 1, hh = H >> 1, lw = this.lw = o.msaa || o.lean ? W : Math.max(w, W), lh = this.lh = o.msaa || o.lean ? H : Math.max(h, H);
    for (const t of [this.main, this.ao, this.ao2, this.vol, this.ldr, this.big, this.refl, ...(this.bl || []), ...(this.blu || [])]) t?.dispose();
    const HF = { type: THREE.HalfFloatType, depthBuffer: false }, small = o.hdr10 === 0 ? { type: THREE.HalfFloatType } : { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type }, BF = o.lean ? { ...small, depthBuffer: false } : HF; this.main = new THREE.WebGLRenderTarget(W, H, { ...small, samples: o.msaa, generateMipmaps: false }); this.main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); this.uDepth.value = this.main.depthTexture;
    this.ao = new THREE.WebGLRenderTarget(hw, hh, { ...HF, format: this.rg ? THREE.RGFormat : THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.ao2 = this.ao.clone(); this.vol = new THREE.WebGLRenderTarget(o.lean ? Math.round(W / 3) : hw, o.lean ? Math.round(H / 3) : hh, HF); this.ldr = o.msaa ? null : new THREE.WebGLRenderTarget(lw, lh, { depthBuffer: false }); this.big = !o.lean && w * k > lw * 1.08 ? new THREE.WebGLRenderTarget(lw, lh, { depthBuffer: false }) : null;
    this.bl = []; let bw = o.lean ? W >> 2 : hw, bh = o.lean ? H >> 2 : hh; for (let i = 0; i < (o.lean ? 5 : 6); i++) { this.bl.push(new THREE.WebGLRenderTarget(bw, bh, BF)); bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); } this.blu = this.bl.slice(0, -1).map((t) => t.clone());
    const rs = Math.max(0.2, o.refl); this.refl = new THREE.WebGLRenderTarget(Math.max(64, Math.round(W * rs)), Math.max(64, Math.round(H * rs)), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); if (this.water) this.water.u.tRefl.value = this.refl.texture;
  }
  // ---- timing (development) ----
  profile(on) { this.prof = on ? this.gl.getExtension('EXT_disjoint_timer_query_webgl2') : null; this.pend = []; }
  T(name, fn) { if (!this.prof) return fn(); const g = this.gl, q = g.createQuery(); g.beginQuery(this.prof.TIME_ELAPSED_EXT, q); fn(); g.endQuery(this.prof.TIME_ELAPSED_EXT); this.pend.push([name, q]); }
  poll() { if (!this.prof) return; const g = this.gl; while (this.pend.length && g.getQueryParameter(this.pend[0][1], g.QUERY_RESULT_AVAILABLE)) { const [n, q] = this.pend.shift(), v = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; this.timings[n] = this.timings[n] === undefined ? v : this.timings[n] * 0.8 + v * 0.2; g.deleteQuery(q); } }
  // ---- passes ----
  shadowNear(cam, light) {
    const R = this.o.shadowR, c = this.sunCam, f = this._f ||= new THREE.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize(); const cx = cam.position.x + f.x * R * 0.42, cz = cam.position.z + f.z * R * 0.42, cy = cam.position.y; c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = 330; c.updateProjectionMatrix();
    c.up.set(0, 0, -1); if (Math.abs(light.z) > 0.9) c.up.set(1, 0, 0); c.position.set(cx + light.x * 160, cy + light.y * 160, cz + light.z * 160); c.lookAt(cx, cy, cz); c.updateMatrixWorld(); const tx = (2 * R) / this.shN.width, v = this._v ||= new THREE.Vector3(); v.setFromMatrixPosition(c.matrixWorld).applyMatrix4(this._m0 ||= new THREE.Matrix4()); // snap to texels in light space
    const m = this._mr ||= new THREE.Matrix4(); m.extractRotation(c.matrixWorldInverse); v.setFromMatrixPosition(c.matrixWorld).applyMatrix4(m); const ox = Math.round(v.x / tx) * tx - v.x, oy = Math.round(v.y / tx) * tx - v.y; v.set(ox, oy, 0).applyMatrix4(m.invert()); c.position.add(v); c.updateMatrixWorld();
    this.onShadow?.(cx, cz, R * 1.45, c); SM[0].copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); setG('uShadow', R, tx * 1.6, 1 / this.shN.width, 1); const r = this.r; r.setRenderTarget(this.shN); r.clear(true, true, false); r.render(this.shadowScene, c);
  }
  shadowFar(cam, light) { const R = 270, c = this.farCam; c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.updateProjectionMatrix(); c.up.set(0, 0, -1); if (Math.abs(light.z) > 0.9) c.up.set(1, 0, 0); const cx = Math.round(cam.position.x / 16) * 16, cz = Math.round(cam.position.z / 16) * 16; c.position.set(cx + light.x * 700, light.y * 700, cz + light.z * 700); c.lookAt(cx, 0, cz); c.updateMatrixWorld(); SM[1].copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); const r = this.r; r.setRenderTarget(this.shF); r.clear(true, true, false); r.render(this.farShadowScene, c); this.farPos = [cam.position.x, cam.position.z]; this.farLight = (this.farLight ||= new THREE.Vector3()).copy(light); }
  shadowSpot(pos, dir) { const c = this.spotCam; c.position.copy(pos); c.up.set(0, 1, 0); if (Math.abs(dir.y) > 0.98) c.up.set(1, 0, 0); c.lookAt(pos.x + dir.x, pos.y + dir.y, pos.z + dir.z); c.updateMatrixWorld(); SM[2].copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); this.onSpot?.(c); const r = this.r; r.setRenderTarget(this.shS); r.clear(true, true, false); r.render(this.spotScene, c); }
  reflection(cam) {
    const c = this.reflCam, p = cam.position, d = this._rd ||= new THREE.Vector3(), up = this._ru ||= new THREE.Vector3(); cam.getWorldDirection(d); up.set(0, 1, 0).applyQuaternion(cam.quaternion); c.position.set(p.x, -p.y, p.z); c.up.set(up.x, -up.y, up.z).negate(); c.up.set(-up.x, up.y, -up.z); c.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); c.fov = cam.fov; c.aspect = cam.aspect; c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); if (this.o.reflEvery > 1) { const m = c.projectionMatrix.elements; m[0] *= 0.93; m[5] *= 0.93; } // drawn every other time only, so it reaches a little further than the eye: you may be turning
    this.water.u.uReflM.value.copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = this._pl ||= new THREE.Plane(), q = this._q ||= new THREE.Vector4(); pl.set(this._n ||= new THREE.Vector3(0, 1, 0), 0.06); pl.normal.set(0, 1, 0); pl.constant = 0.06; pl.applyMatrix4(c.matrixWorldInverse); const cp = this._cp ||= new THREE.Vector4(); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = c.projectionMatrix, e = P.elements; q.x = (Math.sign(cp.x) + e[8]) / e[0]; q.y = (Math.sign(cp.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14]; cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; c.projectionMatrixInverse.copy(P).invert();
    const cy = p.y; setG('uCam', p.x, -cy, p.z); setG('uSkyOnly', 0); this.onReflection?.(c); const r = this.r; r.setRenderTarget(this.refl); r.clear(true, true, false); r.render(this.reflScene, c); setG('uCam', p.x, cy, p.z);
  }
  frame(cam, dt, env) { // env: {light, waterVisible, spot:{on,pos,dir}, mist, shaft, clearSky}
    const r = this.r, o = this.o; if (!this.placed) this.scene.updateMatrixWorld(); this.placed = false; this.busy = true; pose++; this.fr++; this.time += dt; r.info.reset(); this.poll(); if (this.eye.tell(this.fr)) { this.lum = 2 ** this.eye.v; this.lumAt = this.lumAsk; } setG('uTime', this.time % 3600); setG('uCam', cam.position.x, cam.position.y, cam.position.z); setG('uRes', this.W, this.H); setG('uNear', cam.near); setG('uFar', cam.far); setG('uExposure', this.exposure); setG('uDetail', o.scale);
    if (this.fr % o.shadowEvery === 0 || this.fr < 4 || this.force) this.T('shadow', () => this.shadowNear(cam, env.light));
    const moved = o.far && (!this.farPos || Math.hypot(this.farPos[0] - cam.position.x, this.farPos[1] - cam.position.z) > 24 || this.farLight.distanceTo(env.light) > 0.006); if ((moved && this.fr % 20 === 0) || (o.far && (this.farDirty || this.force))) { this.farDirty = false; this.T('shadowFar', () => this.shadowFar(cam, env.light)); }
    if (env.spot?.on && o.spot > 512) this.T('spot', () => this.shadowSpot(env.spot.pos, env.spot.dir));
    const fr = this._fr ||= new THREE.Frustum(), wet = !!this.water && this.water.seen(fr.setFromProjectionMatrix((this._pv ||= new THREE.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), this.gl, this.fr); // the picture in the water is only drawn when there is water to be seen, on phones every other time
    if (env.waterVisible && wet && o.refl > 0 && !env.under && (this.fr % (o.reflEvery || 1) === 0 || !this.wet || this.force)) this.T('refl', () => this.reflection(cam)); this.wet = wet; this.force = false;
    this.T('main', () => { this.onMain?.(cam); r.setRenderTarget(this.main); r.clear(true, true, false); r.render(this.scene, cam); }); this.draws = r.info.render.calls; this.tris = r.info.render.triangles;
    const P = cam.projectionMatrix.elements; this.uProj.value.set(1 / P[0], 1 / P[5], cam.near, cam.far);
    if (o.ao) this.T('ao', () => { this.pAO.u.uAO.value.set(this.ao.width, this.ao.height, 0.75, P[5] * this.ao.height * 0.5); this.pAO.draw(r, this.ao); this.pAOB.u.tA.value = this.ao.texture; this.pAOB.u.px.value.set(1 / this.ao.width, 1 / this.ao.height); this.pAOB.draw(r, this.ao2); });
    if (o.vol) this.T('vol', () => { this.pVol.u.uInvV.value.copy(cam.matrixWorld); this.pVol.u.uVol.value.set(env.shaft, env.mist, 260, 0); this.pVol.draw(r, this.vol); });
    const lean = !!o.lean, last = this.bl.length - 1; this.T('bloom', () => { const D = lean ? this.pDown4 : this.pDown, Up = lean ? this.pUp4 : this.pUp; let src = this.main.texture, w = this.W, h = this.H; for (let i = 0; i <= last; i++) { D.u.tA.value = src; D.u.px.value.set(1 / w, 1 / h); D.u.first.value = i === 0 ? 1 : 0; D.draw(r, this.bl[i]); src = this.bl[i].texture; w = this.bl[i].width; h = this.bl[i].height; } if (!o.bloom) return; let a = this.bl[last]; for (let i = last - 1; i >= 0; i--) { Up.u.tA.value = a.texture; Up.u.tB.value = this.bl[i].texture; Up.u.px.value.set(1 / a.width, 1 / a.height); Up.draw(r, this.blu[i]); a = this.blu[i]; } });
    this.T('comp', () => { const u = this.pComp.u, f = this.fx, g = this.grade; u.tC.value = this.main.texture; u.tA.value = this.ao2.texture; u.tV.value = this.vol.texture; u.tB.value = o.bloom ? this.blu[0].texture : this.main.texture; u.fA.value.set(o.ao, o.vol ? 1 : 0, o.bloom ? (lean ? 0.036 : 0.065) : 0, g.vignette); u.fB.value.set(f.frost, f.hurt, f.desat, f.fade); const big = this.big; u.fC.value.set(f.under, f.warmth, big ? g.sharpen * 1.7 : g.sharpen, big ? 0 : g.grain); u.fD.value.set(g.contrast, g.sat, g.gamma, f.wake); u.hpx.value.set(1 / (lean ? this.vol : this.ao).width, 1 / (lean ? this.vol : this.ao).height); u.res.value.set(1 / this.W, 1 / this.H); u.tm.value = this.time % 100; u.fE.value.set(this.exposure, env.night || 0); if (lean) { this.pComp4.draw(r, this.ldr); const q = this.pLean.u; q.tC.value = this.ldr.texture; q.sz.value.set(1 / this.lw, 1 / this.lh, this.time % 100, g.grain); this.pLean.draw(r, null); } else if (this.ldr) { this.pComp.draw(r, this.ldr); this.pFx.u.tC.value = this.ldr.texture; this.pFx.u.px.value.set(1 / this.lw, 1 / this.lh); this.pFx.draw(r, big); } else this.pComp.draw(r, big); });
    if (this.big) this.T('crisp', () => { const u = this.pUpscale.u; u.tC.value = this.big.texture; u.sz.value.set(this.big.width, this.big.height, this.time % 100, this.grade.grain); this.pUpscale.draw(r, null); });
    this.meter(dt, env); this.busy = false;
  }
  meter(dt, env) { // eye adaptation from the real picture
    const E = this.eye, m = this.metered || 0, cut = m < 15; if (cut) { this.metered = m + 1; if (m < 2 || m === 3 || m === 7 || m === 14) { E.read(this.r, this.bl[this.bl.length - 1].texture, this.exposure); this.lum = 2 ** E.v; this.lumAt = daylightNow(); } } else if (!E.out && (env.lapse || E.off > 0.3 || this.fr - E.at >= 10)) { this.lumAsk = daylightNow(); E.ask(this.r, this.bl[this.bl.length - 1].texture, this.exposure, this.fr); }
    const L = clamp(this.lum * (env.lapse && this.lumAt ? clamp(daylightNow() / this.lumAt, 0.002, 500) : 1), 2e-5, 20), key = 0.155 * Math.pow(clamp(L / 0.35, 0, 1), 0.23), tgt = clamp(key / L, 0.04, 240) * Math.pow(2, this.evBias + (env.lapse ? 1.7 * (env.night || 0) : 0)); const up = tgt > this.exposure; if (cut || env.snap) this.exposure = tgt; else this.exposure = Math.exp(damp(Math.log(this.exposure), Math.log(tgt), env.lapse ? 12 : up ? 0.55 : 2.2, dt)); this.target = tgt;
  }
}
