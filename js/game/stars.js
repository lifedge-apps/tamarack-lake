// Star pictures. The bright stars people have always steered by stand at their true places for the date, the hour and the
// latitude. Look at a picture and keep still, or rest beside the fire: its lines come out, then its name.
import * as THREE from '../../vendor/three.module.js';
import { makeMat } from '../render/globals.js';
import { FIGURES, starDir } from './sky-figures.js';
import { h } from '../ui/dom.js';
import { clamp, damp, smooth, angDiff } from '../util.js';

const LETTER = { michigan: 'm', alaska: 'a', australia: 'u' }, FMAX = 5;
const BL = { transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const SVS = /* glsl */`attribute vec4 aS; /* corner, brightness, figure */ uniform vec4 uSt; /* px across, px down, strength, base size */ uniform float uShow[${FMAX}]; varying vec2 vQ; varying float vB;
void main(){ vec4 c=projectionMatrix*vec4(mat3(viewMatrix)*position*900.0,1.0); int f=int(aS.w+.5); float on=uShow[f]; float s=uSt.w*(.75+.42*aS.z)*(1.0+.25*on); vQ=aS.xy; vB=aS.z*(1.0+.8*on)*smoothstep(-.01,.10,position.y); c.xy+=aS.xy*s*uSt.xy*c.w; gl_Position=vec4(c.xy,c.w*.99999,c.w); if(position.y<-.01) gl_Position=vec4(2.0,2.0,2.0,1.0); }`;
const SFS = /* glsl */`uniform vec4 uSt; uniform vec3 uTint; varying vec2 vQ; varying float vB; void main(){ float r=dot(vQ,vQ); if(r>1.0) discard; float a=exp(-r*8.0)*1.6+exp(-r*2.4)*.14*(1.0-r); gl_FragColor=vec4(min(uTint*vB*a*uSt.z*uExposure,vec3(40.0)),0.0); }`;
const LVS = /* glsl */`attribute vec3 aO; attribute vec4 aS; /* side, along, figure, dotted */ uniform vec4 uSt; uniform float uShow[${FMAX}]; varying vec3 vL; 
void main(){ mat3 V=mat3(viewMatrix); vec4 a=projectionMatrix*vec4(V*position*900.0,1.0), b=projectionMatrix*vec4(V*aO*900.0,1.0); float on=uShow[int(aS.z+.5)]; if(on<.004||a.w<1.0||b.w<1.0||min(position.y,aO.y)<-.01){ gl_Position=vec4(2.0,2.0,2.0,1.0); vL=vec3(0.0); return; }
  vec2 d=(b.xy/b.w-a.xy/a.w)/uSt.xy; float l=max(length(d),.001); vec2 n=vec2(-d.y,d.x)/l*(aS.y>.5?-1.0:1.0); a.xy+=n*aS.x*uSt.xy*1.5*a.w; vL=vec3(aS.x,on*smoothstep(-.01,.10,position.y)*(aS.w>.5?.5:1.0),aS.w>.5?aS.y*l*.5:-1.0); gl_Position=vec4(a.xy,a.w*.99999,a.w); }`;
const LFS = /* glsl */`uniform vec4 uSt; varying vec3 vL; void main(){ float a=1.0-abs(vL.x); a=smoothstep(0.0,.7,a); if(vL.z>=0.0) a*=step(.5,fract(vL.z/14.0)); gl_FragColor=vec4(vec3(.62,.82,1.0)*a*vL.y*uSt.z*.46*uExposure,0.0); }`;

export class StarPictures {
  constructor(g, guide) {
    this.g = g; this.guide = guide; const w = LETTER[g.wid] || 'm'; this.f = FIGURES.filter((f) => f.w.includes(w)).map((f) => ({ ...f, body: [...new Set(f.lines.flat())], k: 0, near: 0, open: 0, dir: f.stars.map(() => new THREE.Vector3()), c: new THREE.Vector3() })); this.t = 0; this.seeT = 0; this.on = false; this.look = null; this.rest = 0;
    const S = this.f.flatMap((f, i) => f.stars.map((s, j) => ({ f: i, j, b: 2.512 ** (2.2 - Math.max(-0.8, s.g)) }))), L = this.f.flatMap((f, i) => [...f.lines.map((l) => [l, 0]), ...(f.hint || []).map((l) => [l, 1])].flatMap(([l, dot]) => l.slice(1).map((b, q) => ({ f: i, a: l[q], b, dot })))); this.S = S; this.L = L;
    const quad = (n) => { const I = []; for (let i = 0; i < n; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); return I; }, at = (n, d) => { const a = new THREE.BufferAttribute(new Float32Array(n * 4 * d), d); a.setUsage(THREE.DynamicDrawUsage); return a; };
    const G = (this.gs = new THREE.BufferGeometry()); G.setAttribute('position', at(S.length, 3)); const a = at(S.length, 4); S.forEach((s, i) => { for (let c = 0; c < 4; c++) a.setXYZW(i * 4 + c, c & 1 ? 1 : -1, c & 2 ? 1 : -1, Math.sqrt(s.b), s.f); }); G.setAttribute('aS', a); G.setIndex(quad(S.length));
    const H = (this.gl = new THREE.BufferGeometry()); H.setAttribute('position', at(L.length, 3)); H.setAttribute('aO', at(L.length, 3)); const b = at(L.length, 4); L.forEach((l, i) => { for (let c = 0; c < 4; c++) b.setXYZW(i * 4 + c, c & 1 ? 1 : -1, c & 2 ? 1 : 0, l.f, l.dot); }); H.setAttribute('aS', b); H.setIndex(quad(L.length));
    const u = (this.u = { uSt: { value: new THREE.Vector4(0.002, 0.002, 0, 4) }, uShow: { value: new Array(FMAX).fill(0) }, uTint: { value: new THREE.Vector3(0.93, 0.96, 1) } }); this.mats = [makeMat({ name: 'starpic', vs: SVS, fs: SFS, uniforms: u, side: THREE.DoubleSide, ...BL }), makeMat({ name: 'starline', vs: LVS, fs: LFS, uniforms: u, side: THREE.DoubleSide, ...BL })];
    this.m = [new THREE.Mesh(G, this.mats[0]), new THREE.Mesh(H, this.mats[1])]; this.m.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 51 + i; m.visible = false; m.matrixAutoUpdate = false; }); this.el = null;
  }
  put(on) { if (on === this.on) return; this.on = on; const P = this.g.world.P; for (const m of this.m) { m.visible = on; if (on) P.scene.add(m); else P.scene.remove(m); } if (!on) this.names(null); }
  aim() { // where everything stands now
    const g = this.g, sky = g.world.sky, p = this.gs.attributes.position; for (const f of this.f) { f.c.set(0, 0, 0); f.stars.forEach((s, i) => starDir(s, sky, sky.day ?? g.day, sky.hour ?? g.hour, f.dir[i])); for (const i of f.at) f.c.add(f.dir[i]); f.c.normalize(); }
    this.S.forEach((s, i) => { const d = this.f[s.f].dir[s.j]; for (let c = 0; c < 4; c++) p.setXYZ(i * 4 + c, d.x, d.y, d.z); }); p.needsUpdate = true; const q = this.gl.attributes.position, o = this.gl.attributes.aO; this.L.forEach((l, i) => { const F = this.f[l.f], A = F.dir[l.a], B = F.dir[l.b]; for (let c = 0; c < 4; c++) { const [e, z] = c & 2 ? [B, A] : [A, B]; q.setXYZ(i * 4 + c, e.x, e.y, e.z); o.setXYZ(i * 4 + c, z.x, z.y, z.z); } }); q.needsUpdate = o.needsUpdate = true;
  }
  clear(d) { // is there open sky in that direction, past the hills and the treetops
    if (d.y < 0.05) return false; const land = this.g.world.land, c = this.g.cam.position, L = Math.hypot(d.x, d.z) || 1e-3, up = d.y / L, x = d.x / L, z = d.z / L; for (let s = 4; s < 420; s *= 1.28) { const X = c.x + x * s, Z = c.z + z * s, y = c.y + up * s, k = land.canopy(X, Z); if (land.height(X, Z) + (s < 16 ? (k > 0.75 ? 11 : 0) : k > 0.45 ? 14 : 0) > y) return false; } return true;
  }
  update(dt) {
    const g = this.g, W = g.world, sky = W.sky, w = W.w || {}, n = sky.u?.aNight.value.x || 0, open = 1 - smooth(0.5, 0.9, w.cover || 0), I = n * open; if (I < 0.02 || g.lapse || g.shel?.indoor) { this.look = null; return this.put(false); } this.put(true);
    if ((this.t -= dt) <= 0) { this.t = 0.1; this.aim(); } const H = innerHeight || 700, V = innerWidth || 1200, still = (this.guide.stand > 0.9 || !!g.sleeping?.rest) && !g.fishing.out && !g.animals?.threat() && !g.player.inCanoe, F = g.player.fwd, v = g.view, e = v.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10]; void F;
    this.u.uSt.value.set(2 / V, 2 / H, 0.034 * I, clamp(H / 230, 2.6, 4.6)); let best = null, bd = 1e9; for (const f of this.f) { const a = Math.acos(clamp(fx * f.c.x + fy * f.c.y + fz * f.c.z, -1, 1)); f.a = a; if (a < bd && f.c.y > 0.05) { bd = a; best = f; } }
    if ((this.seeT -= dt) <= 0) { this.seeT = 0.6; for (const f of this.f) { let k = 0; for (const i of f.at) if (this.clear(f.dir[i])) k++; f.open = k / f.at.length; } }
    this.look = null; for (const f of this.f) { const hit = f === best && still && fy > 0.04 && f.open >= 0.6 && f.a < (f.small ? 0.17 : 0.42); f.near = hit ? f.near + dt : 0; f.k = damp(f.k, f.near > 0.25 ? 1 : 0, f.near > 0 ? 1.1 : 1.8, dt); if (f.k < 0.004) f.k = 0; if (hit) this.look = f; if (f.near > 2.2 && !this.guide.has(f.id)) { this.guide.hit('star:' + f.id, true); this.guide.lift(2); g.audio?.ui('objective'); } }
    this.f.forEach((f, i) => { this.u.uShow.value[i] = f.k; }); this.names(still && fy > 0.1 ? best : null);
  }
  names(next) { // names stand beside the pictures; with none in view, the nearest one is pointed out
    const g = this.g, hud = g.ui.hud.root; if (!this.el) { if (!this.on) return; this.el = h('div', { class: 'skynames', 'aria-hidden': 'true' }); hud.prepend(this.el); this.tags = this.f.map((f) => { const n = h('b', {}, f.n), s = f.stars.map((q, i) => (q.n ? [i, h('i', {}, q.n)] : null)).filter(Boolean); this.el.append(n, ...s.map((q) => q[1])); return { n, s }; }); this.way = h('em', {}); this.el.append(this.way); }
    if (!this.on) { this.el.remove(); this.el = null; return; } const v = g.view, p = (this.p ||= new THREE.Vector3()), W = innerWidth, H = innerHeight, set = (e, d, k, dy) => { p.copy(d).multiplyScalar(900).add(v.position).project(v); const on = k > 0.05 && p.z < 1.0001 && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98; e.style.opacity = on ? k.toFixed(2) : '0'; if (on) e.style.transform = `translate(${((p.x * 0.5 + 0.5) * W).toFixed(1)}px,${((0.5 - p.y * 0.5) * H + dy).toFixed(1)}px)`; };
    const under = (e, f, k) => { let x = 0, y = -1e9, on = k > 0.05; if (on) for (const j of f.body) { p.copy(f.dir[j]).multiplyScalar(900).add(v.position).project(v); if (p.z > 1.0001) on = false; x += (p.x * 0.5 + 0.5) * W / f.body.length; y = Math.max(y, (0.5 - p.y * 0.5) * H); } e.style.opacity = on ? k.toFixed(2) : '0'; if (on) e.style.transform = `translate(${x.toFixed(1)}px,${Math.min(H - 60, y + 14).toFixed(1)}px)`; };
    this.f.forEach((f, i) => { const T = this.tags[i], k = smooth(0.45, 0.95, f.k); under(T.n, f, k); for (const [j, e] of T.s) set(e, f.dir[j], k * 0.9, -20); });
    const want = next && !this.look && next.open >= 0.6 && this.guide.stand > 1.6 && !(g.ui.hud.toastT > 0) ? next : null; let t = ''; if (want) { const e = v.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]), to = Math.atan2(want.c.x, -want.c.z), d = angDiff(yaw, to); t = Math.abs(d) > 0.35 ? (d > 0 ? `${want.n} is to the right` : `${want.n} is to the left`) : want.c.y > -e[9] + 0.15 ? `${want.n} is higher up` : want.c.y < -e[9] - 0.15 ? `${want.n} is lower down` : ''; } if (t) this.way.textContent = t; this.way.className = t ? 'on' : '';
  }
  stop() { this.put(false); this.el?.remove(); this.el = null; this.gs.dispose(); this.gl.dispose(); for (const m of this.mats) m.dispose(); }
}
