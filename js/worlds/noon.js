import { World, track, T, U, V3, clamp, mix, smooth, leds, rain, lin, bakedMaterial } from '../core.js';

// 09:00. The help desk stands inside a loading circle. Today's first visitor is a cloud.
export class Noon extends World {
  constructor() {
    super({
      name: 'noon', bloom: .3, gain: .72,
      sky: { stops: [[0, '#e2f4ff'], [.05, '#b3e1ff'], [.18, '#66bafa'], [.42, '#2f8fe9'], [.78, '#1667ca'], [1, '#0f55b3']], sun: [-.62, .62, .5], sunColor: '#fff2d0', halo: [.05, .25, .5, 0] },
      key: { dir: [-.62, .62, .5], color: '#fff0d2', power: 1.72, range: [.7, 1.3], open: 1.5 },
      floor: { color: '#f3f6fb', amb: '#e8eef6', level: .37, wet: .95 }
    });
    this.ring([17, 8.3, -66], -14 * Math.PI / 180, 9.25);
  }
  async load() {
    await this.baked('s2');
    this.bars = [];
    for (let i = 0; i < 12; i++) this.bars.push(this.own(this.parts['bar' + i].children[0], ['uTint']));
    // rack lights
    const L = []; for (let i = 0; i < 5; i++) { const x = .4 + (i - 2) * 1.02, z = -(27 + 5.6 - Math.abs(i - 2) * .16 - .507); for (let k = 0; k < 11; k++) for (let j = 0; j < 4; j++) if ((i * 7 + k * 5 + j * 3) % 4) L.push([x - .3 + j * .075, .245 + k * .183, z, .034, (i + k + j) % 7 === 0 ? 1 : (k * j + i) % 13 === 0 ? 2 : 0, .5 + (i * k + j) % 5 * .35]); }
    this.root.add(leds(L, { gain: 2.6 }));
    this.clouds([[-190, 74, -420, 230, 1], [260, 96, -520, 250, 3], [40, 60, -640, 260, 2], [-420, 120, -560, 300, 4], [520, 170, -620, 320, 0], [-90, 210, -560, 240, 3], [1.2, 27.5, -34, 27, 0]], { sun: '#ffffff', amb: '#9cc3ea', haze: .1 });
    // the visitor
    this.guest = this.clouds2 = null; const g = (await import('../core.js')).cloudMesh(this, [[-2.55, 2.55, -24.2, 4.3, 0]], { sun: '#ffffff', amb: '#86a9d6', haze: 0, drift: .4 }); g.renderOrder = 6; this.root.add(g); this.guest = g;
    this.root.add(rain(-2.5, 1.9, -24.1, 1.15)); this.ground.material.uniforms.uRain.value.set(-2.5, -24.1, 1.5, 1);
    this.ready = true;
  }
  path(a) {
    const w = clamp((a - .5) / .9), D = mix(6.5, 0, w), { x: ex, z: ez } = this.exit.c, y = -14 * Math.PI / 180, nx = Math.sin(y), nz = Math.cos(y); // ring normal points back at us
    const sx = mix(0, -.34, w), sy = mix(-.3, -.04, w), f = mix(52, 38, w);
    return track([
      [-.06, 0, 8.3, 0, 0, 8.3, -50, 50, 0, 0], [.02, 0, 8.6, -4, 0, 4.2, -27, 48, sx * .4, sy * .5],
      [.16, mix(-.4, -2.4, w), mix(5.6, 4.6, w), -7 + D * .5, mix(-.6, .3, w), 1.3, -27.5, f + 2, sx, sy], [.4, mix(-.4, -1.7, w), mix(4.2, 2.7, w), -11.5 + D, mix(-.7, .1, w), 1.45, -27.5, f, sx, sy],
      [.64, mix(.6, .6, w), mix(3.9, 2.5, w), -12.5 + D, mix(-.6, .6, w), 1.5, -28, f, sx, sy], [.78, 9.6, 4.4, -27, 13, 5.6, -50, 44, 0, 0],
      [.88, ex + nx * 9, 7.8, ez + nz * 9, ex - nx * 30, 8.3, ez - nz * 30, 48, 0, 0], [.94, ex, 8.3, ez, ex - nx * 50, 8.3, ez - nz * 50, 50, 0, 0]
    ]);
  }
  update(t, time) {
    if (!this.bars) return; const n = 12, h = time * 9;
    for (let i = 0; i < n; i++) { const k = ((h - i) % n + n) % n / n, g = Math.pow(1 - k, 1.5); this.bars[i].uTint.value.set(mix(.2, 1, g), mix(.29, 1, g), mix(.55, 1.02, g)); }
  }
}
