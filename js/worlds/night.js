import { World, track, T, U, V3, clamp, mix, smooth, lin, SKY, NSKY, skyU, CODE } from '../core.js';
import { pass } from '../stage.js';
import { Net, H, W0, SPAN } from '../net.js';

// 23:00. The moon is the output of a small network that is learning what a circle is.
const MR = 10, MC = [0, 17, -64], G4 = H / 4;
export class Night extends World {
  constructor() {
    super({
      name: 'night', bloom: .52, gain: 1.36, stars: 1,
      sky: { stops: [[0, '#34479d'], [.07, '#212f7c'], [.22, '#141d5c'], [.46, '#0c1240'], [.8, '#080b2c'], [1, '#070a26']], sun: [0, .2, -1], sunColor: '#c9ccff', halo: [.02, .07, 0, 0] },
      key: { at: [0, 17, -63], color: '#eceaff', power: 2.6, range: [.14, .5], open: 6 },
      floor: { color: '#dfe1f6', amb: '#1c2560', level: .36, wet: 1 }
    });
    this.net = new Net(); this.ring(MC, 0, MR, 0); this.wideRing = 1.34; this.probe = { x: 0, y: 0, on: 0 }; this.grid = new Float32Array(56 * 56); this.fresh = true; this.paused = false;
    // the network, evaluated for every pixel of a small texture on the GPU
    this.fu = { A: { value: Array.from({ length: H }, () => new T.Vector3()) }, B: { value: Array.from({ length: H * G4 }, () => new T.Vector4()) }, Bb: { value: new Float32Array(H) }, C: { value: Array.from({ length: G4 }, () => new T.Vector4()) }, Cb: { value: 0 } };
    this.fm = pass(`uniform vec3 A[${H}]; uniform vec4 B[${H * G4}]; uniform float Bb[${H}]; uniform vec4 C[${G4}]; uniform float Cb;
void main(){ vec3 p = vec3((vUv*2. - 1.)*${SPAN.toFixed(3)}, 1.); vec4 a[${G4}]; for(int g = 0; g < ${G4}; g++) a[g] = sin(${W0.toFixed(2)}*vec4(dot(A[g*4], p), dot(A[g*4+1], p), dot(A[g*4+2], p), dot(A[g*4+3], p)));
 float o = Cb; for(int g = 0; g < ${G4}; g++){ int i = g*4; vec4 s = vec4(Bb[i], Bb[i+1], Bb[i+2], Bb[i+3]);
  for(int j = 0; j < ${G4}; j++) s += vec4(dot(B[i*${G4} + j], a[j]), dot(B[(i+1)*${G4} + j], a[j]), dot(B[(i+2)*${G4} + j], a[j]), dot(B[(i+3)*${G4} + j], a[j]));
  o += dot(C[g], tanh(s)); }
 gl_FragColor = vec4(1./(1. + exp(-o)), o, 0., 1.); }`, this.fu);
  }
  link(next) {
    super.link(next); const d = this.disc, u = d.material.uniforms; d.geometry = new T.PlaneGeometry(2 * SPAN * MR, 2 * SPAN * MR);
    u.uField = this.field ??= { value: null }; u.uForce = this.force ??= { value: 0 }; u.uProbe = this.uProbe ??= { value: V3(0, 0, 0) };
    d.material = new T.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec3 vW; varying vec2 vP; void main(){ vP = position.xy/' + MR.toFixed(1) + '; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `${CODE} varying vec3 vW; varying vec2 vP; uniform float uMirrorPass, uLive, uForce, uTime; uniform sampler2D uPortal, uField; uniform vec2 uRes; uniform mat3 uTurn; uniform vec3 uFloor, uProbe; ${NSKY}
void main(){ vec3 d = normalize(vW - cameraPosition); if(uMirrorPass > .5) d.y = -d.y; d = uTurn*d;
 float f = texture2D(uField, vP/${(2 * SPAN).toFixed(3)} + .5).r, r = length(vP); float win = 1. - smoothstep(1.13, 1.33, r);
 float w = fwidth(f)*1.1 + .004, m = smoothstep(.5 - w, .5 + w, f)*win; float cw = fwidth(r)*1.2; m = mix(m, 1. - smoothstep(1. - cw, 1. + cw, r), uForce);
 vec3 c = nsky(vec3(d.x, abs(d.y) + .002, d.z)); if(d.y < 0.) c = mix(c, vec3(.86, .86, .92), .5); if(uLive > .001 && uMirrorPass < .5) c = mix(c, dec(texture2D(uPortal, gl_FragCoord.xy/uRes).rgb), uLive);
 c *= 1.06 - .16*smoothstep(.2, 1., r);
 float k = (1. - uForce)*win*(1. - m); float fw = fwidth(f*7.) + 1e-4, iso = 1. - smoothstep(0., 1.6, abs(fract(f*7. + .5) - .5)/fw);
 vec3 g = vec3(.62, .68, 1.)*(pow(f, 1.6)*.55 + iso*smoothstep(.03, .2, f)*.32)*k;
 float pr = length(vP - uProbe.xy); g += vec3(1., .72, .42)*uProbe.z*(smoothstep(.045, .03, pr)*1.6 + smoothstep(.012, .0, abs(pr - .075))*.8)*(1. - uForce);
 if(m > .5) c = mix(c, vec3(1., .42, .2), uProbe.z*(1. - uForce)*max(smoothstep(.034, .026, pr), smoothstep(.012, .004, abs(pr - .062))));
 float gm = max(g.r, max(g.g, g.b)); m = clamp(m, 0., 1.); gl_FragColor = vec4(enc(c + g*step(.99, m))*m + enc(g*.8)*(1. - m)*smoothstep(0., .02, gm), m + (1. - m)*clamp(gm*.55, 0., .6)); }`
    });
    d.renderOrder = 3;
  }
  async load() {
    await this.baked('s4');
    this.rt = new T.WebGLRenderTarget(224, 224, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); this.field.value = this.rt.texture;
    this.web(); this.clouds([[-210, 40, -520, 240, 1], [260, 58, -560, 260, 2], [-420, 90, -700, 260, 4], [90, 26, -760, 260, 3]], { sun: '#5c6cc0', amb: '#27317e', haze: .3 });
    this.ready = true;
  }
  // Weights drawn as an astrolabe: outer ring = first layer, inner ring = second layer
  web() {
    const R = [1.86, 1.55, 1.235], ang = (l, i) => l === 0 ? (i ? 0 : Math.PI) : i / H * 2 * Math.PI + (l === 2 ? Math.PI / H : 0), pos = [], ring = []; this.edges = [];
    const add = (l0, i0, l1, i1, k, j) => { pos.push(R[l0], ang(l0, i0), l0, l1 === 3 ? 1.03 : R[l1], l1 === 3 ? ang(2, i0) : ang(l1, i1), l1 === 3 ? 2 : l1); this.edges.push([k, j]); };
    for (let i = 0; i < H; i++) { add(0, 0, 1, i, 0, i * 3); add(0, 1, 1, i, 0, i * 3 + 1); } for (let i = 0; i < H; i++) for (let j = 0; j < H; j++) add(1, j, 2, i, 1, i * (H + 1) + j); for (let i = 0; i < H; i++) add(2, i, 3, 0, 2, i);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); this.wA = new T.BufferAttribute(new Float32Array(this.edges.length * 2), 1); this.wA.setUsage(T.DynamicDrawUsage); g.setAttribute('aW', this.wA);
    const place = `vec3 place(vec3 p){ float a = p.y + (p.z < .5 ? 0. : p.z < 1.5 ? uTime*.018 : -uTime*.026); return vec3(cos(a)*p.x*${MR.toFixed(1)}, sin(a)*p.x*${MR.toFixed(1)}, 0.); }`;
    this.webFade = { value: 1 };
    const L = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, uniforms: { uTime: U.uTime, uF: this.webFade }, vertexShader: `attribute float aW; uniform float uTime; varying float vA; varying vec2 vL; ${place} void main(){ vA = aW; vec3 q = place(position); vL = q.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(q, 1.); }`, fragmentShader: `${CODE} varying float vA; varying vec2 vL; uniform float uF; void main(){ float r = length(vL)/${MR.toFixed(1)}; float a = abs(vA)*uF*smoothstep(1.0, 1.06, r); vec3 c = vA > 0. ? vec3(1., .78, .5) : vec3(.5, .66, 1.); gl_FragColor = vec4(enc(c*a*.34), 1.); }` }));
    L.position.set(MC[0], MC[1], MC[2] - .4); L.frustumCulled = false; L.renderOrder = 1; this.root.add(L); this.lines = L;
    const n = 2 + 2 * H, nq = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); nq.index = q.index; nq.setAttribute('position', q.attributes.position); const P = new Float32Array(n * 3); let o = 0; const pn = (l, i) => P.set([R[l], ang(l, i), l], 3 * o++); pn(0, 0); pn(0, 1); for (let i = 0; i < H; i++) pn(1, i); for (let i = 0; i < H; i++) pn(2, i);
    nq.setAttribute('aP', new T.InstancedBufferAttribute(P, 3)); this.nA = new T.InstancedBufferAttribute(new Float32Array(n), 1); this.nA.setUsage(T.DynamicDrawUsage); nq.setAttribute('aV', this.nA); nq.instanceCount = n;
    const N = new T.Mesh(nq, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, side: T.DoubleSide, uniforms: { uTime: U.uTime, uF: this.webFade }, vertexShader: `attribute vec3 aP; attribute float aV; uniform float uTime; varying vec2 vQ; varying float vV; ${place} void main(){ vQ = position.xy*2.; vV = aV; vec3 q = place(aP) + vec3(position.xy*(1.5 + 2.2*abs(aV)), 0.); gl_Position = projectionMatrix*modelViewMatrix*vec4(q, 1.); }`, fragmentShader: `${CODE} varying vec2 vQ; varying float vV; uniform float uF; void main(){ float r = length(vQ); vec3 c = vV > 0. ? vec3(1., .8, .55) : vec3(.55, .7, 1.); float k = exp(-r*r*34.)*(1.4 + 4.*abs(vV)) + exp(-r*r*5.)*.32*abs(vV)*(1. - smoothstep(.7, 1., r)); gl_FragColor = vec4(enc(c*k*uF), 1.); }` }));
    N.position.set(MC[0], MC[1], MC[2] - .3); N.frustumCulled = false; N.renderOrder = 2; this.root.add(N); this.nodes = N;
  }
  path(a) {
    const w = clamp((a - .5) / .9), sx = mix(0, -.32, w), sy = mix(-.36, -.02, w), f = mix(50, 42, w);
    return track([
      [-.06, 0, 8.3, 0, 0, 8.3, -50, 50, 0, 0], [.02, .4, 6.9, -3, 0, 11, -64, 50, sx * .5, sy * .5],
      [.16, mix(2, 1.4, w), 4.4, mix(6, -1, w), 0, mix(14.6, 12.8, w), -64, f, sx, sy], [.5, mix(1.6, .4, w), 4.3, mix(4, -4, w), 0, mix(14.6, 12.8, w), -64, f, sx, sy],
      [.68, -1.6, 8.8, -17, 0, 15, -64, 44, sx * .4, sy * .4], [.81, -.6, 15.8, -38, 0, 16.8, -64, 46, 0, 0], [.88, 0, 17.2, -51, 0, 17, -80, 48, 0, 0], [.94, 0, 17, -64, 0, 17, -114, 50, 0, 0]
    ]);
  }
  teach(name) { this.net.shape(name); this.grid.fill(0); }
  forget() { const n = this.net.name; this.net.reset(); if (n !== 'yours') this.net.shape(n); }
  paint(x, y, first) { const n = 56, g = this.grid; if (first) { if (this.net.name !== 'yours') g.fill(0); this.net.learn(g, n); } const cx = (x / SPAN * .5 + .5) * n - .5, cy = (y / SPAN * .5 + .5) * n - .5, R = 3.7; for (let j = Math.max(0, cy - 7 | 0); j < Math.min(n, cy + 7); j++) for (let i = Math.max(0, cx - 7 | 0); i < Math.min(n, cx + 7); i++) g[j * n + i] = Math.max(g[j * n + i], 1 - smooth(R - 1.2, R + 1.2, Math.hypot(i - cx, j - cy))); }
  // screen point -> moon coordinates
  hit(ray) { const k = (MC[2] - ray.origin.z) / ray.direction.z; if (k < 0) return null; const x = (ray.origin.x + ray.direction.x * k - MC[0]) / MR, y = (ray.origin.y + ray.direction.y * k - MC[1]) / MR; return Math.max(Math.abs(x), Math.abs(y)) < SPAN ? [x, y] : null; }
  update(t, time, dt, dir) {
    if (!this.ready) return; const n = this.net;
    if (t < 0 && !this.fresh && !this.touched) { n.reset(11 + (time * 7 | 0)); n.shape('circle'); this.fresh = true; }
    if (t > .03 && t < .9 && !this.paused) { this.fresh = false; const k = clamp(Math.round(dt * 75), 1, 4) * (this.touched ? 3 : 1); for (let i = 0; i < k; i++) n.step(40, this.touched ? .012 : .009); }
    this.force.value = smooth(.7, .82, t); this.webFade.value = (1 - smooth(.74, .86, t)) * smooth(-.06, .1, t);
    // which neurons fire for the point under the pointer
    let x = Math.sin(time * .43) * .95, y = Math.cos(time * .31) * .8, on = 0; if (this.point) { [x, y] = this.point; on = 1; } this.uProbe.value.set(x, y, mix(this.uProbe.value.z, on * (t > .06 && t < .7 ? 1 : 0), Math.min(1, dt * 8))); this.value = n.see(x, y);
    const [A, B, C] = n.p, V = this.nA.array; V[0] = x; V[1] = y; for (let i = 0; i < H; i++) { V[2 + i] = n.a1[i]; V[2 + H + i] = n.a2[i]; } this.nA.needsUpdate = true;
    const W = this.wA.array, S = [.34, 1.1, .5]; this.edges.forEach(([k, j], i) => { const v = Math.tanh(n.p[k][j] * S[k]) * (k === 1 ? .2 : .34); W[i * 2] = W[i * 2 + 1] = v; }); this.wA.needsUpdate = true;
    const f = this.fu; for (let i = 0; i < H; i++) { f.A.value[i].set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]); f.Bb.value[i] = B[i * (H + 1) + H]; for (let g = 0; g < G4; g++) f.B.value[i * G4 + g].fromArray(B, i * (H + 1) + g * 4); } for (let g = 0; g < G4; g++) f.C.value[g].fromArray(C, g * 4); f.Cb.value = C[H];
    dir.stage.blit(this.fm, this.rt);
  }
}
