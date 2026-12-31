// Renderer and passes: mirror (wet salt), portal (the next world), main, bloom, film.
import * as T from './vendor/three.js';

export const U = {
  uTime: { value: 0 },
  uRes: { value: new T.Vector2(1, 1) },
  uMir: { value: null },
  uMirrorPass: { value: 0 },
  uPortal: { value: null },
  uDrops: { value: Array.from({ length: 10 }, () => new T.Vector4(0, 0, -99, 0)) },
  uSalt: { value: null },
  uDet: { value: null },   // surface textures, one layer per material
  uDK: { value: 0 },       // 0..1, fades them in once they have arrived
  uDP: { value: 1048576 }  // size of a layer in pixels, squared
};

// Worlds are drawn in a compact colour code: 10 bits per channel, square root of a soft shoulder. It needs half the memory
// traffic of half floats, shows no banding, and edges are smoothed in the space the eye sees.
export const CODE = `vec3 enc(vec3 c){ c = max(c, vec3(0.)); return sqrt(c/(1. + max(c.r, max(c.g, c.b)))); }
vec3 dec(vec3 e){ e *= e; return e/max(1. - max(e.r, max(e.g, e.b)), .012); }
`;

const TRI = new T.BufferGeometry();
TRI.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

export function pass(frag, uniforms, extra = {}) {
  return new T.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, ...extra,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'varying vec2 vUv;\n' + frag
  });
}

const FIRST = `uniform sampler2D t; uniform vec2 px; ${CODE}
vec3 s(vec2 o){ vec3 c = min(dec(texture2D(t, vUv + o*px).rgb), vec3(20.)); return c*smoothstep(1.2, 2.8, max(c.r, max(c.g, c.b))); }
void main(){ gl_FragColor = vec4((s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.)))*.25, 1.); }`;
const DOWN = `uniform sampler2D t; uniform vec2 px;
void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb*.5 + (texture2D(t, vUv + vec2(-1., -1.)*px).rgb + texture2D(t, vUv + vec2(1., -1.)*px).rgb + texture2D(t, vUv + vec2(-1., 1.)*px).rgb + texture2D(t, vUv + vec2(1., 1.)*px).rgb)*.125, 1.); }`;
const UP = `uniform sampler2D t; uniform sampler2D b; uniform vec2 px; uniform float k;
void main(){ vec3 c = vec3(0.); vec2 h = px;
 c += texture2D(t, vUv+vec2(-2.,0.)*h).rgb + texture2D(t, vUv+vec2(2.,0.)*h).rgb + texture2D(t, vUv+vec2(0.,-2.)*h).rgb + texture2D(t, vUv+vec2(0.,2.)*h).rgb;
 c += 2.*(texture2D(t, vUv+vec2(-1.,1.)*h).rgb + texture2D(t, vUv+vec2(1.,1.)*h).rgb + texture2D(t, vUv+vec2(-1.,-1.)*h).rgb + texture2D(t, vUv+vec2(1.,-1.)*h).rgb);
 gl_FragColor = vec4(c/12.*k + texture2D(b, vUv).rgb, 1.); }`;
