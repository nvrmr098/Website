// World kit: sky, salt floor, baked meshes, ring portal, clouds, camera tracks, asset loading.
import * as T from './vendor/three.js';
import { U, CODE } from './stage.js';

export { T, U, CODE };
export const V3 = (x, y, z) => new T.Vector3(x, y, z);
export const lin = h => new T.Color(h);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rnd = (s => () => (s = Math.imul(s ^ s >>> 15, s | 1), s ^= s + Math.imul(s ^ s >>> 7, s | 61), ((s ^ s >>> 14) >>> 0) / 4294967296))(20261230);

// ---- sky ---------------------------------------------------------------
const skyG = p => `uniform vec3 ${p}Sky[6]; uniform float ${p}E[6]; uniform vec3 ${p}Sun; uniform vec3 ${p}SunC; uniform vec4 ${p}Halo;
vec3 ${p}sky(vec3 d){ float y = d.y; vec3 c = ${p}Sky[0];
 ${[1, 2, 3, 4, 5].map(i => `c = mix(c, ${p}Sky[${i}], smoothstep(${p}E[${i - 1}], ${p}E[${i}], y));`).join(' ')}
 float s = max(dot(d, ${p}Sun), 0.); float a = acos(min(s, 1.));
 c += ${p}SunC*(${p}Halo.x*pow(s, 3.) + ${p}Halo.y*exp(-a*7.) + ${p}Halo.z*exp(-a*26.));
 return c; }`;
export const SKY = skyG('u'), NSKY = skyG('n');

export function makeSky({ stops, sun = [0, 1, 0], sunColor = '#ffffff', halo = [0, 0, 0, 0] }) {
  while (stops.length < 6) stops.push(stops[stops.length - 1]);
  return { Sky: { value: stops.map(s => lin(s[1])) }, E: { value: stops.map(s => s[0]) }, Sun: { value: V3(...sun).normalize() }, SunC: { value: lin(sunColor) }, Halo: { value: new T.Vector4(...halo) } };
}
export const skyU = (s, p = 'u') => Object.fromEntries(Object.entries(s).map(([k, v]) => [p + k, v]));

const domeGeo = new T.SphereGeometry(1, 48, 32);
export function dome(sky, stars = { value: 0 }) {
  const m = new T.Mesh(domeGeo, new T.ShaderMaterial({
    side: T.DoubleSide, depthWrite: false,
    uniforms: { ...skyU(sky), uTime: U.uTime, uStars: stars },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*vec4(mat3(modelViewMatrix)*position, 1.); gl_Position = vec4(p.xy, p.w*.99999, p.w); }',
    fragmentShader: `${CODE} varying vec3 vD; uniform float uTime, uStars; ${SKY}
float hh(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }
void main(){ vec3 d = normalize(vD); vec3 c = usky(vec3(d.x, abs(d.y), d.z));
 if(uStars > .001){ vec3 q = d*150.; vec3 i = floor(q), f = fract(q) - .5; float r = hh(i); if(r > .972){ vec3 o = vec3(hh(i + 3.1), hh(i + 7.7), hh(i + 1.9)) - .5; float l = length(f - o*.6); float tw = .65 + .35*sin(uTime*(1. + 3.*r) + r*400.); c += uStars*tw*smoothstep(.11, .0, l)*mix(vec3(.75, .85, 1.2), vec3(1.2, 1., .8), hh(i + 5.))*(.4 + 3.*pow(fract(r*91.), 4.))*smoothstep(.0, .25, abs(d.y)); } }
 gl_FragColor = vec4(enc(c), 1.); }`
  }));
  m.frustumCulled = false; m.renderOrder = 20; return m; // last of the solid things, so that only visible sky costs time
}

