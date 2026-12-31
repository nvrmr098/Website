// Picks the sharpest picture that this graphics card can draw in time, and keeps looking:
// a card that was only busy for a moment gets its quality back.
const COST = { 4: 1, 2: .8, 0: .62 }, mid = a => [...a].sort((x, y) => x - y)[a.length >> 1], clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class Quality {
  constructor() { this.lo = .8; this.hi = 1; this.top = 9; this.need = 3; this.cool = this.ok = this.bad = this.last = 0; this.raised = -1e6; this.beat = 16.7; this.gaps = []; this.real = false; }

  // k: milliseconds for a picture with full edge smoothing at the size of the screen. Smooth edges come first, extra pixels last.
  plan(k) {
    for (const n of [4, 2]) {
      const q = 10 / (k * COST[n]), s = q > 1 ? Math.cbrt(q * .95) : Math.sqrt(q);
      if (s >= this.lo) return [n, s < 1.1 ? Math.min(s, 1, this.hi) : Math.min(s, this.hi, this.top)];
      if (k * COST[n] * this.lo * this.lo <= 13.5) return [n, this.lo];
    }
    return [0, clamp(Math.sqrt(10 / (k * COST[0])), this.lo * .7, Math.min(1, this.hi))];
  }
  tidy([n, s]) { return [n, clamp(Math.round(s * 20) / 20, this.lo * (n ? 1 : .7), this.hi)]; }

  // the first guess, from a few frames behind the loading ring; ms includes waiting, times come from the card itself
  start(s, ms) { const t = s.times.filter(x => x > .3), g = t.length > 2 ? Math.min(...t) : ms * .5, [n, to] = this.plan(g / (s.scale * s.scale * COST[s.samples])); return this.tidy([n, Math.min(1, to)]); }

  // once per frame: null, or the new [smoothing, scale]
  step(now, s, calm, busy) {
    const gap = now - (this.last || now); this.last = now; if (busy) this.cool = now + 1500;
    if (now < this.cool) { this.gaps.length = s.times.length = 0; return null; }
    if (gap > 0 && gap < 300) this.gaps.push(gap); const has = s.times.length >= 20; if (!has && this.gaps.length < 48) return null;
    const g = mid(this.gaps) || 16.7, m = has ? mid(s.times) : 0; if (this.gaps.length > 20) this.beat = Math.min(this.beat, Math.max(6, g)); this.gaps.length = s.times.length = 0;
    let n = s.samples, to = s.scale, up = false;
    if (m > .3) { // the time the card really needs, not dropped frames: another busy tab must not blur the picture
      this.real = true; const k = m / (to * to * COST[n]);
      if (m > 13.5) { this.ok = 0; if (++this.bad > 1 || m > 26) { if (to > 1) this.top = 1; [n, to] = this.plan(k); } }
      else { this.bad = 0; const p = m < 9.2 && calm ? this.tidy(this.plan(k)) : null; if (p && to < 1) p[1] = Math.min(1, p[1]); if (p && (p[0] > n || (p[0] === n && p[1] > to + .045))) { if (++this.ok >= this.need) { [n, to] = p; up = true; } } else this.ok = 0; }
    } else if (!this.real) { // some browsers do not tell
      if (g > 21 && g > this.beat * 1.35) { this.ok = 0; if (++this.bad > 1) { const f = g > 40 ? .75 : .87; if (to > this.lo * 1.02) to = Math.max(this.lo, to * f); else if (n) n = n > 2 ? 2 : 0; else to *= f; } }
      else { this.bad = 0; if (calm && g < this.beat * 1.12 && (n < 4 || to < Math.min(1, this.hi) - .04)) { if (++this.ok >= this.need * 2) { if (n < 4) n = n ? 4 : 2; else to = Math.min(1, to * 1.25); up = true; } } else this.ok = 0; }
    }
    [n, to] = this.tidy([n, to]); if (n === s.samples && Math.abs(to - s.scale) < .045) return null;
    if (up) this.raised = now; else if (now - this.raised < 12000) this.need = Math.min(81, this.need * 3); // it was too much after all: wait longer before the next try
    this.ok = this.bad = 0; this.cool = now + 1200; return [n, to];
  }
}
