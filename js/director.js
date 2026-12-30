// Turns one number (how far you have scrolled) into cameras, portals and passes.
import * as T from './vendor/three.js';
import { Stage, U } from './stage.js';
import { clamp, mix, smooth, tex, cloudTex, small } from './core.js';
const v4 = new T.Vector4();

export class Director {
  constructor(canvas, worlds) {
    this.stage = new Stage(canvas); this.worlds = worlds; this.cam = new T.PerspectiveCamera(40, 1, .08, 9000); this.vcam = new T.PerspectiveCamera(40, 1, .08, 9000);
    this.vcam.matrixAutoUpdate = false; this.ptr = { x: 0, y: 0, sx: 0, sy: 0 }; this.wide = true; this.active = 0; this.t = 0; this._p = new T.Vector3(); this._r = new T.Raycaster(); this._d = 0;
  }
  async init(aspect) {
    const S = this.stage, W = this.worlds; small.value = S.r.capabilities.maxTextureSize < 8192 || Math.min(screen.width, screen.height) < 600 || (navigator.deviceMemory || 8) <= 4; this.wide = aspect > 1.18;
    await Promise.all([tex('assets/salt.webp', { grey: true, mips: false }).then(t => { U.uSalt.value = S.relief(t); }), tex('assets/clouds.webp', { data: true }).then(t => { cloudTex.value = t; }), W[0].load(this.wide)]);
    for (let i = 0; i < W.length; i++) W[i].exit && W[i].link(W[(i + 1) % W.length]);
  }
  async rest(now = false) {
    const W = this.worlds;
    try { const t = await tex('assets/surfaces.webp', { grey: true, mips: false }); U.uDet.value = this.stage.relief(t, 4); if (now) U.uDK.value = 1; else this.fresh = true; } catch (e) { console.error('surfaces', e); }
    for (let i = 1; i < W.length; i++) { try { await W[i].load(this.wide); } catch (e) { console.error('world', i, e); continue; } await this.warm(i); if (W[i].exit) W[i].link(W[(i + 1) % W.length]); W[i].paths = null; W[i - 1].exit && W[i - 1].link(W[i]); }
  }
  resize(w, h, dpr) { this.aspect = w / h; this.stage.resize(w, h, dpr); for (const x of this.worlds) x.paths = null; this.worlds[0].path(this.aspect); for (const x of this.worlds) if (x.next) x.relink(); }
  // a phone was turned, or a window changed shape: the town has a second floor plan for that
  async replan(make) {
    const wide = this.aspect > 1.18; if (wide === this.wide || this.busy) return; this.busy = true; this.wide = wide;
    try { const W = this.worlds, w = make(); await w.load(wide); W[0] = w; await this.warm(0); w.link(W[1]); W[W.length - 1].link(w); w.path(this.aspect); W[W.length - 1].relink(); } finally { this.busy = false; }
  }
  // which world, and where inside it
  locate(P) { const n = this.worlds.length; let i = Math.floor(P), t = P - i; i = ((i % n) + n) % n; if (t > this.worlds[i].cross) { t -= 1; i = (i + 1) % n; } return [i, t]; }
  pose(cam, w, t, sway = 1) {
    if (!w.paths) w.paths = w.path(this.aspect);
    const k = w.paths(t), a = this.aspect, z = 1 - smooth(w.cross - .16, w.cross, t);
    const px = this.ptr.sx * sway * z, py = this.ptr.sy * sway * z, reach = Math.hypot(k[0] - k[3], k[1] - k[4], k[2] - k[5]) * .035;
    cam.position.set(k[0] + px * reach, Math.max(.6, k[1] - py * reach * .4), k[2]); cam.up.set(0, 1, 0); cam.lookAt(k[3] + px * reach * .25, k[4], k[5]);
    cam.fov = k[6]; cam.aspect = a; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = k[7]; cam.projectionMatrix.elements[9] = k[8]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
  }
  // the part of the screen that a ring covers: [left, bottom, right, top], 0..1
  window(w, cam) {
    const e = w.exit, R = e.R * (w.wideRing || 1), a = [1, 1, 0, 0], sx = Math.cos(e.yaw), sz = -Math.sin(e.yaw);
    for (let i = 0; i < 20; i++) { const q = i / 20 * 6.2832, u = Math.cos(q) * R * 1.03, h = Math.sin(q) * R * 1.03; v4.set(e.c.x + sx * u, e.c.y + h, e.c.z + sz * u, 1).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix); if (v4.w < .3) return [0, 0, 1, 1]; const x = v4.x / v4.w * .5 + .5, y = v4.y / v4.w * .5 + .5; a[0] = Math.min(a[0], x); a[1] = Math.min(a[1], y); a[2] = Math.max(a[2], x); a[3] = Math.max(a[3], y); }
    return [clamp(a[0] - .016), clamp(a[1] - .016), clamp(a[2] + .016), clamp(a[3] + .016)];
  }
  frame(P, time, dt) {
    this.stage.clock(true); this.draw(P, time, dt); this.stage.clock(false);
  }
  draw(P, time, dt) {
    if (this.fresh && U.uDK.value < 1) U.uDK.value = Math.min(1, U.uDK.value + dt * 1.1);
    const s = this.stage, [i, t] = this.locate(P), w = this.worlds[i]; this.active = i; this.t = t;
    U.uTime.value = time; this.ptr.sx += (this.ptr.x - this.ptr.sx) * Math.min(1, dt * 3); this.ptr.sy += (this.ptr.y - this.ptr.sy) * Math.min(1, dt * 3);
    this.pose(this.cam, w, t); w.update(t, time, dt, this);
    let warp = 0;
    if (w.disc && w.next) {
      const u = w.disc.material.uniforms, e = w.exit, dist = this._p.copy(this.cam.position).sub(e.c).length(), size = e.R / (dist * Math.tan(this.cam.fov * Math.PI / 360)); // portal radius as a share of half the screen
      const win = this.window(w, this.cam), show = size > .05 && w.next.ready && win[2] > win[0] && win[3] > win[1];
      u.uLive.value = show ? smooth(.05, .1, size) * smooth(w.cross - 1, -.004, t) : 0;
      if (show) {
        const v = this.vcam; v.matrixWorld.multiplyMatrices(w.toNext, this.cam.matrixWorld); v.matrixWorldInverse.copy(v.matrixWorld).invert(); v.position.setFromMatrixPosition(v.matrixWorld); v.projectionMatrix.copy(this.cam.projectionMatrix); v.projectionMatrixInverse.copy(this.cam.projectionMatrixInverse); v.fov = this.cam.fov; v.aspect = this.cam.aspect; v.matrixWorldAutoUpdate = false;
        const live = w.next.disc?.material.uniforms.uLive; if (live) live.value = 0;
        w.next.update(Math.min(0, t - 1), time, dt, this); w.next.next?.begin?.(); // the ring behind the ring shows that world as it begins, not as you left it
        s.world(w.next, v, s.portal, size > .09, win);
      }
      warp = smooth(w.cross - .1, w.cross, t);
    }
    if (t < .04) warp = Math.max(warp, 1 - smooth(w.cross - 1, .04, t)) * (P < .05 ? 0 : 1);
    s.world(w, this.cam, s.main, true);
    const n = w.next, f = s.mFilm.uniforms; f.warp.value = warp; f.bloom.value = w.bloom; s.present();
  }
  // compile and upload before a world is needed, so that walking in never stutters
  async warm(i) {
    const w = this.worlds[i], r = this.stage.r, all = new Set(), rest = i ? () => new Promise(f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 500 }) : setTimeout(f, 40)) : async () => { };
    w.scene.traverse(o => { const u = o.material?.uniforms; if (u) for (const k in u) { const t = u[k].value; if (t?.isTexture && t.image && !t.isRenderTargetTexture) all.add(t); } }); for (const t of [...all, ...(w.maps || [])]) { await rest(); r.initTexture(t); } // one at a time, so that nothing stutters
    try { await r.compileAsync(w.scene, this.cam); } catch { } }
  iris(v) { this.stage.mFilm.uniforms.iris.value = v; }
  ray(x, y) { this._r.setFromCamera(new T.Vector2(x, y), this.cam); return this._r.ray; }
  // a ball in the world as a circle on the page
  spot([x, y, z], r) { const c = this.stage.r.domElement, w = c.clientWidth, h = c.clientHeight, a = new T.Vector3(x, y, z).project(this.cam), b = new T.Vector3(x, y + r, z).project(this.cam); return [(a.x * .5 + .5) * w, (.5 - a.y * .5) * h, Math.abs(b.y - a.y) * .5 * h]; }
  // pointer on the wet floor makes a ring
  splash(x, y, a = 1) {
    this._r.setFromCamera(new T.Vector2(x, y), this.cam); const o = this._r.ray.origin, d = this._r.ray.direction; if (d.y > -.01) return false; const k = -o.y / d.y; if (k > 160) return false;
    U.uDrops.value[this._d = (this._d + 1) % 10].set(o.x + d.x * k, o.z + d.z * k, U.uTime.value, a); return true;
  }
}