const FILM = `uniform sampler2D t; uniform sampler2D b; uniform float uTime; uniform float bloom; uniform float fade; uniform vec3 fadeCol; uniform float warp; uniform vec2 uRes, px, op; uniform float iris, mode, sharp; ${CODE}
// Khronos PBR Neutral keeps the paint colours honest and only rolls off the highlights
vec3 neutral(vec3 c){ float x = min(c.r, min(c.g, c.b)); float o = x < .08 ? x - 6.25*x*x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); const float s = .8 - .04; if(p < s) return c; const float d = 1. - s; float n = 1. - d*d/(p + d - s); c *= n/p; float g = 1. - 1./(.15*(p - n) + 1.); return mix(c, vec3(n), g); }
float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
vec3 g(vec2 uv){ return texture2D(t, uv).rgb; }
// Catmull-Rom in five reads, for when the picture has to grow a little
vec3 cr(vec2 uv){ vec2 sp = uv/px, c = floor(sp - .5) + .5, f = sp - c; vec2 w0 = f*(-.5 + f*(1. - .5*f)), w1 = 1. + f*f*(-2.5 + 1.5*f), w2 = f*(.5 + f*(2. - 1.5*f)), w3 = f*f*(-.5 + .5*f), w = w1 + w2; vec2 a = (c - 1.)*px, d = (c + 2.)*px, m = (c + w2/w)*px;
 return (g(vec2(m.x, a.y))*w.x*w0.y + g(vec2(a.x, m.y))*w0.x*w.y + g(m)*w.x*w.y + g(vec2(d.x, m.y))*w3.x*w.y + g(vec2(m.x, d.y))*w.x*w3.y)/(w.x*w0.y + w0.x*w.y + w.x*w.y + w3.x*w.y + w.x*w3.y); }
void main(){
  vec2 c = vUv - .5; float r2 = dot(c, c); vec3 e;
  if(mode < .5) e = g(vUv); else if(mode < 1.5) e = cr(vUv); else { vec2 o = op*.26; e = .25*(g(vUv + o) + g(vUv - o) + g(vUv + vec2(o.x, -o.y)) + g(vUv + vec2(-o.x, o.y))); }
  if(warp > .002){ vec2 k = c*(warp*(.008 + r2*.05)); e.r = g(vUv - k).r; e.g = g(vUv - k*.55).g; }
  // contrast adaptive sharpening (after AMD's RCAS): crisp, without halos
  vec3 n = g(vUv + vec2(0., op.y)), s = g(vUv - vec2(0., op.y)), l = g(vUv - vec2(op.x, 0.)), r = g(vUv + vec2(op.x, 0.));
  vec3 mn = min(min(n, s), min(l, r)), mx = max(max(n, s), max(l, r)); vec3 lb = max(-min(mn, e)/(4.*mx + 1e-4), (1. - max(mx, e))/(4.*mn - 4. - 1e-4));
  float lo = max(-.1875, min(max(lb.r, max(lb.g, lb.b)), 0.))*sharp; e = max(((n + s + l + r)*lo + e)/(4.*lo + 1.), vec3(0.));
  vec3 a = dec(min(e, vec3(.994)));
  a += texture2D(b, vUv).rgb*bloom;
  a *= 1. - r2*.3;
  a = neutral(a);
  a = mix(a, fadeCol, fade);
  if(iris > 0.){ float ir = length(c*vec2(uRes.x/uRes.y, 1.)), R = (1. - iris)*length(vec2(uRes.x/uRes.y, 1.))*.52; a = mix(a, fadeCol, smoothstep(R - .002, R + .002, ir)); }
  a = mix(a*12.92, 1.055*pow(max(a, vec3(1e-5)), vec3(1./2.4)) - .055, step(.0031308, a));
  // just enough noise to hide the 8 bit steps of the screen
  a += (h(gl_FragCoord.xy + fract(uTime*7.13)*311.) + h(gl_FragCoord.yx + fract(uTime*3.71)*173.) - 1.)*.0042;
  gl_FragColor = vec4(a, 1.);
}`;

// Grey height pictures become slope (red, green) and height (blue) on the graphics card, so they cost little to load and keep every detail
const RELIEF = `uniform sampler2D t; uniform vec4 box; uniform float px, k; float H(vec2 u){ return textureLod(t, box.xy + clamp(fract(u), vec2(px*.5), vec2(1. - px*.5))*box.zw, 0.).r; }
void main(){ vec2 g = vec2(H(vUv + vec2(px, 0.)) - H(vUv - vec2(px, 0.)), H(vUv + vec2(0., px)) - H(vUv - vec2(0., px)))*k; gl_FragColor = vec4(clamp(g*.5 + .5, 0., 1.), H(vUv), 1.); }`;
const GAIN = [5.67, 4.11, 1.65, 2.97, 2.32, 3.86, 2.6, 2.12, 12.1, 4.18, 51, 1.96, 3.04, 25.5, 2.63, 1.11];