// ---- surfaces: relief, sheen and colour on top of the baked light ---------------------------
// One row per material: texture repeats per metre, relief, colour contrast, roughness | mirror strength, large blotches, dirt in the hollows, texture layer
const MAT = [
  [.40, .95, .11, .93, .030, .075, .26, 0],   // 0 plaster
  [1.05, .22, .05, .34, .045, .09, .06, 1],  // 1 painted metal
  [2.20, .24, .04, .42, .045, .05, .06, 2],  // 2 plastic
  [2.40, .85, .40, 1.0, .020, .12, .45, 3],  // 3 cloth
  [.85, .40, .62, .52, .040, .22, .25, 4],   // 4 wood
  [.42, .55, .16, .74, .035, .16, .34, 5],   // 5 stone
  [.95, 1.25, .75, .55, .040, .30, .75, 6],  // 6 leaves
  [1.10, .34, .10, .95, .020, .07, .12, 7],  // 7 paper
  [.80, 1.0, .34, .95, .020, .22, .50, 8],   // 8 moon rock
  [.34, .85, .30, .40, .045, .16, .40, 9],   // 9 peel
  [.25, .03, .00, .05, .070, .00, .00, 10],  // 10 glass and water
  [1.30, .38, .22, .30, .720, .10, .12, 11], // 11 brass and steel
  [1.0, .00, .00, 1.0, .000, .00, .00, 10],  // 12 lamps and screens
  [.36, .02, .00, .20, .045, .06, .05, 15]   // 13 terrazzo
];
const f2 = x => { const s = String(Math.round(x * 1e4) / 1e4); return s.includes('.') ? s : s + '.'; };
export const SURF = `uniform highp sampler2DArray uDet; uniform float uDS, uDK, uSide, uSalted, uDP; uniform vec4 uKey; uniform vec3 uKeyC, uKeyR;
const vec4 SA[14] = vec4[14](${MAT.map(m => `vec4(${m.slice(0, 4).map(f2)})`)});
const vec4 SB[14] = vec4[14](${MAT.map(m => `vec4(${m.slice(4).map(f2)})`)});
// texture from three sides, only the sides that count; returns slope in xyz and height in w
vec4 tri(vec3 p, vec3 n, float lod, float layer){
 vec3 w = max(abs(n) - .3, 0.); w *= w; w /= w.x + w.y + w.z + 1e-5; vec4 r = vec4(0.);
 if(w.z > .02){ vec3 t = textureLod(uDet, vec3(p.xy, layer), lod).xyz; r += vec4((t.xy*2. - 1.)*vec2(1.), 0., t.z)*w.z; }
 if(w.x > .02){ vec3 t = textureLod(uDet, vec3(p.zy, layer), lod).xyz; r += vec4(0., t.y*2. - 1., t.x*2. - 1., t.z)*w.x; }
 if(w.y > .02){ vec3 t = textureLod(uDet, vec3(p.xz, layer), lod).xyz; r += vec4(t.x*2. - 1., 0., t.y*2. - 1., t.z)*w.y; }
 return r; }
// terrazzo all the way through, as if the shape had been cut out of one block
vec3 chips(vec3 p, vec3 alb){ p = p*7.2 + .31; vec3 i = floor(p), f = fract(p), id = vec3(0.); float a = 9., b = 9.;
 for(int z = -1; z < 2; z++) for(int y = -1; y < 2; y++) for(int x = -1; x < 2; x++){ vec3 g = vec3(x, y, z), c = i + g, h = fract(sin(vec3(dot(c, vec3(127.1, 311.7, 74.7)), dot(c, vec3(269.5, 183.3, 246.1)), dot(c, vec3(113.5, 271.9, 124.6))))*43758.5453); vec3 d = g + h - f; float l = dot(d, d); if(l < a){ b = a; a = l; id = h; } else if(l < b) b = l; }
 float e = sqrt(b) - sqrt(a), w = fwidth(p.x) + fwidth(p.y) + fwidth(p.z), t = .10 + .42*fract(id.x*7.7), on = smoothstep(t - w*.6 - .01, t + w*.6 + .01, e)*step(.30, id.z);
 float q = fract(id.y*13.7); vec3 c = q < .27 ? vec3(1., .27, .15) : q < .46 ? vec3(.07, .16, .66) : q < .64 ? vec3(1., .50, .06) : q < .8 ? vec3(.03, .36, .34) : q < .9 ? vec3(.95, .48, .55) : vec3(.10, .09, .16);
 return mix(mix(alb, alb*c, on*.9), alb*vec3(.80, .74, .76), smoothstep(.5, 1.6, w)); }
// p, n: place and direction on the object itself; R turns them into the world. light: baked. Returns finished light.
vec3 surface(int k, vec3 p, vec3 n, mat3 R, vec3 W, vec3 V, vec3 alb, vec3 light, vec3 lamp){
 vec4 a = SA[k], b = SB[k]; vec3 q = p*a.x*uDS, dx = dFdx(q), dy = dFdy(q); float l0 = dot(dx, dx), l1 = dot(dy, dy), lod = .5*log2(max(min(l0, l1)*1.7, max(l0, l1)*.16)*uDP); vec4 t = k == 10 ? vec4(0., 0., 0., .5) : tri(q, n, lod, b.w);
 t.xyz *= uDK; float h = mix(.5, t.w, uDK), m = mix(.5, textureLod(uDet, vec3(q.xy*.11 + q.z*vec2(.083, .061) + .37, 13.), max(lod - 3., 1.)).z, uDK);
 vec3 N0 = normalize(R*n), g = t.xyz*a.y; g -= n*dot(n, g); vec3 N = normalize(R*normalize(n - g));
 if(k == 10 && n.y > .8){ vec2 u = W.xz*2.6; N = normalize(N + .05*vec3(sin(u.x + uTime*1.3) + sin(u.y*1.7 - uTime), 0., cos(u.y + uTime*1.1) + sin(u.x*1.9 + uTime*.8))); }
 // paint: blotches and grain
 alb *= max(0., 1. + (h - .5)*a.z*2. + (m - .5)*b.y*2.);
 if(k == 4) alb = mix(alb, alb*vec3(.62, .5, .44), (1. - h)*.75*uDK);
 // salt creeps up everything that stands in the wet
 if(k == 0 || k == 5){ float z = W.y + (h - .5)*.55 + (m - .5)*1.1; alb = mix(alb, vec3(.88, .85, .85)*max(max(alb.r, max(alb.g, alb.b)), .55), smoothstep(.62, .06, z)*.6*uDK*uSalted); alb *= 1. - .22*smoothstep(.16, .04, W.y)*uSalted; }
 if(k == 13) alb = chips(p, alb);
 // how much of the baked light comes straight from the lamp or the sun, and how the relief catches it
 float e = dot(light, vec3(.3, .5, .2)), sun = smoothstep(uKeyR.x, uKeyR.y, e); vec3 L = uKey.w > .5 ? normalize(uKey.xyz - W) : uKey.xyz; if(uSide > .5 && !gl_FrontFacing){ N = -N; N0 = -N0; }
 vec3 D = normalize(mix(normalize(vec3(L.x*.45, 1., L.z*.45)), L, .35 + .65*sun)); float fl = mix(.62, .24, sun), d0 = max(dot(N0, D), 0.), d1 = max(dot(N, D), 0.);
 light *= clamp((fl + d1)/(fl + d0), .35, 1.9)*(1. - b.z*(1. - h)*uDK);
 // sheen: the sky in the paint, and the lamp as a highlight
 float nv = clamp(dot(N, V), .0, 1.), ro = a.w, F0 = b.x, fr = F0 + (1. - F0)*pow(1. - nv, 5.)*(1. - ro)*(1. - ro*.4); vec3 r = reflect(-V, N), env = usky(normalize(vec3(r.x, abs(r.y) + .01, r.z))); if(r.y < 0.) env *= mix(1., .55, smoothstep(0., -.35, r.y));
 float open = clamp(e*uKeyR.z, .12, 1.); vec3 c = alb*(light + lamp)*(k == 11 ? .30 : 1. - F0);
 vec3 H = normalize(L + V); float al = max(ro*ro, .012), nh = max(dot(N, H), 0.), den = nh*nh*(al*al - 1.) + 1., spec = min(al*al/(den*den)*.25, 40.)*(F0 + (1. - F0)*pow(1. - max(dot(V, H), 0.), 5.))*max(dot(N, L), 0.);
 vec3 tint = k == 11 ? alb : vec3(1.); c += tint*(env*fr*open*mix(1., .35, ro) + uKeyC*spec*mix(sun, 1., uKey.w*.0)*mix(1., .5, ro));
 return c; }
`;
export const surfU = w => ({ uDet: U.uDet, uDP: U.uDP, uDK: U.uDK, uDS: { value: 1 }, uSide: { value: 0 }, uSalted: { value: 1 }, uKey: w.key, uKeyC: w.keyC, uKeyR: w.keyR, uTime: U.uTime });

