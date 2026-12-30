import { World, track, T, U, V3, mix, smooth, leds, CODE } from '../core.js';

// 05:30. A town in the shape of a name.
export class Dawn extends World {
  constructor() {
    super({
      name: 'dawn', bloom: .36, gain: .8,
      sky: { stops: [[0, '#ffe4ab'], [.05, '#ffc28c'], [.15, '#f49e88'], [.27, '#d3a3ad'], [.42, '#86a7d4'], [1, '#1f55ad']], sun: [-.86, .25, .42], sunColor: '#ffb46a', halo: [.06, .5, .6, 0] },
      floor: { color: '#f2e6ea', wet: 1, level: .36 }
    });
  }
  async load(wide) {
    this.wide = wide; this.ring(wide ? [0, 8.3, -8.1] : [0, 13.4, -67.5], 0, wide ? 9.25 : 15.05, 0);
    await this.baked(wide ? 's1_land' : 's1_port');
    this.clouds(wide
      ? [[-310, 34, -640, 250, 1], [330, 44, -700, 270, 3], [-40, 26, -900, 300, 2], [-560, 70, -760, 260, 4], [600, 92, -820, 280, 1], [150, 150, -900, 260, 2]]
      : [[-150, 40, -640, 190, 1], [170, 62, -700, 200, 3], [-60, 120, -800, 220, 4], [90, 24, -860, 200, 2]], { sun: '#ffd9b0', amb: '#d58f9c', haze: .35 });
    this.root.add(this.flock(wide));
    // the racks on the terraces of the E are running
    const L = []; for (let f = 0; f < 2; f++) for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) for (let j = 0; j < 3; j++) if ((r * 5 + k * 3 + j) % 3) L.push([2.5 + .75 + r * 1.02 - .22 + j * .17, (f ? 7.6 : 2.7) + .3 + k * .22, -(1.6 - .47), .075, (r + k + j) % 6 ? 0 : 1, .4 + (r + k) % 4 * .4]);
    const lamps = leds(L, { gain: 2.4 }), wn = 35.9, x0 = 9.45; // E starts 9.45 m into the word
    if (wide) { const a = 13 * Math.PI / 180, g = new T.Group(); g.rotation.y = a; lamps.position.set(x0 - 36.35 - 12.2, 0, 0); g.add(lamps); this.root.add(g); } else { lamps.scale.setScalar(1.28); lamps.position.set((x0 - 18.175) * 1.28, 0, -34); this.root.add(lamps); }
    this.ready = true;
  }
  // a flock of mouse pointers, heading for the other window
  flock(wide) {
    const P = [[0, 0], [0, -16], [3.7, -12.6], [6.1, -18.2], [8.7, -17.1], [6.3, -11.6], [11.4, -11.6]], I = [0, 1, 2, 0, 2, 5, 0, 5, 6, 2, 3, 4, 2, 4, 5], a = -2.0, pos = [], sh = [];
    for (const [k, z, c] of [[1.34, -.06, 0], [1, 0, 1]]) for (const i of I) { const x = (P[i][0] - 4.4) * k, y = (P[i][1] + 9.4) * k; pos.push((x * Math.cos(a) - y * Math.sin(a)) / 17, (x * Math.sin(a) + y * Math.cos(a)) / 17, z); sh.push(c); }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aS', new T.BufferAttribute(new Float32Array(sh), 1));
    const F = [[0, 0], [-1, .55], [-1.1, -.7], [-2.1, 1.05], [-2.25, -1.45], [-3.2, 1.7], [-3.5, -2.0], [-4.4, 2.2], [-5.6, .3]], o = new Float32Array(F.length * 3); F.forEach(([x, y], i) => o.set([x, y, i * 1.37], i * 3)); g.setAttribute('aO', new T.InstancedBufferAttribute(o, 3)); g.instanceCount = F.length;
    const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uTime: U.uTime, uMirrorPass: U.uMirrorPass, uBox: { value: wide ? new T.Vector4(0, 31, -46, 105) : new T.Vector4(0, 36, -120, 62) }, uK: { value: wide ? 3.1 : 3.4 } },
      vertexShader: 'attribute float aS; attribute vec3 aO; uniform float uTime, uK; uniform vec4 uBox; varying float vS, vY; void main(){ vS = aS; float t = mod(uTime*2.6 + uBox.w*.62, uBox.w*2.); vec3 c = vec3(uBox.x - uBox.w + t + aO.x*uK*1.5 + sin(uTime*.7 + aO.z)*.5, uBox.y + t*.05 + aO.y*uK*1.15 + sin(uTime*1.1 + aO.z*2.)*.45, uBox.z); float r = sin(uTime*1.6 + aO.z)*.09 + .06; vec2 p = mat2(cos(r), sin(r), -sin(r), cos(r))*position.xy; vec4 w = modelMatrix*vec4(c + vec3(p*uK, position.z), 1.); vY = w.y; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: CODE + 'varying float vS, vY; uniform float uMirrorPass; void main(){ if(uMirrorPass > .5 && vY > 0.) discard; gl_FragColor = vec4(enc(mix(vec3(.05, .025, .07), vec3(1., .86, .78), vS)), 1.); }' }));
    m.frustumCulled = false; return m;
  }
  path(a) {
    if (this.wide) {
      const d = Math.max(84, 178 / a);                        // pull back until the whole name fits
      this.entry = [0, d + 46];
      return track([
        [-.06, 0, 8.3, d + 46, 0, 8.3, 0, 50, 0, 0], [0, 0, 3.4, d, 0, 11.2, 0, 34, 0, -.13], [.16, 0, 3.2, d - 14, 0, 10.6, 0, 34, 0, -.13],
        [.5, 0, 5.4, 44, 0, 8.6, -8, 38, 0, -.2], [.78, 0, 7.6, 17, 0, 8.3, -8, 44, 0, -.05], [.94, 0, 8.3, -8.1, 0, 8.3, -60, 50, 0, 0]
      ]);
    }
    const f = a < .62 ? 56 : 50, hh = Math.tan(f * Math.PI / 360) * a, d = 21.5 / hh * .95, H = 13.4 * (d + 34) / 34 + 2;
    this.entry = [0, d + 60];
    return track([
      [-.06, 0, 8.3, d + 60, 0, 8.3, 0, 50, 0, 0], [0, 0, H, d - 4, 0, 1.5, -26, f, 0, 0], [.16, 0, H - 2, d - 12, 0, 2, -27, f, 0, 0],
      [.52, 0, 30, 8, 0, 9, -60, f + 2, 0, 0], [.76, 0, 20, -34, 0, 13, -68, f + 4, 0, 0], [.94, 0, 13.4, -67.5, 0, 13.4, -120, 50, 0, 0]
    ]);
  }
  update(t, time) {
    const p = this.parts;
    if (p.boat) { p.boat.position.y = p.boat.userData.home.y + Math.sin(time * 1.1) * .09; p.boat.rotation.z = Math.sin(time * .9) * .07; }
    if (p.flag) { p.flag.rotation.y = Math.sin(time * 2.2) * .22; p.flag.scale.x = 1 - .08 * (1 + Math.sin(time * 3.1)) / 2; }
    if (p.ball) { p.ball.rotation.z = Math.sin(time * .4) * .3; }
  }
}
