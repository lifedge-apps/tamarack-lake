// Everything in the air: rain, snow, drifting leaves, splashes, smoke, sparks, chips, breath and flame.
import * as THREE from '../../vendor/three.module.js';
import { makeMat } from './globals.js';
import { HGLSL } from '../world/terrain.js';
import { mulberry, clamp } from '../util.js';

const LIT = /* glsl */`vec3 lit(vec3 alb, vec3 wp, float vis, float sun){ Surf s; s.alb=alb; s.n=vec3(0.0,1.0,0.0); s.rough=1.0; s.ao=1.0; s.trans=1.0; s.f0=0.0; s.metal=0.0; s.fuzz=0.0; vec3 c=(ambient(vec3(0,1,0))*.7+ambient(vec3(0,-1,0))*.3)*vis+uSunCol*sun*.42; return (c+vec3(uFlash)*.8)*alb+min(localLight(s,wp,normalize(uCam-wp),vec3(0.0),alb*1.3),vec3(.13,.115,.10)/uExposure); }`;
const SHEL = `uniform vec4 uShel[4]; float sheltered(vec3 p){ for(int i=0;i<4;i++){ vec4 s=uShel[i]; if(s.z>0.0&&p.y<s.w&&length(p.xz-s.xy)<s.z) return 1.0; } return 0.0; }`;
const quadGeo = (n, seed) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); const r = mulberry(seed), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = r(); a[i * 4 + 1] = r(); a[i * 4 + 2] = r(); a[i * 4 + 3] = (i + 0.5) / n; } g.setAttribute('iR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4000); return g; };
const BL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

const PVS = HGLSL + SHEL + /* glsl */`attribute vec4 iR; uniform vec4 uAmt; /* amount, box, height, kind */ uniform vec3 uOff; uniform sampler2D tCov; varying vec3 vW; varying vec4 vQ; varying float vA; varying vec2 vS;
void bad(){ gl_Position=vec4(2.0,2.0,2.0,1.0); vW=vec3(0.0); vQ=vec4(0.0); vA=0.0; vS=vec2(0.0); }
void main(){ if(iR.w>uAmt.x){ bad(); return; } vec3 B=vec3(uAmt.y,uAmt.z,uAmt.y); vec3 p=mod(iR.xyz*B+uOff*(uAmt.w>1.5?.75+.5*iR.x:(uAmt.w>.5?.8+.4*iR.x:1.0))-uCam,B)-.5*B+uCam; vec2 pos=position.xy; vec3 C=p-uCam; float d=length(C);
  #ifdef RAIN
  vec3 vel=normalize(vec3(uWind.x*uWind.z*.42,-1.0,uWind.y*uWind.z*.42)); vec3 s=normalize(cross(vel,C)); float L=.20+.20*iR.x, w=max(.0022,d*.00085); p+=vel*L*pos.y+s*w*pos.x; vA=.62*min(1.0,.0022/w*1.9)*smoothstep(.4,1.4,d); vQ=vec4(pos,0.0,0.0);
  #endif
  #ifdef SNOW
  float t=uTime; p.xz+=vec2(sin(t*(.7+iR.x)+iR.y*40.0),cos(t*(.6+iR.z)+iR.x*40.0))*.22; float w=max(.0055+.007*iR.y*iR.y,d*.0009); vec3 r=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x), u=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y); p+=(r*pos.x+u*pos.y)*w; vA=min(1.0,.012/w)*smoothstep(.25,.9,d)*.95; vQ=vec4(pos,0.0,0.0);
  #endif
  #ifdef LEAF
  float lit=textureLod(tCov,mapUV(p.xz),2.0).a; if(iR.w>uAmt.x*lit*1.6){ bad(); return; } float t=uTime*(1.2+iR.x)+iR.y*50.0; p.xz+=vec2(sin(t),cos(t*.8))*.45; float w=.030+.016*iR.y; vec3 a=normalize(vec3(cos(t*1.7),sin(t*1.3)*.8,sin(t*1.7))), b=normalize(cross(a,vec3(sin(t*.9),.6,cos(t*1.1)))); p+=(a*pos.x+b*pos.y)*w; vA=1.0; vQ=vec4(pos,iR.x,iR.y);
  #endif
  float g=max(landH(p.xz),-.02); if(p.y<g||sheltered(p)>.5){ bad(); return; } float can=textureLod(tMapN,mapUV(p.xz),1.0).b;
  #ifndef LEAF
  vA*=mix(1.0,.42,can*step(p.y,g+9.0));
  #endif
  vA*=smoothstep(uAmt.y*.5,uAmt.y*.36,length(C.xz)); vS=vec2(mix(1.0,.42,can),mix(1.0,.35,can)); vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`;
const PFS = LIT + /* glsl */`varying vec3 vW; varying vec4 vQ; varying float vA; varying vec2 vS;
void main(){ float a=vA; vec3 alb=vec3(.75,.80,.86);
  #ifdef RAIN
  a*=(1.0-abs(vQ.x))*smoothstep(1.0,.3,abs(vQ.y)); alb*=1.5;
  #endif
  #ifdef SNOW
  a*=smoothstep(1.0,.25,length(vQ.xy)); alb=vec3(.92,.95,1.0);
  #endif
  #ifdef LEAF
  float lf=abs(vQ.x)-(1.0-vQ.y*vQ.y)*.72; if(lf>0.0) discard; alb=vQ.z<.3?vec3(.45,.06,.02):vQ.z<.6?vec3(.56,.22,.03):vec3(.60,.40,.06); alb*=.7+.5*vQ.w;
  #endif
  if(a<.004) discard; vec3 c=lit(alb,vW,vS.x,cloudShade(vW)*vS.y); vec4 o=outc(c,vW,1.0); gl_FragColor=vec4(o.rgb*a,a); }`;
const SVS = HGLSL + SHEL + /* glsl */`attribute vec4 iR; uniform vec4 uAmt; varying vec3 vW; varying vec4 vQ; varying float vA; varying vec2 vS;
void main(){ vA=0.0; vQ=vec4(0.0); vS=vec2(1.0); vW=vec3(0.0); gl_Position=vec4(2.0,2.0,2.0,1.0); if(iR.w>uAmt.x) return; float t=uTime*(3.6+iR.x)+iR.y*17.0, id=floor(t), a=fract(t); vec2 h=vec2(h21(vec2(id,iR.x*913.0)),h21(vec2(id*1.7,iR.z*517.0))); vec2 xz=uCam.xz+(h-.5)*13.0; float g=landH(xz); if(g<.02) return; vec3 p=vec3(xz.x,g+.006,xz.y); if(sheltered(p+vec3(0,.1,0))>.5) return; float can=textureLod(tMapN,mapUV(xz),1.0).b; float s=.010+.045*a; vec3 C=p-uCam; vec3 r=normalize(vec3(-C.z,0.0,C.x)); p+=r*position.x*s+vec3(0,1,0)*(position.y*.5+.5)*s*1.1; vW=p; vQ=vec4(position.xy,a,0.0); vA=(1.0-a)*.5*mix(1.0,.4,can)*smoothstep(6.5,3.5,length(C.xz)); vS=vec2(1.0-.5*can); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`;
const SFS = LIT + `varying vec3 vW; varying vec4 vQ; varying float vA; varying vec2 vS; void main(){ float y=vQ.y*.5+.5; float e=abs(abs(vQ.x)-(.35+.6*y)); float a=vA*smoothstep(.28,.0,e)*(1.0-y); if(a<.01) discard; vec4 o=outc(lit(vec3(.8),vW,vS.x,.3),vW,1.0); gl_FragColor=vec4(o.rgb*a,a); }`;

export class Precip {
  constructor(P, T, k = 1) {
    this.shel = { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }; this.off = { r: new THREE.Vector3(), s: new THREE.Vector3(), l: new THREE.Vector3() }; this.P = P; this.T = T; this.k = k; const base = { tH: { value: T.H }, tCov: { value: T.C }, uShel: this.shel };
    const mk = (def, n, amt, off, vs = PVS, fs = PFS) => { const u = { ...base, uAmt: { value: new THREE.Vector4(...amt) }, uOff: { value: off } }; const m = new THREE.Mesh(quadGeo(n, 5 + n), makeMat({ name: 'air' + def, vs, fs, uniforms: u, defines: { [def]: 1 }, side: THREE.DoubleSide, ...BL })); m.frustumCulled = false; m.renderOrder = 80; m.visible = false; m.userData.u = u; P.scene.add(m); return m; };
    this.rain = mk('RAIN', 5200, [0, 22, 13, 0], this.off.r); this.snow = mk('SNOW', 7000, [0, 20, 11, 1], this.off.s); this.leaf = mk('LEAF', 420, [0, 46, 15, 2], this.off.l); this.splash = mk('SPL', 320, [0, 0, 0, 0], this.off.r, SVS, SFS);
  }
  update(dt, w) { const wx = w.windX * w.wind, wz = w.windZ * w.wind; const f = (o, vx, vy, vz, B, H) => { o.x += vx * dt; o.y += vy * dt; o.z += vz * dt; for (const [k, m] of [['x', B * 40], ['y', H * 40], ['z', B * 40]]) if (Math.abs(o[k]) > m) o[k] -= Math.sign(o[k]) * m; }; f(this.off.r, wx * 3.8, -9, wz * 3.8, 22, 13); f(this.off.s, wx * 3.2, -1.05, wz * 3.2, 20, 11); f(this.off.l, wx * 3.6, -0.95, wz * 3.6, 46, 15);
    const set = (m, a) => { m.visible = a > 0.004; m.userData.u.uAmt.value.x = clamp(a * this.k); }; set(this.rain, Math.pow(w.rain, 0.7)); set(this.splash, Math.pow(w.rain, 0.6) * 1.2); set(this.snow, Math.pow(w.snow, 0.75)); set(this.leaf, w.leafFall); }
}

// ---- a pool of soft sprites simulated on the processor ----
const KIND = { smoke: 0, spark: 1, drop: 2, chip: 3, steam: 4 };
const QVS = /* glsl */`attribute vec4 iP, iC, iT; varying vec3 vW; varying vec2 vQ; varying vec4 vC, vT; void main(){ vec3 r=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x), u=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y); float c=cos(iT.y), s=sin(iT.y); vec2 q=mat2(c,s,-s,c)*position.xy; vec3 p=iP.xyz+(r*q.x+u*q.y)*iP.w; if(iT.x>2.5&&iT.x<3.5) p=iP.xyz+(r*q.x*1.6+u*q.y*.6)*iP.w; vW=p; vQ=position.xy; vC=iC; vT=iT; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`;
const QFS = HGLSL + LIT + /* glsl */`varying vec3 vW; varying vec2 vQ; varying vec4 vC, vT; void main(){ float r=length(vQ), a; vec3 c;
  if(vT.x<.5||vT.x>3.5){ float n=texture(tNoise,vQ*.16+vT.w+vec2(0.0,-uTime*.03)).r*.62+texture(tNoise,vQ*.38+vT.w*3.0).g*.38; a=smoothstep(1.0,.15,r+(n-.5)*.9)*vC.a*smoothstep(.0,.35,vW.y-max(landH(vW.xz),0.0)+.05)*smoothstep(.25,1.1,length(vW-uCam)); float can=textureLod(tMapN,mapUV(vW.xz),2.0).b; vec3 V=normalize(vW-uCam); float fw=pow(sat(dot(V,uSunDir)),5.0); c=lit(vC.rgb,vW,1.0-.4*can,(1.0-.6*can)*cloudShade(vW)*(1.0+fw*2.2)); float lm=dot(c,vec3(.34,.5,.16)); c=mix(c,lm*vec3(1.16,.95,.80)*.55,uNight*.85)+vec3(1.0,.36,.08)*vT.z; a*=1.0-.35*uNight; }
  else if(vT.x<1.5){ a=smoothstep(1.0,.0,r); c=vC.rgb; gl_FragColor=vec4(c*a*vC.a,0.0); return; }
  else if(vT.x<2.5){ a=smoothstep(1.0,.4,r)*vC.a; c=lit(vC.rgb,vW,1.0,.8)*1.4+skyAt(vec3(0,1,0))*.25; }
  else { a=vC.a; c=lit(vC.rgb,vW,1.0,.7); }
  if(a<.004) discard; vec4 o=outc(c,vW,1.0); gl_FragColor=vec4(o.rgb*a,a); }`;
export class Puffs {
  constructor(P, T, cap = 640) { this.cap = cap; this.p = []; const g = quadGeo(1, 1); g.deleteAttribute('iR'); const mk = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; }; this.A = mk(); this.C = mk(); this.B = mk(); g.setAttribute('iP', this.A); g.setAttribute('iC', this.C); g.setAttribute('iT', this.B); g.instanceCount = 0; this.g = g; this.mesh = new THREE.Mesh(g, makeMat({ name: 'puffs', vs: QVS, fs: QFS, uniforms: { tH: { value: T.H } }, side: THREE.DoubleSide, ...BL })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 82; P.scene.add(this.mesh); this.wind = { x: 0, z: 0 }; }
  emit(kind, o) { if (this.p.length >= this.cap) this.p.shift(); this.p.push({ k: KIND[kind], x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, t: 0, s0: 0.1, s1: 0.2, c: [0.8, 0.8, 0.8], a: 0.5, em: 0, g: 0, drag: 0.6, wind: 1, rot: Math.random() * 6.28, spin: 0, seed: Math.random(), floor: -99, ...o }); }
  burst(kind, n, f) { for (let i = 0; i < n; i++) this.emit(kind, f(i)); }
  update(dt, cam) { const P = this.p, w = this.wind; let n = 0; for (let i = 0; i < P.length; i++) { const q = P[i]; q.t += dt; if (q.t >= q.life) continue; const d = Math.exp(-q.drag * dt); q.vx = (q.vx - w.x * q.wind) * d + w.x * q.wind; q.vz = (q.vz - w.z * q.wind) * d + w.z * q.wind; q.vy = q.vy * d - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rot += q.spin * dt; if (q.y < q.floor) { q.y = q.floor; q.vy = 0; q.vx *= 0.2; q.vz *= 0.2; q.spin = 0; if (q.k === 2) continue; } P[n++] = q; } P.length = n; if (!n) { this.mesh.visible = false; return; }
    const c = cam.position; for (const q of P) q.d = (q.x - c.x) ** 2 + (q.y - c.y) ** 2 + (q.z - c.z) ** 2; P.sort((a, b) => b.d - a.d); const A = this.A.array, C = this.C.array, B = this.B.array; for (let i = 0; i < n; i++) { const q = P[i], u = q.t / q.life, j = i * 4, fade = Math.min(1, u * (q.k === 0 || q.k === 4 ? 7 : 40)) * (1 - u) ** (q.k === 1 ? 0.7 : 1); A[j] = q.x; A[j + 1] = q.y; A[j + 2] = q.z; A[j + 3] = q.s0 + (q.s1 - q.s0) * Math.sqrt(u); C[j] = q.c[0]; C[j + 1] = q.c[1]; C[j + 2] = q.c[2]; C[j + 3] = q.a * (q.k === 3 ? Math.min(1, (1 - u) * 4) : fade); B[j] = q.k; B[j + 1] = q.rot; B[j + 2] = q.em * Math.max(0, 1 - u * 5); B[j + 3] = q.seed; } this.mesh.visible = true; this.g.instanceCount = n; for (const a of [this.A, this.C, this.B]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } }
}

const FVS = /* glsl */`attribute vec4 iR; uniform vec4 uF; /* intensity, width, height, seed */ uniform vec3 uPos; varying vec2 vQ; varying vec4 vR; varying vec3 vW; void main(){ float a=iR.x*6.2831, rr=sqrt(iR.y)*.55*uF.y; vec3 b=uPos+vec3(cos(a)*rr,0.0,sin(a)*rr); vec3 C=b-uCam; vec3 s=normalize(vec3(-C.z,0.0,C.x)); float h=uF.z*(.62+.55*iR.z)*(1.15-rr/max(uF.y,.01)), w=uF.y*(.42+.25*iR.z); vec3 p=b+s*position.x*w+vec3(0,1,0)*(position.y*.5+.5)*h; float y=position.y*.5+.5; p.xz+=uWind.xy*uWind.z*y*y*h*.55; vQ=vec2(position.x,y); vR=iR; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`;
const FFS = /* glsl */`uniform vec4 uF; varying vec2 vQ; varying vec4 vR; varying vec3 vW; void main(){ float t=uTime*(1.15+vR.z*.5)+vR.x*31.0+uF.w; float y=vQ.y, x=vQ.x; float n1=texture(tNoise,vec2(x*.16+vR.y*7.0,y*.22-t*.42)).r, n2=texture(tNoise,vec2(x*.42+vR.x*5.0,y*.5-t*.86)).g, n3=texture(tNoise,vec2(x*.9,y*1.1-t*1.5)).r; float n=n1*.55+n2*.32+n3*.13; x+=(n1-.5)*1.5*y+(n2-.5)*.5*sqrt(y); float w=.80*pow(max(1.0-y,0.0),.62)*(.35+.65*smoothstep(0.0,.18,y))+.03; float e=1.0-abs(x)/w; float f=smoothstep(.0,.55,e+(n-.5)*1.25*(.35+y))*smoothstep(1.0,.35,y+(n-.5)*.9)*smoothstep(0.0,.05,y); f*=uF.x; if(f<.004) discard; float core=f*(1.05-y*.75); vec3 c=mix(vec3(1.0,.11,.012),vec3(1.0,.40,.05),smoothstep(.12,.5,core)); c=mix(c,vec3(1.0,.72,.26),smoothstep(.45,.95,core)); float g=mix(.92,2.7,uNight), lick=.55+.45*smoothstep(.32,.62,n2*.6+n3*.5); gl_FragColor=vec4(c*f*g*.62*lick,f*mix(.34,.12,uNight)); }`;
export class Flame { // one body of fire
  constructor(P, n = 11, seed = 1) { const u = this.u = { uF: { value: new THREE.Vector4(0, 0.4, 0.8, seed * 3.7) }, uPos: { value: new THREE.Vector3() } }; this.mesh = new THREE.Mesh(quadGeo(n, seed + 77), makeMat({ name: 'flame', vs: FVS, fs: FFS, uniforms: u, side: THREE.DoubleSide, ...BL })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 81; this.mesh.visible = false; P.scene.add(this.mesh); this.P = P; }
  set(x, y, z, k, w, h) { this.mesh.visible = k > 0.01; this.u.uPos.value.set(x, y, z); this.u.uF.value.set(Math.min(1, k * 1.4), w, h, this.u.uF.value.w); }
  dispose() { this.P.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
}
