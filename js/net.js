// A real, very small neural network: 2 inputs, two hidden layers, 1 output. It trains in this tab.
// It is asked one question: is the point (x, y) part of the moon?
export const H = 20, W0 = 2.2, SPAN = 1.35;
export class Net {
  constructor(seed = 11) { this.reset(seed); this.shape('circle'); }
  reset(seed = 1 + Math.floor(Math.random() * 1e6)) {
    let s = seed; const r = this.r = () => (s = s * 16807 % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.28318 * r());
    this.p = [new Float32Array(H * 3), new Float32Array(H * (H + 1)), new Float32Array(H + 1)];
    for (let i = 0; i < H * 3; i++) this.p[0][i] = g(); for (let i = 0; i < H * (H + 1); i++) this.p[1][i] = g() * Math.sqrt(2 / H) * .9; for (let i = 0; i <= H; i++) this.p[2][i] = g() * .6;
    this.m = this.p.map(a => new Float32Array(a.length)); this.v = this.p.map(a => new Float32Array(a.length)); this.g = this.p.map(a => new Float32Array(a.length));
    this.t = 0; this.err = .5; this.a1 = new Float32Array(H); this.a2 = new Float32Array(H); this.z1 = new Float32Array(H); this.d1 = new Float32Array(H);
  }
  get size() { return this.p.reduce((n, a) => n + a.length, 0); }
  // What the moon should look like
  shape(name) {
    this.name = name; const soft = d => 1 / (1 + Math.exp(d * 26));
    if (name === 'circle') this.f = (x, y) => soft(Math.hypot(x, y) - 1);
    if (name === 'star') this.f = (x, y) => { const a = Math.atan2(x, y), r = Math.hypot(x, y), k = Math.abs(((a / (2 * Math.PI) * 5) % 1 + 1.5) % 1 - .5) * 2; return soft((r - (.5 + .62 * Math.pow(1 - k, 1.35))) * .8); };
    if (name === 'n') this.f = (x, y) => { const v = Math.max(Math.abs(y) - .86, Math.min(Math.abs(Math.abs(x) - .6) - .22, Math.max(Math.abs(x) - .7, Math.abs(x * 1.28 + y) - .34))); return soft(v); };
  }
  learn(grid, n) { this.name = 'yours'; this.f = (x, y) => { const u = Math.floor((x / SPAN * .5 + .5) * n), v = Math.floor((y / SPAN * .5 + .5) * n); return grid[Math.min(n - 1, Math.max(0, v)) * n + Math.min(n - 1, Math.max(0, u))]; }; }
  see(x, y) {
    const [A, B, C] = this.p, { a1, a2, z1 } = this;
    for (let i = 0; i < H; i++) { z1[i] = W0 * (A[i * 3] * x + A[i * 3 + 1] * y + A[i * 3 + 2]); a1[i] = Math.sin(z1[i]); }
    let o = C[H]; for (let i = 0; i < H; i++) { const k = i * (H + 1); let s = B[k + H]; for (let j = 0; j < H; j++) s += B[k + j] * a1[j]; a2[i] = Math.tanh(s); o += C[i] * a2[i]; }
    return 1 / (1 + Math.exp(-o));
  }
  step(batch = 48, lr = .012) {
    const [A, B, C] = this.p, [gA, gB, gC] = this.g, { a1, a2, z1, d1 } = this; gA.fill(0); gB.fill(0); gC.fill(0); let E = 0;
    for (let b = 0; b < batch; b++) {
      const x = (this.r() * 2 - 1) * SPAN, y = (this.r() * 2 - 1) * SPAN, t = this.f(x, y), p = this.see(x, y), e = (p - t) / batch; E += Math.abs(p - t) / batch; d1.fill(0);
      for (let i = 0; i < H; i++) { const k = i * (H + 1); gC[i] += e * a2[i]; const d = e * C[i] * (1 - a2[i] * a2[i]); for (let j = 0; j < H; j++) { gB[k + j] += d * a1[j]; d1[j] += d * B[k + j]; } gB[k + H] += d; } gC[H] += e;
      for (let j = 0; j < H; j++) { const d = d1[j] * Math.cos(z1[j]) * W0; gA[j * 3] += d * x; gA[j * 3 + 1] += d * y; gA[j * 3 + 2] += d; }
    }
    this.t++; const c1 = 1 - .9 ** this.t, c2 = 1 - .999 ** this.t;
    for (let k = 0; k < 3; k++) { const P = this.p[k], G = this.g[k], M = this.m[k], V = this.v[k]; for (let i = 0; i < P.length; i++) { M[i] = .9 * M[i] + .1 * G[i]; V[i] = .999 * V[i] + .001 * G[i] * G[i]; P[i] -= lr * M[i] / c1 / (Math.sqrt(V[i] / c2) + 1e-8); } }
    this.err += (E - this.err) * .04; return E;
  }
}
