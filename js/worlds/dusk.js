import { World, track, T, U, V3, clamp, mix, smooth, lin, bin, tex, litMaterial, CODE } from '../core.js';

// 18:00. A robot arm puts the sun away. Tomorrow's suns are already on the belt.
const PAL = {
  a: [['#ffe08c', '#ffb75e', '#f98a4c', '#dc5a55', '#8a4070', '#4c2a6a'], [0, .05, .16, .32, .62, 1]],
  b: [['#ffa552', '#f4693d', '#cf4350', '#8a2f5c', '#48235e', '#241850'], [0, .05, .15, .32, .62, 1]],
  c: [['#3a448f', '#2b3277', '#1d2260', '#141849', '#0c0f34', '#070a26'], [0, .06, .18, .38, .7, 1]]
};
const DAYS = { en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] };
export class Dusk extends World {
  constructor() {
    super({
      name: 'dusk', bloom: .62, gain: .8,
      sky: { stops: PAL.a[0].map((c, i) => [PAL.a[1][i], c]), sun: [0, .3, -1], sunColor: '#ffb45a', halo: [.1, .5, .9, 0] },
      key: { at: [.5, 13.6, -34], color: '#ffd27a', power: 1.4, range: [.5, 1.2], open: 2.2 },
      floor: { color: '#f4e4dc', amb: '#a8604f', level: .36, wet: 1 }
    });
    for (const k in PAL) PAL[k].lin ??= PAL[k][0].map(lin);
    this.ring([-13, 8.3, -74], 11 * Math.PI / 180, 9.25); this.s = 0;
  }
  async load() {
    try { await document.fonts.load('750 46px Anek'); } catch { }
    const [h, al, ah] = await Promise.all([this.baked('s3', { map: 'a', ground: false }), tex('assets/s3_arm_l.webp'), bin('assets/s3_arm.json')]);
    const st = {}; await Promise.all(['a', 'b', 'c'].map(async k => { const [l, g] = await Promise.all([tex(`assets/s3${k}_l.webp`), tex(`assets/s3${k}_g.webp`, { aniso: 8 })]); st[k] = { l, g, amb: new T.Color().setRGB(...h.ambs[k], T.LinearSRGBColorSpace) }; }));
    this.st = st; this.maps = ['b', 'c'].flatMap(k => [st[k].l, st[k].g]); this.mat.side = T.DoubleSide; this.mat.uniforms.uSide.value = 1; const u = this.ground.material.uniforms; u.uPatch.value.set(...h.patch); u.uM.value = h.M * this.gain; u.uHas.value = 1; u.uHole.value.set(h.well[0], -h.well[1], h.well[2]);
    // robot
    const m = this.arm = litMaterial(this); m.uniforms.uMap.value = al; m.uniforms.uM.value = ah.M; this.rob = {};
    const part = k => { const [start, count] = ah.parts[k], g = new T.BufferGeometry(); for (const a in ah.attr) g.setAttribute(a, ah.attr[a]); g.setIndex(ah.index); g.setDrawRange(start, count); const me = new T.Mesh(g, m); me.frustumCulled = false; me.position.fromArray(ah.pivots[k]).negate(); const p = new T.Group(); p.add(me); return p; };
    for (const k of ['turret', 'lower', 'upper', 'claw']) { this.rob[k] = part(k); this.rob[k].matrixAutoUpdate = k === 'turret' || k === 'claw'; this.root.add(this.rob[k]); }
    this.rob.turret.position.set(10, 1.5, -37);
    this.signs = []; this.tagGain = { value: 1 };
    this.trays = Array.from({ length: 14 }, (_, i) => {
      const p = part('tray'); p.position.set(0, 2, -50); this.root.add(p); const c = document.createElement('canvas'); c.width = 256; c.height = 128; const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; this.signs.push(tx);
      const s = new T.Mesh(new T.PlaneGeometry(1.7, .85), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: { value: tx }, g: this.tagGain, uMirrorPass: U.uMirrorPass }, vertexShader: 'varying vec2 vUv; varying float y; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); y = w.y; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: CODE + 'varying vec2 vUv; varying float y; uniform sampler2D t; uniform float g, uMirrorPass; void main(){ if(uMirrorPass > .5 && y > 0.) discard; gl_FragColor = vec4(enc(texture2D(t, vUv).rgb*g), 1.); }' })); s.position.set(0, .15, 1.75); p.add(s); return p;
    });
    this.days(document.documentElement.lang);
    // today's sun
    this.sunM = new T.ShaderMaterial({ uniforms: { uC: { value: lin('#ffd27a') }, uTime: U.uTime, uMirrorPass: U.uMirrorPass }, vertexShader: 'varying vec3 vN, vW; varying vec3 vP; void main(){ vP = position; vN = mat3(modelMatrix)*normal; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: CODE + 'varying vec3 vN, vW, vP; uniform vec3 uC; uniform float uTime, uMirrorPass; void main(){ if(uMirrorPass > .5 && vW.y > 0.) discard; vec3 v = normalize(cameraPosition - vW); float f = abs(dot(normalize(vN), v)); float b = sin(vP.x*2.1 + uTime*.4)*sin(vP.y*2.7 - uTime*.3)*sin(vP.z*2.4 + uTime*.5); gl_FragColor = vec4(enc(uC*(1.7 + 1.5*pow(f, 1.4) + .35*b)), 1.); }' });
    this.sunMesh = new T.Mesh(new T.SphereGeometry(2.7, 48, 32), this.sunM); this.sunMesh.frustumCulled = false; this.root.add(this.sunMesh);
    this.clouds([[-240, 46, -520, 260, 1], [230, 62, -600, 280, 2], [-20, 96, -760, 300, 3], [470, 110, -700, 300, 4], [-520, 120, -700, 280, 3]], { sun: '#ffd08a', amb: '#c2475a', haze: .25 });
    this.cloudA = [lin('#ffd08a'), lin('#ff8a4a'), lin('#4a56a8')]; this.cloudB = [lin('#d8605c'), lin('#7c2f58'), lin('#1d2360')];
    this.ready = true;
  }
  // name plates on the belt, in the language of the page
  days(l) { this.signs?.forEach((tx, i) => { const x = tx.image.getContext('2d'); x.fillStyle = '#1c1b2e'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#fff4dc'; x.font = '750 92px Anek, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText((DAYS[l] || DAYS.en)[i % 7], 128, 72); tx.needsUpdate = true; }); }
  path(a) {
    const w = clamp((a - .5) / .9), sx = mix(0, -.39, w), sy = mix(-.34, .02, w), f = mix(58, 44, w), y = 11 * Math.PI / 180, nx = Math.sin(y), nz = Math.cos(y), { x: ex, z: ez } = this.exit.c;
    return track([
      [-.06, 0, 8.3, 0, 0, 8.3, -50, 50, 0, 0], [.02, 0, 7.2, -4, .8, 8.4, -34, 50, sx * .5, sy * .5],
      [.16, mix(1, -1.8, w), mix(5.6, 4.4, w), mix(8, -4.5, w), mix(4.2, 2.6, w), mix(8.6, 8.2, w), -35, f, sx, sy], [.42, mix(1, -2.6, w), mix(5.2, 3.7, w), mix(5, -7.5, w), mix(4.2, 2.6, w), mix(7.4, 6.6, w), -35, f, sx, sy],
      [.66, mix(.4, -3.6, w), mix(6.2, 4.2, w), mix(3, -9, w), mix(3.6, 2.2, w), 3.8, -35, f, sx, sy], [.8, -8.4, 9.4, -38, -11.5, 8.4, -66, 46, 0, 0],
      [.88, ex + nx * 9, 9.2, ez + nz * 9 + 4, ex - nx * 30, 8.3, ez - nz * 30, 48, 0, 0], [.94, ex, 8.3, ez, ex - nx * 50, 8.3, ez - nz * 50, 50, 0, 0]
    ]);
  }
  begin() { for (let i = 0; i < 6; i++) { this.sky.Sky.value[i].copy(PAL.a.lin[i]); this.sky.E.value[i] = PAL.a[1][i]; } this.sky.Halo.value.set(.1, .42, .55, 0); this.stars.value = 0; }
  update(t, time) {
    if (!this.ready) return;
    const s = this.s = smooth(.1, .66, t), k = s * 2, A = k < 1 ? 'a' : 'b', B = k < 1 ? 'b' : 'c', f = k < 1 ? k : k - 1, S = this.st;
    // light, sky, floor
    const mu = this.mat.uniforms, g = this.ground.material.uniforms; mu.uMap.value = S[A].l; mu.uMap2.value = S[B].l; mu.uMix.value = f; g.uG.value = S[A].g; g.uG2.value = S[B].g; g.uMixG.value = f; g.uAmb.value.copy(S[A].amb).multiplyScalar(this.gain); g.uAmb2.value.copy(S[B].amb).multiplyScalar(this.gain);
    for (let i = 0; i < 6; i++) { this.sky.Sky.value[i].lerpColors(PAL[A].lin[i], PAL[B].lin[i], f); this.sky.E.value[i] = mix(PAL[A][1][i], PAL[B][1][i], f); }
    this.stars.value = smooth(.62, 1, s);
    // the sun
    const y = s < .5 ? mix(13.6, 4.6, smooth(0, .5, s)) : mix(4.6, -4.9, smooth(.5, 1, s)), x = .5, z = mix(-34, -33, clamp(s * 2)); this.sunMesh.position.set(x, y, z);
    const hot = this.sunM.uniforms.uC.value.lerpColors(lin('#ffd98a'), lin('#ff8f3a'), clamp(s * 1.6)); const up = smooth(-3.4, 1.5, y);
    this.sky.Halo.value.set(.1 * up, .42 * up, .55 * up, 0); this.sky.Sun.value.set(x, Math.max(y, .3), z - 6).normalize(); this.sky.SunC.value.lerpColors(lin('#ffc06a'), lin('#ff6a30'), clamp(s * 1.6));
    const a = this.arm.uniforms; a.uLamp.value.set(x, Math.max(y, .2), z); a.uLampC.value.copy(hot).multiplyScalar(2.6 * up + .1); this.key.value.set(x, Math.max(y, .2), z, 1); this.keyC.value.copy(hot).multiplyScalar(1.5 * up); a.uAmbT.value.lerpColors(lin(k < 1 ? '#c97a62' : '#7a3f5c'), lin(k < 1 ? '#7a3f5c' : '#2c3478'), f); this.tagGain.value = mix(.8, .16, s);
    if (this.cloud) { const c = this.cloud.material.uniforms, q = k < 1 ? 0 : 1; c.uLit.value.lerpColors(this.cloudA[q], this.cloudA[q + 1], f); c.uAm.value.lerpColors(this.cloudB[q], this.cloudB[q + 1], f); }
    // arm: two links, joint axis horizontal
    const sh = V3(10, 3.6, -37), wr = V3(x, y + 3.5, z), dx = wr.x - sh.x, dy = wr.y - sh.y, dz = wr.z - sh.z, h = Math.hypot(dx, dz), D = Math.min(Math.hypot(h, dy), 17.45), th = Math.atan2(-dz, dx), el = Math.atan2(dy, h), q = Math.acos(clamp((81 + D * D - 72.25) / (18 * D), -1, 1)), a1 = el + q;
    const u = V3(Math.cos(th), 0, -Math.sin(th)), n = V3(Math.sin(th), 0, Math.cos(th)), d1 = u.clone().multiplyScalar(Math.cos(a1)).add(V3(0, Math.sin(a1), 0)), el1 = sh.clone().addScaledVector(d1, 9), d2 = wr.clone().sub(el1).normalize();
    this.rob.turret.rotation.y = th; const set = (o, p, d) => { o.matrix.makeBasis(new T.Vector3().crossVectors(d, n), d, n).setPosition(p); }; set(this.rob.lower, sh, d1); set(this.rob.upper, el1, d2); this.rob.claw.position.copy(wr); this.rob.claw.rotation.y = time * .12;
    // tomorrow, and the day after
    const gap = 8.4, L = gap * 14; this.trays.forEach((p, i) => { p.position.x = ((i * gap + time * .55) % L + L) % L - L / 2; });
  }
}
