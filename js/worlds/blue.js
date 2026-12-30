import { World, track, T, U, V3, clamp, mix, smooth } from '../core.js';

// 04:00. A desk, a lamp the size of a tree, and a ticket that turns into the way out.
export class Blue extends World {
  constructor() {
    super({
      name: 'blue', bloom: .42, gain: .92, stars: .55,
      sky: { stops: [[0, '#a5c1ff'], [.045, '#6d94f3'], [.16, '#355cd6'], [.4, '#1f3cab'], [.75, '#14297a'], [1, '#0f1f60']], sun: [0, .06, -1], sunColor: '#ffb48a', halo: [.02, .1, .2, 0] },
      key: { at: [2.3, 5.6, -21.9], color: '#ffc27a', power: 1.6, range: [.5, 1.6], open: 2.5 },
      floor: { color: '#e2e6f6', amb: '#2c46a0', level: .36, wet: 1 }
    });
    this.ring([0, 8.3, -66], 0, 9.25);
  }
  async load() {
    await this.baked('s6'); this.clouds([[-260, 40, -560, 260, 2], [280, 66, -620, 280, 4], [-60, 110, -780, 280, 3]], { sun: '#90a8ff', amb: '#3454c4', haze: .3 }); this.ready = true;
  }
  path(a) {
    const w = clamp((a - .5) / .9), sx = mix(0, -.34, w), sy = mix(-.4, -.02, w), f = mix(54, 42, w);
    return track([
      [-.06, 0, 8.3, 0, 0, 8.3, -50, 50, 0, 0], [.02, 0, 7.4, -3, .4, 4.6, -30, 48, sx * .4, sy * .4], [.16, mix(.6, -1.2, w), 4.4, mix(-1, -6.5, w), mix(1.2, .9, w), 3.1, -24, f, sx, sy], [.42, mix(.4, -1.6, w), 3.9, mix(-2, -8, w), mix(1.2, .9, w), 2.9, -24, f, sx, sy], [.68, mix(.2, -2, w), 3.9, mix(-2.6, -8.8, w), mix(1, .7, w), 3, -24, f, sx, sy],
      [.79, -3.4, 5, -22, -1, 6.6, -60, 46, 0, 0], [.88, -.6, 7.8, -50, 0, 8.3, -90, 48, 0, 0], [.94, 0, 8.3, this.exit.c.z, 0, 8.3, -116, 50, 0, 0]
    ]);
  }
}
