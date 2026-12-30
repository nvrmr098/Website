import { World, track, T, U, V3, clamp, mix, smooth, lin, bin, tex, bakedMaterial, CODE } from '../core.js';

// 02:00. Inside the moon: a carousel of small worlds, one per project.
const TR = 7.4, CZ = 3.35, GR = 1.75, N = 6, FZ = -.62;
const SKYC = [['#ffb37a', '#33246f'], ['#ffeeb4', '#ff9152'], ['#e2f4ff', '#2f8fee'], ['#ffdfa6', '#e24f36'], ['#ffe6ec', '#8465dc'], ['#ffe4a8', '#23808f']];
export class Inside extends World {
  constructor() {
    super({
      name: 'inside', bloom: .16, gain: .96,
      sky: { stops: [[0, '#fbf9fd'], [.08, '#f1eff7'], [.3, '#e3e2ef'], [.6, '#d3d4e6'], [.85, '#c8cae0'], [1, '#c4c6de']], sun: [-.4, .8, .4], sunColor: '#fff3e4', halo: [.03, 0, 0, 0] },
      key: { dir: [-.12, 1, .22], color: '#fff6ea', power: .5, range: [.5, 1.1], open: 1.1 },
      floor: { color: '#fbfaff', amb: '#dcdbe8', level: .3, wet: .62, fog: 300 }
    });
    this.entry = [0, 27]; this.ring([0, 8.3, -48], 0, 9.25); this.angle = 0; this.target = 0; this.sel = 0;
  }
  async load() {
    const [h, gl, gh] = await Promise.all([this.baked('s5'), tex('assets/s5_globes_l.webp'), bin('assets/s5_globes.json')]);
    { const P = gh.attr.position.array, K = gh.attr.cls.array; for (let i = 0; i < K.length; i++) { const x = P[i * 3] - 12 * Math.round(P[i * 3] / 12), z = P[i * 3 + 2], r = Math.hypot(x, z); if (K[i] === 3 && Math.abs(r - 1.5764) < .004) { P[i * 3] += x * .0165; P[i * 3 + 2] = z * 1.0165; if (Math.abs(gh.attr.normal.array[i * 3 + 1]) < .3) { K[i] = 12; gh.attr.col.array.set([27, 27, 42, 74], i * 4); } } } } // the floors reach the glass, a dark seal closes the gap
    this.own(this.still, ['uRelief']).uRelief.value = .5; this.mat.uniforms.uSalted.value = 0;
    const m = this.gmat = bakedMaterial(this); m.uniforms.uMap.value = gl; m.uniforms.uM.value = gh.M; m.uniforms.uGain.value = .92; m.uniforms.uDS.value = 4.2; m.uniforms.uSalted.value = 0; this.globes = [];
    const part = k => { const [start, count] = gh.parts[k], g = new T.BufferGeometry(); for (const a in gh.attr) g.setAttribute(a, gh.attr[a]); g.setIndex(gh.index); g.setDrawRange(start, count); const me = new T.Mesh(g, m); me.frustumCulled = false; me.position.fromArray(gh.pivots[k]).negate(); const p = new T.Group(); p.add(me); return p; };
    const sph = new T.SphereGeometry(GR, 56, 36);
    for (let i = 0; i < N; i++) {
      const g = part('g' + i); this.root.add(g); this.globes.push(g);
      const inner = new T.Mesh(sph, new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: lin(SKYC[i][0]) }, b: { value: lin(SKYC[i][1]) }, uMirrorPass: U.uMirrorPass }, vertexShader: 'varying vec3 p; varying float y; void main(){ p = position; vec4 w = modelMatrix*vec4(position, 1.); y = w.y; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: `${CODE} varying vec3 p; varying float y; uniform vec3 a, b; uniform float uMirrorPass; void main(){ if(p.y < ${(FZ - .02).toFixed(2)} || (uMirrorPass > .5 && y > 0.)) discard; float t = smoothstep(${FZ.toFixed(2)}, 1.5, p.y); vec3 c = mix(a, b, t*t*(3. - 2.*t)); gl_FragColor = vec4(enc(c*(.95 - .12*smoothstep(1.2, 1.75, length(p.xy)))), 1.); }` })); inner.scale.setScalar(.992); g.add(inner);
      const glass = new T.Mesh(sph, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uMirrorPass: U.uMirrorPass, uB: { value: lin(SKYC[i][1]) } }, vertexShader: 'varying vec3 vN, vW, vP; void main(){ vP = position; vN = mat3(modelMatrix)*normal; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
        fragmentShader: `${CODE} varying vec3 vN, vW, vP; uniform float uMirrorPass; uniform vec3 uB; float bx(vec2 p, vec2 c, vec2 s, float r){ vec2 q = abs(p - c) - s; return 1. - smoothstep(-.012, .012, length(max(q, 0.)) - r); }
void main(){ if(vP.y < ${(FZ - .06).toFixed(2)} || (uMirrorPass > .5 && vW.y > 0.)) discard; vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if(uMirrorPass > .5){ n.y = -n.y; v.y = -v.y; } float c = clamp(dot(n, v), 0., 1.), F = pow(1. - c, 4.2); vec3 r = reflect(-v, n);
 vec2 q = r.xy/(abs(r.z) + .35); float w = r.z > -.2 ? bx(q, vec2(-.95, 1.02), vec2(.2, .3), .05)*(1. - .9*(step(abs(q.x + .95), .018) + step(abs(q.y - 1.02), .018))) : 0.; w += .4*bx(q, vec2(1.25, -.1), vec2(.03, .5), .05)*step(-.2, r.z);
 float rim = smoothstep(.42, 0., c); vec3 col = vec3(1.)*(w*.62 + F*.35) + uB*.12*rim; float al = clamp(w*.5 + F*.75 + rim*.18, 0., .92); gl_FragColor = vec4(enc(col/max(al, .02))*al, al); }` })); glass.renderOrder = 4; g.add(glass);
    }
    this.cars = [0, 1, 2].map(k => { const c = part('car' + k); this.globes[5].add(c); return c; });
    this.ready = true; this.turn(0);
  }
  turn(i) { const s = -i * Math.PI / 3; const d = ((s - this.target) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; this.target += d; this.sel = (i % N + N) % N; }
  pick(ray) { let best = -1, bd = 1e9; this.globes?.forEach((g, i) => { const o = g.position.clone().sub(ray.origin), k = o.dot(ray.direction), d = o.lengthSq() - k * k; if (k > 0 && d < GR * GR && k < bd) { bd = k; best = i; } }); return best; }
  path(a) {
    const w = clamp((a - .5) / .9), sx = mix(0, -.36, w), sy = mix(-.42, -.09, w), f = mix(46, 34, w), z = mix(21.5, 17.4, w);
    return track([
      [-.06, 0, 17, 27, 0, 17, -23, 50, 0, 0], [.02, 0, 15.2, 26, 0, 6, -10, 48, sx * .3, sy * .3], [.16, 0, 5.4, z + .6, 0, 3.15, 0, f, sx, sy], [.4, 0, 5.0, z, 0, 3.15, 0, f, sx, sy], [.68, 0, 5.2, z - .2, 0, 3.15, 0, f, sx, sy],
      [.8, 0, 11.4, 12, 0, 8.2, -40, 44, 0, 0], [.88, 0, 10.4, -16, 0, 8.3, -70, 48, 0, 0], [.94, 0, 8.3, this.exit.c.z, 0, 8.3, -98, 50, 0, 0]
    ]);
  }
  update(t, time, dt) {
    if (!this.ready || !this.globes) return; this.angle += (this.target - this.angle) * Math.min(1, dt * 4.2); const c = Math.cos(this.angle), s = Math.sin(this.angle);
    if (this.parts.table) this.parts.table.rotation.y = this.angle;
    this.globes.forEach((g, i) => { const a = -Math.PI / 2 + i * Math.PI / 3, x = TR * Math.cos(a), z = -TR * Math.sin(a); g.position.set(x * c + z * s, CZ + Math.sin(time * .7 + i * 1.7) * .0, -x * s + z * c); g.rotation.y = g.position.x * .055; });
    this.cars?.forEach((g, k) => { const a = time * .55 - k * .45; g.position.set(1.05 * Math.cos(a), FZ + .055, -1.05 * Math.sin(a)); g.rotation.y = a; });
  }
}
