import { World, track, T, V3, mix, smooth, leds, lin, airMaterial } from '../core.js';

// 05:30. A town in the shape of a name.
export class Dawn extends World {
  constructor() {
    super({
      name: 'dawn', bloom: .36, gain: .84,
      sky: { stops: [[0, '#ffe4ab'], [.05, '#ffc28c'], [.15, '#f49e88'], [.27, '#d3a3ad'], [.42, '#86a7d4'], [1, '#1f55ad']], sun: [-.86, .25, .42], sunColor: '#ffb46a', halo: [.06, .5, .6, 0] },
      key: { dir: [-.66, .27, .66], color: '#ffbe88', power: 1.78, range: [.45, .95], open: 2.4 },
      floor: { color: '#f2e6ea', wet: 1, level: .30 }
    });
  }
  async load(wide) {
    this.wide = wide; this.ring(wide ? [0, 8.3, -8.1] : [0, 13.4, -67.5], 0, wide ? 9.25 : 15.05, 0);
    await this.baked(wide ? 's1_land' : 's1_port');
    this.clouds(wide
      ? [[-310, 34, -640, 250, 1], [330, 44, -700, 270, 3], [-40, 26, -900, 300, 2], [-560, 70, -760, 260, 4], [600, 92, -820, 280, 1], [150, 150, -900, 260, 2]]
      : [[-150, 40, -640, 190, 1], [170, 62, -700, 200, 3], [-60, 120, -800, 220, 4], [90, 24, -860, 200, 2]], { sun: '#ffd9b0', amb: '#d58f9c', haze: .35 });
    this.fly(wide);
    // the racks on the terraces of the E are running
    const L = []; for (let f = 0; f < 2; f++) for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) for (let j = 0; j < 3; j++) if ((r * 5 + k * 3 + j) % 3) L.push([2.5 + .75 + r * 1.02 - .22 + j * .17, (f ? 7.6 : 2.7) + .3 + k * .22, -(1.6 - .47), .075, (r + k + j) % 6 ? 0 : 1, .4 + (r + k) % 4 * .4]);
    const lamps = leds(L, { gain: 2.4 }), wn = 35.9, x0 = 9.45; // E starts 9.45 m into the word
    if (wide) { const a = 13 * Math.PI / 180, g = new T.Group(); g.rotation.y = a; lamps.position.set(x0 - 36.35 - 12.2, 0, 0); g.add(lamps); this.root.add(g); } else { lamps.scale.setScalar(1.28); lamps.position.set((x0 - 18.175) * 1.28, 0, -34); this.root.add(lamps); }
    this.ready = true;
  }
  // Hot-air balloons at sunrise. Sixteen panels each, sewn together, so the cloth bulges between the seams.
  fly(wide) {
    const C = { coral: '#ff5a3c', cream: '#fbeee6', blue: '#1f3fd6', yellow: '#ffb81c', teal: '#0f8f8c', rose: '#f7a6b4', wicker: '#9a6236', dark: '#2a1c2c' }, col = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, lin(v)])), G = 16, S = 6, H = 32;
    const paint = [(g, v) => v > .9 ? 'blue' : v > .52 && v < .6 ? 'yellow' : g % 2 ? 'coral' : 'cream', (g, v) => ['blue', 'cream', 'rose', 'yellow'][(Math.floor(v * 9) + (g % 2 ? g : 0)) % 4], (g, v) => v > .86 ? 'cream' : (g + Math.floor(v * 6.5)) % 2 ? 'teal' : 'yellow'];
    const at = v => v < .5 ? mix(.17, .97, Math.pow(Math.sin(v * Math.PI), 1.25) * .93 + v * .14) : .97 * Math.sqrt(Math.max(0, 1 - Math.pow((v - .5) / .5, 2.3))) + .0; // radius from mouth to crown
    const make = f => {
      const P = [], N = [], U = [], K = [], Q = [], I = []; const push = (x, y, z, u, v, c, k, e = 0) => { P.push(x, y, z); U.push(u, v); Q.push(Math.sqrt(c.r) * 255, Math.sqrt(c.g) * 255, Math.sqrt(c.b) * 255, e); K.push(k); N.push(0, 0, 0); };
      for (let g = 0; g < G; g++) for (let r = 0; r < H; r++) { const b = P.length / 3, v0 = r / H, c = col[f(g, (r + .5) / H)]; for (let j = 0; j < 2; j++) for (let i = 0; i <= S; i++) { const v = v0 + j / H, q = i / S, a = (g + q) / G * 6.28319, w = Math.sin(q * Math.PI), rad = Math.max(.012, at(v)) * (.945 + .062 * Math.sqrt(w)), sh = .72 + .28 * Math.min(1, w * 3); push(Math.cos(a) * rad, mix(-1.12, 1.02, v), Math.sin(a) * rad, a, v, { r: c.r * sh, g: c.g * sh, b: c.b * sh }, 2); } for (let i = 0; i < S; i++) I.push(b + i, b + i + S + 1, b + i + 1, b + i + 1, b + i + S + 1, b + i + S + 2); }
      const box = (x0, y0, z0, x1, y1, z1, c, k, t = 0, e = 0) => { for (const [a, b, d, n] of [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]]) { const o = P.length / 3, lo = [x0, y0, z0], hi = [x1, y1, z1]; for (const [s, q] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = [0, 0, 0]; p[a] = n > 0 ? hi[a] : lo[a]; p[b] = (n > 0 ? s : 1 - s) ? hi[b] : lo[b]; p[d] = q ? hi[d] : lo[d]; const y = (p[1] - y0) / (y1 - y0); push(p[0] * (1 + t * y), p[1], p[2] * (1 + t * y), s, 1, c, k, e); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
      box(-.105, -1.62, -.105, .105, -1.44, .105, col.wicker, 3, .1); box(-.125, -1.45, -.125, .125, -1.425, .125, col.dark, 3); for (const x of [-1, 1]) for (const z of [-1, 1]) { const o = P.length / 3, w = .006; for (const [y, k] of [[-1.44, .11], [-1.1, .125]]) for (const [dx, dz] of [[-w, 0], [w, 0], [0, w], [0, -w]]) push(x * k + dx, y, z * k + dz, 0, 1, col.dark, 1); for (const [a, b] of [[0, 1], [2, 3]]) I.push(o + a, o + b, o + b + 4, o + a, o + b + 4, o + a + 4); }
      box(-.028, -1.3, -.028, .028, -1.2, .028, { r: 1, g: .42, b: .1 }, 12, 0, 150);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(U), 2)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('col', new T.BufferAttribute(new Uint8Array(Q), 4, true)); g.setAttribute('cls', new T.BufferAttribute(new Uint8Array(K), 1)); g.setIndex(I); g.computeVertexNormals(); return g;
    };
    // [x, y, z, size, phase]
    const L = wide ? [[-37, 31, -34, 5.6, 0], [32, 42, -86, 5.4, 2.1], [8, 59, -190, 5.2, 4.4]] : [[0, 0, 0, 5.4, 0], [0, 0, 0, 5.6, 2.1], [0, 0, 0, 5.4, 4.4]];
    this.air = L.map(([x, y, z, s, ph], i) => { const m = new T.Mesh(make(paint[i]), airMaterial(this, { gain: this.gain })); m.material.uniforms.uDS.value = s; m.material.uniforms.uSalted.value = 0; m.scale.setScalar(s); m.position.set(x, y, z); m.userData = { x, y, ph }; m.frustumCulled = false; this.root.add(m); return m; });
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
    this.entry = [0, d + 60]; const up = -2 * (this.lift || 0);
    // on a tall screen the balloons get a place in the picture (left to right, bottom to top, metres away), whatever the shape of the screen
    const s = Math.sin(Math.atan2(H - 1.5, d + 22)), c = Math.cos(Math.atan2(H - 1.5, d + 22)), q = Math.tan(f * Math.PI / 360);
    this.air?.forEach((m, i) => { const [u, v, D] = [[-.69, .66, 172], [.78, .7, 205], [-.28, .81, 285]][i], y = (v + up) * q; Object.assign(m.userData, { x: u * q * a * D, y: H + (y * c - s) * D }); m.position.z = d - 4 - (c + y * s) * D; });
    return track([
      [-.06, 0, 8.3, d + 60, 0, 8.3, 0, 50, 0, 0], [0, 0, H, d - 4, 0, 1.5, -26, f, 0, up], [.16, 0, H - 2, d - 12, 0, 2, -27, f, 0, up],
      [.52, 0, 30, 8, 0, 9, -60, f + 2, 0, 0], [.76, 0, 20, -34, 0, 13, -68, f + 4, 0, 0], [.94, 0, 13.4, -67.5, 0, 13.4, -120, 50, 0, 0]
    ]);
  }
  update(t, time) {
    const p = this.parts;
    this.air?.forEach((m, i) => { const { x, y, ph } = m.userData, f = time * .1 + ph; m.position.x = x + Math.sin(f * .7) * 2.6; m.position.y = y + Math.sin(f * 1.7) * .7; m.rotation.set(Math.sin(f * 1.3) * .03, f * .45, Math.sin(f * 1.1 + 1) * .035); const b = (time * .13 + ph * .37) % 1; m.material.uniforms.uGlow.value = smooth(0, .05, b) * (1 - smooth(.2, .3, b)) * (.85 + .15 * Math.sin(time * 31 + i)); }); // now and then someone lights the burner
    if (p.boat) { p.boat.position.y = p.boat.userData.home.y + Math.sin(time * 1.1) * .09; p.boat.rotation.z = Math.sin(time * .9) * .07; }
    if (p.flag) { p.flag.rotation.y = Math.sin(time * 2.2) * .22; p.flag.scale.x = 1 - .08 * (1 + Math.sin(time * 3.1)) / 2; }
    if (p.ball) { p.ball.rotation.z = Math.sin(time * .4) * .3; }
  }
}