// ---- salt floor ----------------------------------------------------------
export function floorMaterial(world, o) {
  return new T.ShaderMaterial({
    uniforms: {
      ...skyU(world.sky), uTime: U.uTime, uRes: U.uRes, uMir: U.uMir, uSalt: U.uSalt, uDrops: U.uDrops, uDet: U.uDet, uDK: U.uDK, uKey: world.key, uKeyC: world.keyC, uKeyR: world.keyR,
      uG: { value: null }, uG2: { value: null }, uMixG: { value: 0 }, uHas: { value: 0 }, uPatch: { value: new T.Vector4(0, 0, 1, 1) }, uAmb: { value: lin(o.amb || '#888888') }, uAmb2: { value: lin(o.amb2 || '#888888') }, uM: { value: 3 },
      uCol: { value: lin(o.color || '#efe7ea') }, uWet: { value: o.wet ?? 1 }, uLevel: { value: o.level ?? .34 }, uRain: { value: new T.Vector4(0, 0, 0, 0) }, uHole: { value: V3(0, 0, 0) }, uFog: { value: o.fog ?? 420 }, uRough: { value: o.rough ?? 1 }
    },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${CODE} varying vec3 vW; uniform float uTime, uM, uMixG, uHas, uWet, uLevel, uFog, uRough, uDK; uniform vec2 uRes; uniform sampler2D uMir, uSalt, uG, uG2; uniform highp sampler2DArray uDet; uniform vec4 uPatch, uRain, uKey; uniform vec3 uAmb, uAmb2, uCol, uKeyC, uKeyR; uniform vec4 uDrops[10]; uniform vec3 uHole;
${SKY}
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
vec2 drop(vec2 p, vec2 c, float t, float a){ vec2 d = p - c; float r = length(d) + 1e-4; float w = r - t*2.1; float e = exp(-w*w*2.6)*exp(-t*.95)*smoothstep(0., .12, t); return d/r*sin(w*8.)*e*a; }
void main(){
  vec3 V = cameraPosition - vW; float dist = length(V); V /= dist; vec2 p = vW.xz;
  if(length(p - uHole.xy) < uHole.z) discard;
  float near = 1. - smoothstep(18., 150., dist), close = (1. - smoothstep(9., 44., dist))*uDK;
  vec2 qx = dFdx(p)*.62, qy = dFdy(p)*.62; vec3 a = texture2D(uSalt, p/15.).rgb, b = textureLod(uSalt, p.yx/61. + .31, clamp(1.5 + log2(dist*.03), 2., 7.)).rgb, cr = vec3(.5); if(close > .002) cr = mix(cr, textureGrad(uDet, vec3(p*.62, 12.), qx, qy).xyz, close);
  vec2 s0 = (a.rg*2. - 1.)*near, s1 = (cr.rg*2. - 1.);
  float height = mix(.18, a.b, near) + (b.b - .17)*.45 + (cr.b - .5)*.07;
  float dry = smoothstep(uLevel - .07, uLevel + .07, height);
  vec2 n = s0*1.25 + s1*mix(.04, .5, dry);
  vec2 rip = vec2(0.);
  for(int i = 0; i < 10; i++){ float t = uTime - uDrops[i].z; if(t < 5. && t > 0.) rip += drop(p, uDrops[i].xy, t, uDrops[i].w); }
  if(uRain.w > .01){ float rr = length(p - uRain.xy); if(rr < uRain.z*1.6){ float amt = uRain.w*smoothstep(uRain.z*1.6, uRain.z*.6, rr);
    for(int k = 0; k < 2; k++){ vec2 q = p*(1.6 + float(k)*.7) + float(k)*3.7; vec2 id = floor(q); float r = h1(id + float(k)*17.); float t = fract(uTime*(.8 + r*.5) + r*7.); vec2 c = fract(q) - .5 - (vec2(h1(id + 4.3), h1(id + 9.1)) - .5)*.5; float l = length(c); float w = l - t*.5; rip += c/(l + 1e-3)*sin(w*42.)*exp(-w*w*260.)*(1. - t)*.55*amt; } } }
  vec2 swell = vec2(sin(p.x*.9 + uTime*.7) + sin(p.y*1.7 - uTime*.9), cos(p.y*.8 + uTime*.6) + sin(p.x*1.4 + uTime*.8))*.0016;
  // baked light
  vec2 g = vec2((p.x - uPatch.x)/(2.*uPatch.z) + .5, (-p.y - uPatch.y)/(2.*uPatch.w) + .5);
  float ed = min(min(g.x, 1. - g.x), min(g.y, 1. - g.y)); float in_ = smoothstep(.0, .09, ed)*uHas;
  vec3 irr = mix(uAmb, texture2D(uG, g).rgb*uM, in_);
  if(uMixG > .001) irr = mix(irr, mix(uAmb2, texture2D(uG2, g).rgb*uM, in_), uMixG);
  vec3 alb = uCol*(.90 + .32*(height - .2)*near)*(1. + (cr.b - .5)*.42*dry); alb *= mix(.80, 1.02, dry);
  // relief: the crust catches the sun, the film of water stays flat
  vec3 L = uKey.w > .5 ? normalize(uKey.xyz - vW) : uKey.xyz, N = normalize(vec3(-n.x, 1., -n.y)); float e = dot(irr, vec3(.3, .5, .2)), sun = smoothstep(uKeyR.x, uKeyR.y, e), up = max(L.y, .04);
  vec3 D = normalize(mix(vec3(L.x*.5, 1., L.z*.5), L, .25 + .65*sun)); float fl = mix(.5, .2, sun); vec3 dif = alb*irr*mix(1., clamp((fl + max(dot(N, D), 0.))/(fl + D.y), .4, 2.1), .25 + .75*dry);
  // reflection
  vec2 suv = gl_FragCoord.xy/uRes;
  vec2 off = (n*mix(.0035, .05, dry) + swell + rip*.05)*vec2(1., 1.6)/(1. + dist*.012);
  float lod = mix(.0, 3.6, dry)*uRough + smoothstep(20., 160., dist)*.6;
  vec2 q = clamp(suv + off, vec2(.002), vec2(.998));
  vec3 ref = dec(textureLod(uMir, q, lod).rgb); if(dry > .02 || dist > 12.) ref = mix(ref, ref*.5 + dec(textureLod(uMir, clamp(q + vec2(0., .010), 0., .998), lod + 1.).rgb)*.3 + dec(textureLod(uMir, clamp(q - vec2(0., .016), .002, 1.), lod + 1.6).rgb)*.2, max(dry, smoothstep(12., 60., dist)));
  float ct = clamp(V.y, 0., 1.);
  float F = .035 + .965*pow(1. - ct, 4.2);
  F *= mix(1., .36, dry)*uWet;
  vec3 c = mix(dif*mix(.93, 1.05, dry), ref, clamp(F, 0., .97));
  c += irr*max(0., dot(rip, vec2(.6, .8)))*.12;
  // salt crystals that flash when their facet meets the light
  if(close*dry > .02){ vec3 H = normalize(L + V); float id = h1(floor(p*46.)); vec3 fN = normalize(vec3((h1(floor(p*46.) + 7.1) - .5)*1.5, 1., (h1(floor(p*46.) + 3.7) - .5)*1.5)); float gl = smoothstep(.985, .9995, dot(fN, H))*step(.55, id)*smoothstep(.5, .12, length(fract(p*46.) - .5)); c += uKeyC*gl*close*dry*(.25 + sun)*2.2; }
  vec3 hz = usky(normalize(vec3(-V.x, .004, -V.z)));
  c = mix(c, hz, smoothstep(uFog, uFog*4.2, dist)*.92);
  gl_FragColor = vec4(enc(c), 1.);
}`
  });
}
const floorGeo = new T.CircleGeometry(4000, 64).rotateX(-Math.PI / 2);

// ---- baked meshes ----------------------------------------------------------
const VERT = 'attribute vec4 col; attribute float cls; varying vec2 vUv; varying vec3 vW, vN, vO; varying vec4 vC; varying float vK; varying mat3 vR; void main(){ vUv = uv; vN = normal; vO = position; vC = vec4(col.rgb*col.rgb, col.a*col.a*12.); vK = cls; vR = mat3(modelMatrix); vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const FRAG = `${CODE} varying vec2 vUv; varying vec3 vW, vN, vO; varying vec4 vC; varying float vK; varying mat3 vR; uniform float uTime, uMirrorPass, uFog; ${SKY} ${SURF}
vec3 haze(vec3 c){ vec3 d = vW - cameraPosition; float l = length(d); return mix(c, usky(normalize(vec3(d.x, abs(d.y) + .002, d.z))), 1. - exp(-l*l/(uFog*uFog))); }`;
export function bakedMaterial(world, extra = {}) {
  return new T.ShaderMaterial({
    uniforms: { ...skyU(world.sky), ...surfU(world), uMirrorPass: U.uMirrorPass, uMap: { value: null }, uMap2: { value: null }, uMix: { value: 0 }, uM: { value: 3 }, uFog: { value: 900 }, uGain: { value: 1 }, uTint: { value: V3(1, 1, 1) }, uRelief: { value: 0 }, ...extra },
    vertexShader: VERT,
    fragmentShader: `${FRAG} uniform sampler2D uMap, uMap2; uniform float uMix, uM, uGain, uRelief; uniform vec3 uTint;
void main(){ if(uMirrorPass > .5 && vW.y > 0.) discard; vec3 e = texture2D(uMap, vUv, -.6).rgb*uM; if(uMix > .001) e = mix(e, texture2D(uMap2, vUv, -.6).rgb*uM, uMix); float hi = max(e.r, max(e.g, e.b)); if(hi > 1.7) e *= (1.7 + (hi - 1.7)*.38)/hi; int k = int(vK + .5); vec3 c, n = normalize(vN);
 if(vC.a > .001) c = vC.rgb*vC.a; else if(uMirrorPass > .5 || k == 12) c = vC.rgb*uTint*e; else { e *= 1. + uRelief*(dot(n, vec3(-.58, .5, .64)) - .5); c = surface(k, vO, n, vR, vW, normalize(cameraPosition - vW), vC.rgb*uTint, e, vec3(0.)); }
 gl_FragColor = vec4(enc(haze(c*uGain)), 1.); }`
  });
}

// Moving things: soft light is baked, the lamp (sun) is computed
export function litMaterial(world, extra = {}) {
  return new T.ShaderMaterial({
    uniforms: { ...skyU(world.sky), ...surfU(world), uMirrorPass: U.uMirrorPass, uMap: { value: null }, uM: { value: 1 }, uAmbT: { value: lin('#888888') }, uLamp: { value: V3(0, 10, 0) }, uLampC: { value: lin('#ffffff') }, uFog: { value: 900 }, ...extra },
    vertexShader: VERT,
    fragmentShader: `${FRAG} uniform sampler2D uMap; uniform float uM; uniform vec3 uAmbT, uLamp, uLampC;
void main(){ if(uMirrorPass > .5 && vW.y > 0.) discard; vec3 n = normalize(vN), N = normalize(vR*n); float ao = clamp(dot(texture2D(uMap, vUv, -.6).rgb*uM, vec3(.3333)), 0., 1.);
 vec3 lp = uLamp; if(uMirrorPass > .5) lp.y = -lp.y; vec3 L = lp - vW; float d2 = dot(L, L); L /= sqrt(d2); float nl = dot(N, L);
 vec3 amb = ao*uAmbT*(.75 + .25*N.y*(uMirrorPass > .5 ? -1. : 1.)), lamp = uLampC*(max(nl, 0.) + .12*max(0., nl + .5))*(120./(d2 + 40.))*mix(.35, 1., ao), c;
 if(uMirrorPass > .5) c = vC.rgb*(amb + lamp); else c = surface(int(vK + .5), vO, n, vR, vW, normalize(cameraPosition - vW), vC.rgb, amb + lamp, vec3(0.));
 gl_FragColor = vec4(enc(haze(c)), 1.); }`
  });
}

// Things in the open sky: nothing shades them but themselves, so their light is worked out on the spot. glow: a flame inside
export function airMaterial(world, { top = '#8d86b4', low = '#b98a86', gain = 1 } = {}) {
  return new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { ...skyU(world.sky), ...surfU(world), uMirrorPass: U.uMirrorPass, uTopE: { value: lin(top) }, uLowE: { value: lin(low) }, uGlow: { value: 0 }, uGain: { value: gain }, uFog: { value: 900 } },
    vertexShader: VERT,
    fragmentShader: `${FRAG} uniform vec3 uTopE, uLowE; uniform float uGlow, uGain;
void main(){ if(uMirrorPass > .5 && vW.y > 0.) discard; vec3 n = normalize(vN), N = normalize(vR*n); if(!gl_FrontFacing && uMirrorPass < .5){ n = -n; N = -N; } if(uMirrorPass > .5) N.y = -N.y;
 float s = dot(N, uKey.xyz); vec3 e = mix(uLowE, uTopE, N.y*.5 + .5)*(1. - .25*max(-s, 0.)) + uKeyC*smoothstep(-.04, 1.04, s)*.95, c;
 if(vC.a > .001) c = vC.rgb*vC.a*(.25 + uGlow); else { if(uMirrorPass > .5) c = vC.rgb*e; else c = surface(int(vK + .5), vO, n, vR, vW, normalize(cameraPosition - vW), vC.rgb, e, vec3(0.)); c += vC.rgb*vec3(1.5, .62, .2)*uGlow*smoothstep(.62, .02, vUv.y); }
 gl_FragColor = vec4(enc(haze(c*uGain)), 1.); }`
  });
}

// Blinking lights. list of [x, y, z, size, hue 0..1, speed]
export function leds(list, { colors = ['#7dffcf', '#ffb03a', '#ff5a4a'], gain = 3 } = {}) {
  const g = new T.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 3), C = colors.map(lin);
  list.forEach((l, i) => { a.set([l[0], l[1], l[2], l[3]], i * 4); b.set([l[4], l[5], i * .618 % 1], i * 3); });
  g.setAttribute('aP', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('aK', new T.InstancedBufferAttribute(b, 3)); g.instanceCount = list.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uTime: U.uTime, uMirrorPass: U.uMirrorPass, uC: { value: C }, uGain: { value: gain } },
    vertexShader: `attribute vec4 aP; attribute vec3 aK; uniform float uTime; varying vec3 vK; varying float vY; varying vec2 vP; void main(){ vP = position.xy; vK = aK; vec4 w = modelMatrix*vec4(aP.xyz + position*vec3(aP.w, aP.w, 1.), 1.); vY = w.y; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${CODE} varying vec3 vK; varying float vY; varying vec2 vP; uniform float uTime, uMirrorPass, uGain; uniform vec3 uC[${colors.length}]; void main(){ if(uMirrorPass > .5 && vY > 0.) discard; float t = floor(uTime*vK.y*3. + vK.z*40.); float on = step(.42, fract(sin(t*12.9898 + vK.z*78.233)*43758.5453)); vec3 c = uC[int(vK.x)]; gl_FragColor = vec4(enc(c*mix(.06, uGain, on)), 1.); }` }));
  m.frustumCulled = false; return m;
}

// Rain under one very small cloud
export function rain(x, y, z, r, n = 90, color = '#dff1ff') {
  const g = new T.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const q = Math.sqrt(rnd()) * r, t = rnd() * 6.283; a.set([x + Math.cos(t) * q, z + Math.sin(t) * q * .6, rnd(), .7 + rnd() * .6], i * 4); }
  g.setAttribute('aP', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uTime: U.uTime, uTop: { value: y }, uC: { value: lin(color) } },
    vertexShader: `attribute vec4 aP; uniform float uTime, uTop; varying float vA; void main(){ float t = fract(aP.z + uTime*1.15*aP.w); vec3 c = vec3(aP.x, uTop*(1. - t*t*.7 - t*.3), aP.y); vec3 w = c + vec3(position.x*.018, position.y*.26, 0.); vA = smoothstep(0., .08, t)*smoothstep(1., .93, t)*(1. - abs(position.y)*1.6); gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(w, 1.); }`,
    fragmentShader: `${CODE} varying float vA; uniform vec3 uC; void main(){ gl_FragColor = vec4(enc(uC), vA*.55); }` }));
  m.frustumCulled = false; m.renderOrder = 5; return m;
}

// ---- the ring: a hole into the next world -----------------------------------
export function portalDisc(world, next, R) {
  const m = new T.Mesh(new T.CircleGeometry(R, 96), new T.ShaderMaterial({
    uniforms: { ...skyU(world.sky), ...skyU(next.sky, 'n'), uMirrorPass: U.uMirrorPass, uPortal: U.uPortal, uRes: U.uRes, uTime: U.uTime, uLive: { value: 0 }, uTurn: { value: new T.Matrix3() }, uFloor: { value: next.floorTint }, uR: { value: R } },
    vertexShader: 'varying vec3 vW; varying vec2 vP; void main(){ vP = position.xy; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${CODE} varying vec3 vW; varying vec2 vP; uniform float uMirrorPass, uLive, uR, uTime; uniform sampler2D uPortal; uniform vec2 uRes; uniform mat3 uTurn; uniform vec3 uFloor; ${SKY} ${NSKY}
void main(){ if(uMirrorPass > .5 && vW.y > 0.) discard; vec3 d = normalize(vW - cameraPosition); if(uMirrorPass > .5) d.y = -d.y; d = uTurn*d;
 vec3 f = nsky(vec3(d.x, abs(d.y) + .002, d.z)); if(d.y < 0.) f = mix(f, uFloor*nsky(vec3(0., .5, 0.)) + f*.35, smoothstep(0., .5, -d.y));
 float r = length(vP)/uR; vec2 e = normalize(vP + 1e-5)*pow(smoothstep(.96, 1., r), 2.)*.003;
 vec3 c = f; if(uLive > .001 && uMirrorPass < .5) c = mix(f, dec(texture2D(uPortal, gl_FragCoord.xy/uRes - e).rgb), uLive);
 c *= 1. - .35*smoothstep(.975, 1., r); gl_FragColor = vec4(enc(c), 1.); }`
  }));
  return m;
}