export class Stage {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.autoClear = true; r.info.autoReset = false;
    const gl = this.gl = r.getContext(); this.float = !!(r.extensions.get('EXT_color_buffer_float') || r.extensions.get('EXT_color_buffer_half_float'));
    this.aniso = r.capabilities.getMaxAnisotropy(); this.tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.open = null; this.wait = []; this.times = [];
    this.quad = new T.Mesh(TRI, null); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.Camera();
    this.none = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.none.needsUpdate = true;
    this.samples = 4; this.scale = 1; this.mirrorScale = .6; this.key = '';
    this.mFirst = pass(FIRST, { t: { value: null }, px: { value: new T.Vector2() } });
    this.mDown = pass(DOWN, { t: { value: null }, px: { value: new T.Vector2() } });
    this.mUp = pass(UP, { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, k: { value: .8 } });
    this.mFilm = pass(FILM, { t: { value: null }, b: { value: null }, uTime: U.uTime, bloom: { value: .5 }, fade: { value: 0 }, fadeCol: { value: new T.Color('#17152c') }, warp: { value: 0 }, uRes: U.uRes, iris: { value: 0 }, px: { value: new T.Vector2(1, 1) }, op: { value: new T.Vector2(1, 1) }, mode: { value: 0 }, sharp: { value: .55 } });
  }
  // colour-coded target for a world
  coded(w, h, o = {}) {
    return new T.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: 'UNSIGNED_INT_2_10_10_10_REV', internalFormat: 'RGB10_A2', format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: true, stencilBuffer: false, resolveDepthBuffer: false, generateMipmaps: false, ...o });
  }
  light(w, h) { return new T.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: this.float ? T.HalfFloatType : T.UnsignedByteType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }); }
  // the canvas always has the full resolution of the screen; only the picture behind it may be larger or smaller
  resize(cssW, cssH, dpr) {
    const W = Math.round(cssW * dpr), H = Math.round(cssH * dpr), w = Math.round(cssW * dpr * this.scale), h = Math.round(cssH * dpr * this.scale), key = [W, H, w, h, this.samples, this.mirrorScale].join();
    if (key === this.key) return; this.key = key;
    this.w = w; this.h = h; this.r.setPixelRatio(1); if (W !== this.W || H !== this.H) { this.W = W; this.H = H; this.r.setSize(W, H, false); }
    for (const k of ['main', 'portal', 'mirror']) this[k]?.dispose();
    this.bl?.forEach(b => b.dispose()); this.bu?.forEach(b => b.dispose());
    this.main = this.coded(w, h, { samples: this.samples });
    this.portal = this.coded(w, h, { samples: this.scale > 1.2 ? Math.min(2, this.samples) : this.samples });
    this.mirror = this.coded(w * this.mirrorScale, h * this.mirrorScale, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    for (const t of [this.main, this.portal]) t.storeMultisampledDepthBuffer = false;
    this.bl = []; this.bu = []; let a = w >> 1, b = h >> 1;
    for (let i = 0; i < 5; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.bl.push(this.light(a, b)); if (i < 4) this.bu.push(this.light(a, b)); }
    U.uMir.value = this.mirror.texture; U.uPortal.value = this.portal.texture;
    const f = this.mFilm.uniforms; f.px.value.set(1 / w, 1 / h); f.op.value.set(1 / W, 1 / H); f.mode.value = w === W && h === H ? 0 : w < W ? 1 : 2; f.sharp.value = !this.samples ? .15 : w < W ? .8 : w > W ? .5 : .55;
    this.times.length = 0;
  }
  blit(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }
  // draw only this part of the picture: [left, bottom, right, top], 0..1
  only(t, x0, y0, x1, y1) { const W = t.width, H = t.height, a = Math.max(0, Math.floor(x0 * W)), b = Math.max(0, Math.floor(y0 * H)); t.scissorTest = true; t.scissor.set(a, b, Math.max(1, Math.min(W, Math.ceil(x1 * W)) - a), Math.max(1, Math.min(H, Math.ceil(y1 * H)) - b)); }
  // height of the horizon on the screen, 0..1
  horizon(cam) { const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, d = new T.Vector4(-e[8] / l, 0, -e[10] / l, 0).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix); return d.w > 1e-4 ? .5 + .5 * d.y / d.w : 1; }
  // One world seen by one camera, including its own reflection in the wet floor
  world(w, cam, target, mirror = true, rect = [0, 0, 1, 1]) {
    const r = this.r, [x0, y0, x1, y1] = rect;
    U.uRes.value.set(this.w, this.h);
    w.aim(cam);
    if (mirror) {
      const top = Math.min(1, this.horizon(cam) + .1);
      if (top > y0) {
        this.only(this.mirror, x0 - .1, y0 - .1, x1 + .1, Math.min(top, y1 + .1));
        U.uMirrorPass.value = 1; w.root.scale.y = -1; w.ground.visible = false; w.root.updateMatrixWorld(true);
        r.setRenderTarget(this.mirror); r.render(w.scene, cam);
        w.root.scale.y = 1; w.ground.visible = true; U.uMirrorPass.value = 0; w.root.updateMatrixWorld(true);
      }
    }
    this.only(target, x0, y0, x1, y1);
    U.uPortal.value = target === this.portal ? this.none : this.portal.texture; // a picture cannot be drawn and read at the same time: without this the rings inside a ring stay empty
    r.setRenderTarget(target); r.render(w.scene, cam);
  }
  present() {
    const { mFirst: a, mDown: d, mUp: u } = this; a.uniforms.t.value = this.main.texture; a.uniforms.px.value.set(1 / this.w, 1 / this.h); this.blit(a, this.bl[0]); let src = this.bl[0].texture;
    for (let i = 1; i < this.bl.length; i++) { const s = this.bl[i - 1]; d.uniforms.t.value = src; d.uniforms.px.value.set(1 / s.width, 1 / s.height); this.blit(d, this.bl[i]); src = this.bl[i].texture; }
    for (let i = this.bu.length - 1; i >= 0; i--) { u.uniforms.t.value = src; u.uniforms.b.value = this.bl[i].texture; u.uniforms.px.value.set(.5 / this.bu[i].width, .5 / this.bu[i].height); this.blit(u, this.bu[i]); src = this.bu[i].texture; }
    const f = this.mFilm.uniforms; f.t.value = this.main.texture; f.b.value = src;
    this.blit(this.mFilm, null);
  }
  // how long the graphics card really works on a frame, where the browser tells
  clock(on) {
    const g = this.gl, e = this.tq; if (!e) return;
    if (on) { if (!this.open && this.wait.length < 5) { this.open = g.createQuery(); g.beginQuery(e.TIME_ELAPSED_EXT, this.open); } return; }
    if (this.open) { g.endQuery(e.TIME_ELAPSED_EXT); this.wait.push(this.open); this.open = null; }
    while (this.wait.length && g.getQueryParameter(this.wait[0], g.QUERY_RESULT_AVAILABLE)) { const q = this.wait.shift(); if (!g.getParameter(e.GPU_DISJOINT_EXT)) this.times.push(g.getQueryParameter(q, g.QUERY_RESULT) / 1e6); g.deleteQuery(q); }
  }
  relief(tex, n = 1) {
    const S = tex.image.width / n, o = { type: T.UnsignedByteType, format: T.RGBAFormat, colorSpace: T.NoColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false, anisotropy: Math.min(n > 1 ? 4 : 8, this.aniso) };
    const rt = n > 1 ? new T.WebGLArrayRenderTarget(S, S, n * n, o) : new T.WebGLRenderTarget(S, S, o), m = this.mRelief ??= pass(RELIEF, { t: { value: null }, box: { value: new T.Vector4() }, px: { value: 0 }, k: { value: 1 } }), u = m.uniforms; u.t.value = tex; u.px.value = 1 / S;
    if (n > 1) Object.assign(rt.texture, { wrapS: o.wrapS, wrapT: o.wrapT, minFilter: o.minFilter, magFilter: o.magFilter, anisotropy: o.anisotropy });
    for (let i = 0; i < n * n; i++) { if (i === n * n - 1) rt.texture.generateMipmaps = true; u.box.value.set(i % n / n, 1 - (Math.floor(i / n) + 1) / n, 1 / n, 1 / n); u.k.value = n > 1 ? GAIN[i] : 3.66; this.quad.material = m; this.r.setRenderTarget(rt, i); this.r.render(this.qs, this.qc); }
    this.r.setRenderTarget(null); tex.image.close?.(); tex.dispose(); if (n > 1) U.uDP.value = S * S; return rt.texture;
  }
  // wait until the card has finished everything it was given
  sync() { const p = new Uint8Array(4); this.r.setRenderTarget(null); this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, p); }
}