// ---- clouds: painted offline as volumes, lit here ----------------------------------
const CUV = [[0, .375, .5, .625], [.5, .6875, .5, .3125], [.5, .375, .5, .3125], [0, 0, .5, .375], [.5, 0, .5, .375]], CAR = [1.2, 2.4, 2.4, 2, 2];
const quad = new T.PlaneGeometry(1, 1);
export const cloudTex = { value: null };
// list of [x, y, z, width, sprite]
export function cloudMesh(world, list, { sun = '#ffffff', amb = '#9fb6d8', haze = .2, drift = 1, gain = 1 } = {}) {
  const g = new T.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4), c = new Float32Array(list.length * 2);
  list.forEach(([x, y, z, w, k], i) => { a.set([x, y, z, w], i * 4); b.set(CUV[k], i * 4); c.set([CAR[k], i * 1.7 + 1], i * 2); });
  g.setAttribute('aP', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('aU', new T.InstancedBufferAttribute(b, 4)); g.setAttribute('aK', new T.InstancedBufferAttribute(c, 2)); g.instanceCount = list.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { ...skyU(world.sky), uTime: U.uTime, uC: cloudTex, uLit: { value: lin(sun) }, uAm: { value: lin(amb) }, uHaze: { value: haze }, uDrift: { value: drift }, uGain: { value: gain }, uFade: { value: 1 } },
    vertexShader: `attribute vec4 aP, aU; attribute vec2 aK; uniform float uTime, uDrift; varying vec2 vT; varying vec3 vW; varying vec2 vQ;
void main(){ vT = aU.xy + uv*aU.zw; vQ = uv; vec3 c = aP.xyz; c.x += sin(uTime*.03*uDrift + aK.y*2.4)*aP.w*.12; vec3 d = (modelMatrix*vec4(c, 1.)).xyz - cameraPosition; vec3 r = normalize(vec3(-d.z, 0., d.x)); vec3 w = c + r*position.x*aP.w + vec3(0., 1., 0.)*position.y*aP.w/aK.x; vec4 q = modelMatrix*vec4(w, 1.); vW = q.xyz; gl_Position = projectionMatrix*viewMatrix*q; }`,
    fragmentShader: `${CODE} varying vec2 vT; varying vec3 vW; varying vec2 vQ; uniform sampler2D uC; uniform vec3 uLit, uAm; uniform float uHaze, uGain, uFade; ${SKY}
void main(){ vec4 t = texture2D(uC, vT); if(t.a < .004) discard; vec3 c = uLit*t.r*t.r*1.15 + uAm*t.g*.62; vec3 d = normalize(vW - cameraPosition); c = mix(c*uGain, usky(vec3(d.x, abs(d.y), d.z)), uHaze + (1. - uHaze)*.55*(1. - smoothstep(0., .5, vQ.y))); gl_FragColor = vec4(enc(c), t.a*uFade); }`
  }));
  m.frustumCulled = false; m.renderOrder = -50; return m;
}

// ---- files -------------------------------------------------------------------
export const load = { total: 0, done: 0, on: null };
const bump = () => load.on?.(load.done / Math.max(1, load.total));
// models are packed as quantised numbers (see source/lib.py), wrapped as text so that every host compresses them
export async function bin(url) {
  load.total++; const s = atob(await (await fetch(url)).json()), b = new ArrayBuffer(s.length), y = new Uint8Array(b); for (let i = 0; i < s.length; i++) y[i] = s.charCodeAt(i); load.done++; bump();
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
  const P = new Uint16Array(b, o, h.v * 4); o += h.v * 8; const Q = new Uint16Array(b, o, h.v * 2); o += h.v * 4; const N = new Int8Array(b, o, h.v * 4), K = new Uint8Array(h.v); o += h.v * 4; const C = h.col ? new Uint8Array(b, o, h.v * 4) : null; if (C) o += h.v * 4;
  const I = h.big ? new Uint32Array(b, o, h.i) : new Uint16Array(b, o, h.i);
  const pos = new Float32Array(h.v * 3), uv = new Float32Array(h.v * 2), nor = new Float32Array(h.v * 3);
  for (let i = 0; i < h.v; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * 4 + k] / 65535 * h.sc[k] + h.lo[k]; nor[i * 3 + k] = N[i * 4 + k] / 127; } K[i] = N[i * 4 + 3]; uv[i * 2] = Q[i * 2] / 65535; uv[i * 2 + 1] = Q[i * 2 + 1] / 65535; }
  h.attr = { position: new T.BufferAttribute(pos, 3), uv: new T.BufferAttribute(uv, 2), normal: new T.BufferAttribute(nor, 3), cls: new T.BufferAttribute(K, 1) }; h.index = new T.BufferAttribute(I, 1); if (C) h.attr.col = new T.BufferAttribute(C, 4, true);
  return h;
}
export const small = { value: false }; // phones get half the size
export async function tex(url, { data = false, repeat = false, aniso = 8, grey = false, mips = true, max = small.value ? 2048 : 8192, quiet = false } = {}) {
  if (!quiet) load.total++;
  const b = await (await fetch(url)).blob();
  const o = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let im = await createImageBitmap(b, o); if (Math.max(im.width, im.height) > max) { const k = max / Math.max(im.width, im.height), w = Math.round(im.width * k), h = Math.round(im.height * k); im.close(); im = await createImageBitmap(b, { ...o, resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); }
  const t = new T.Texture(im); t.flipY = false; t.colorSpace = data ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = aniso;
  t.minFilter = mips ? T.LinearMipmapLinearFilter : T.LinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = mips; if (grey) { t.format = T.RedFormat; t.colorSpace = T.NoColorSpace; }
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.needsUpdate = true; if (!quiet) { load.done++; bump(); } return t;
}

// ---- camera tracks -------------------------------------------------------------
// keys: [t, x,y,z, lookX,lookY,lookZ, fov, shiftX, shiftY]
export function track(keys) {
  const K = keys, n = K.length, tan = [];
  for (let i = 0; i < n; i++) { const a = K[Math.max(0, i - 1)], b = K[Math.min(n - 1, i + 1)], m = []; for (let k = 1; k < 10; k++) { const p = K[i][k] ?? 0; const s0 = i ? (p - (a[k] ?? 0)) / (K[i][0] - a[0]) : 0, s1 = i < n - 1 ? ((b[k] ?? 0) - p) / (b[0] - K[i][0]) : 0; m.push(i === 0 ? s1 : i === n - 1 ? s0 : (s0 * s1 <= 0 ? 0 : 2 * s0 * s1 / (s0 + s1))); } tan.push(m); }
  const out = new Float32Array(9);
  return t => {
    t = clamp(t, K[0][0], K[n - 1][0]); let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
    for (let k = 1; k < 10; k++) out[k - 1] = (2 * u3 - 3 * u2 + 1) * (a[k] ?? 0) + (u3 - 2 * u2 + u) * h * tan[i][k - 1] + (3 * u2 - 2 * u3) * (b[k] ?? 0) + (u3 - u2) * h * tan[i + 1][k - 1];
    return out;
  };
}

// ---- world -----------------------------------------------------------------------
export class World {
  constructor(o) {
    this.name = o.name; this.scene = new T.Scene(); this.scene.matrixAutoUpdate = false; this.root = new T.Group(); this.scene.add(this.root);
    this.sky = makeSky(o.sky); this.stars = { value: o.stars || 0 }; this.floorTint = lin(o.floor?.color || '#efe7ea').multiplyScalar(.6);
    const k = o.key || {}; this.key = { value: k.at ? new T.Vector4(...k.at, 1) : new T.Vector4(...V3(...(k.dir || [0, 1, 0])).normalize().toArray(), 0) }; this.keyC = { value: lin(k.color || '#ffffff').multiplyScalar(k.power ?? 1) }; this.keyR = { value: V3(...(k.range || [.6, 1.2]), k.open ?? 1.4) }; // the light that was baked: where it stands, and from which brightness on a spot counts as lit by it
    this.dome = dome(this.sky, this.stars); this.root.add(this.dome);
    this.ground = new T.Mesh(floorGeo, floorMaterial(this, o.floor || {})); this.ground.frustumCulled = false; this.ground.renderOrder = 10; this.root.add(this.ground);
    this.entryY = 8.3; this.cross = .94; this.bloom = o.bloom ?? .5; this.gain = o.gain ?? 1; this.ready = false; this.parts = {};
  }
  // the opening sits a little inside the ring, so the ring keeps its thickness
  ring(center, yaw, R, inset = .9) { this.exit = { c: V3(center[0] - Math.sin(yaw) * inset, center[1], center[2] - Math.cos(yaw) * inset), yaw, R }; }
  // Matrix that carries a point of this world, through its ring, into the next world's space
  link(next) {
    const e = this.exit; next.entryY = e.c.y; this.next = next; this.toNext = new T.Matrix4();
    this.disc?.removeFromParent();
    this.disc = portalDisc(this, next, e.R); this.disc.position.copy(e.c); this.disc.rotation.y = e.yaw; this.root.add(this.disc); this.relink();
  }
  relink() {
    const e = this.exit, n = this.next.entry || [0, 0];
    this.toNext.makeTranslation(n[0], e.c.y, n[1]).multiply(new T.Matrix4().makeRotationY(-e.yaw)).multiply(new T.Matrix4().makeTranslation(-e.c.x, -e.c.y, -e.c.z)); this.disc.material.uniforms.uTurn.value.setFromMatrix4(this.toNext);
  }
  aim(cam) { this.ground.position.set(cam.position.x, 0, cam.position.z); }
  async baked(name, { map = '', map2 = null, ground = true } = {}) {
    const [h, l, g, l2, g2] = await Promise.all([bin(`assets/${name}.json`), tex(`assets/${name}${map}_l.webp`), ground ? tex(`assets/${name}${map}_g.webp`, { aniso: 16 }) : null, map2 ? tex(`assets/${map2}_l.webp`) : null, map2 && ground ? tex(`assets/${map2}_g.webp`, { aniso: 16 }) : null]);
    const mat = this.mat = bakedMaterial(this); mat.uniforms.uMap.value = l; mat.uniforms.uM.value = h.M; mat.uniforms.uGain.value = this.gain; if (l2) mat.uniforms.uMap2.value = l2;
    const grp = this.model = new T.Group();
    for (const [k, [start, count, lo, hi]] of Object.entries(h.parts)) {
      const geo = new T.BufferGeometry(); for (const a in h.attr) geo.setAttribute(a, h.attr[a]); geo.setIndex(h.index); geo.setDrawRange(start, count);
      const me = new T.Mesh(geo, mat); me.frustumCulled = false; const c = V3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
      if (k === 'static') { grp.add(me); this.still = me; } else { const pv = new T.Group(); pv.position.copy(c); me.position.copy(c).negate(); pv.add(me); pv.userData = { lo, hi, home: c.clone() }; grp.add(pv); this.parts[k] = pv; }
    }
    this.root.add(grp);
    if (ground) { const u = this.ground.material.uniforms; u.uG.value = g; u.uG2.value = g2 || g; u.uPatch.value.set(...h.patch); u.uAmb.value.setRGB(...h.amb, T.LinearSRGBColorSpace).multiplyScalar(this.gain); u.uM.value = h.M * this.gain; u.uHas.value = 1; }
    return h;
  }
  clouds(list, o) { this.cloud?.removeFromParent(); this.cloud = cloudMesh(this, list, o); this.root.add(this.cloud); return this.cloud; }
  // one part of the model with its own settings, sharing all textures
  own(mesh, names) { const m = bakedMaterial(this); m.side = mesh.material.side; for (const k in this.mat.uniforms) if (!names.includes(k)) m.uniforms[k] = this.mat.uniforms[k]; mesh.material = m; return m.uniforms; }
  update() { }
}
