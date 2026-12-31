import { DE, SAY, CC, WORKS, STILL } from './text.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, Q = new URLSearchParams(location.search);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const keep = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { } } };
root.classList.add('js');

// ---- language ------------------------------------------------------------------------
const EN = {}, ENL = {}; $$('[data-t]').forEach(e => EN[e.dataset.t] ??= e.textContent); $$('[data-l]').forEach(e => ENL[e.dataset.l] ??= e.getAttribute('aria-label'));
let lang = Q.get('lang') || keep.get('lang') || ((navigator.language || '').startsWith('de') ? 'de' : 'en'); if (lang !== 'de') lang = 'en';
let ccl = keep.get('cc') || lang, sel = 0, scene = 0, D = null;
const works = $('#works');
function words() {
  root.lang = lang; const t = lang === 'de' ? DE : EN, l = lang === 'de' ? DE.L : ENL;
  $$('[data-t]').forEach(e => { e.textContent = t[e.dataset.t] ?? EN[e.dataset.t]; }); $$('[data-l]').forEach(e => e.setAttribute('aria-label', l[e.dataset.l]));
  D?.worlds[2].days(lang); if (root.classList.contains('flat')) $('[data-t=aiP]').textContent = STILL[lang];
  for (const k of ['en', 'de']) $('#lang-' + k).setAttribute('aria-pressed', k === lang);
  works.replaceChildren(...WORKS.map((w, i) => { const li = document.createElement('li'), [a, b, c] = w[lang]; const h = document.createElement('h3'), p = document.createElement('p'), q = document.createElement('p'); h.textContent = a; p.textContent = b; q.textContent = c; q.className = 'tag'; li.append(h, p, q); if (w.link) { const m = document.createElement('p'), x = document.createElement('a'); m.className = 'more'; x.href = w.link; x.target = '_blank'; x.rel = 'noopener'; x.textContent = SAY[lang].code; m.append(x); li.append(m); } li.classList.toggle('now', i === sel); return li; }));
  $('#w-pos').textContent = SAY[lang].pos(sel + 1, WORKS.length); $('#t-draw').textContent = drawing ? SAY[lang].stop : t.sD ?? EN.sD;
}
let drawing = false;
function setLang(l) { const same = ccl === lang; lang = l; keep.set('lang', l); if (same) setCC(l, false); words(); measure(); }
$('#lang-en').onclick = () => setLang('en'); $('#lang-de').onclick = () => setLang('de');

// ---- subtitles, word by word like live captions ------------------------------------------
const cc = $('#cc'), csel = $('#ccl'); let ccT = 0;
function caption(i) { clearInterval(ccT); cc.lang = ccl; const w = CC[ccl][i].split(' '); cc.replaceChildren(...w.flatMap((x, k) => { const s = document.createElement('span'); s.textContent = x; return k ? [' ', s] : [s]; })); const S = $$('span', cc); let k = 0; if (still) return S.forEach(s => s.classList.add('s')); const tick = () => { S[k++]?.classList.add('s'); if (k >= S.length) clearInterval(ccT); }; tick(); ccT = setInterval(tick, 130); }
const SHORT = { en: 'EN', de: 'DE', hi: 'हिं', gu: 'ગુ', es: 'ES' };
function setCC(l, save = true) { ccl = l; csel.value = l; label(); if (save) keep.set('cc', l); caption(scene); }
function label() { const b = $('#ccs'), o = csel.selectedOptions[0]; b.textContent = stacked ? SHORT[ccl] : o.textContent; b.lang = ccl; }
csel.onchange = () => setCC(csel.value);

// ---- the page as one long day ----------------------------------------------------------------
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, ch = $$('.ch'), N = ch.length, tail = $('.tail'), veil = $('.veil'), H = [5.5, 9, 18, 23, 26, 28, 29.5];
const beats = $$('.beat').map(e => ({ e, i: ch.indexOf(e.closest('.ch')), a: +e.dataset.in, b: +e.dataset.out, g: e.dataset.g || (e.closest('.col') ? 'c' : ''), on: null, o: -1 }));
beats.forEach(b => { const q = b.g ? beats.filter(x => x.i === b.i && x.g === b.g) : [b]; b.A = Math.min(...q.map(x => x.a)); b.B = Math.max(...q.map(x => x.b)); });
let tops = [], end = 1, stacked = false, seq = false, vh = innerHeight, lift = 0, lastV = -1;
// How high each block of words reaches, for the shade behind it. On a phone the town also moves up until the first words fit below it.
function reach() {
  const h = veil.offsetHeight || vh; for (const b of beats) b.v = Math.round(clamp(1 - b.e.offsetTop / h, .1, .9) * 100); lastV = -1;
  const l = stacked ? clamp(.5 + .271 * innerWidth / h - beats[0].e.offsetTop / h + .012, 0, .085) : 0; if (Math.abs(l - lift) > .004) lift = l; const w = D?.worlds[0]; if (w && w.lift !== lift) { w.lift = lift; w.paths = null; }
}
function measure() {
  vh = innerHeight; stacked = innerWidth / innerHeight < 1.18 || innerWidth <= 760; seq = stacked || innerHeight < 660; root.classList.toggle('seq', seq); const tall = $('.pin').offsetHeight; root.classList.toggle('short', stacked && tall < 700); root.classList.toggle('tiny', stacked && tall < 620); // short: a phone with its address bar showing
  if (root.classList.contains('flat')) return;
  ch.forEach(s => { s.style.height = s.dataset.len * (stacked ? 1.12 : 1) + 'vh'; }); tail.style.height = '100vh';
  label(); reach(); tops = ch.map(s => s.offsetTop); end = document.documentElement.scrollHeight - innerHeight; tops.push(end);
}
const toP = y => { let i = 0; while (i < N - 1 && y >= tops[i + 1]) i++; return i + clamp((y - tops[i]) / (tops[i + 1] - tops[i])); };
const toY = P => { const i = Math.min(N - 1, Math.floor(P)); return tops[i] + (P - i) * (tops[i + 1] - tops[i]); };
const READ = [0, .21, .2, .2, .2, .2];

// ink and shade behind the words, per scene
const INK = { dark: ['#2a1030', '#5a2f4c'], light: ['#ffffff', '#e6e6ff'] };
const mood = (i, t) => i === 0 ? (t > .86 ? ['navy', 'rgba(226,241,255,.8)'] : t > .2 ? ['light', 'rgba(74,22,58,.72)'] : ['light', 'rgba(74,22,58,.5)']) : i === 1 ? (t > .9 ? ['light', 'rgba(96,20,34,.6)'] : ['navy', 'rgba(226,241,255,.93)']) : i === 2 ? ['light', t < .36 ? 'rgba(96,20,34,.66)' : 'rgba(40,10,48,.6)'] : i === 3 ? (t > .85 ? ['navy', 'rgba(250,249,254,.8)'] : ['light', 'rgba(9,13,58,.7)']) : i === 4 ? (t > .88 ? ['light', 'rgba(12,28,104,.7)'] : ['navy', 'rgba(250,249,254,.9)']) : ['light', 'rgba(12,28,104,.72)'];
INK.navy = ['#0d1a45', '#2a3d78'];

// ---- dial --------------------------------------------------------------------------------------
const dial = $('#dial'), day = $('#day'), hand = $('#hand'), clock = $('#clock'), hues = ['#ff9f86', '#52b0fb', '#ff7a3a', '#3b4fc4', '#e9e7f4', '#4f7bf0'];
$('#arcs').innerHTML = hues.map((c, i) => { const a = (H[i] / 24) * 6.28318 + .05, b = (H[i + 1] / 24) * 6.28318 - .05, p = q => `${(60 + 52 * Math.sin(q)).toFixed(2)} ${(60 - 52 * Math.cos(q)).toFixed(2)}`; return `<path d="M${p(a)}A52 52 0 ${b - a > Math.PI ? 1 : 0} 1 ${p(b)}" stroke="${c}"/>`; }).join('');
const menu = on => { day.hidden = !on; dial.setAttribute('aria-expanded', on); };
dial.onclick = () => { menu(day.hidden); if (!day.hidden) $('a[aria-current]', day)?.focus(); };
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!day.hidden) { menu(false); dial.focus(); } if (drawing) draw(false); } });
addEventListener('pointerdown', e => { if (!day.hidden && !day.contains(e.target) && !dial.contains(e.target)) menu(false); });

// ---- jumps: the iris closes, the day skips, the iris opens ------------------------------------------
let Ps = 0, Pt = 0, iris = { v: 0, to: 0, then: null };
function jump(P, focus) {
  menu(false); if (!D) { ch[Math.floor(P)]?.scrollIntoView(); return; }
  const go = () => { scrollTo({ top: toY(P), behavior: 'instant' }); Pt = Ps = P; if (focus) { const h = $('h2', ch[Math.floor(P)]); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } };
  if (still || Math.abs(P - Ps) < .02) return go(); iris.to = 1; iris.then = go;
}
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const i = ch.findIndex(s => '#' + s.id === a.getAttribute('href')); if (i < 0 || !D) return; e.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); jump(i + READ[i], true); });
document.addEventListener('focusin', e => { const b = beats.find(b => b.e.contains(e.target)); if (b && D && !b.on && e.target.matches(':focus-visible')) { const a = Math.max(0, b.a); const P = b.i + a + Math.min(.12, (b.b - a) * .4); scrollTo({ top: toY(P), behavior: 'instant' }); } });

// ---- projects -----------------------------------------------------------------------------------------
function pick(i) { sel = (i + WORKS.length) % WORKS.length; $$('li', works).forEach((l, k) => l.classList.toggle('now', k === sel)); $('#w-pos').textContent = SAY[lang].pos(sel + 1, WORKS.length); D?.worlds[4].turn(WORKS[sel].globe); if (stacked) reach(); }
$('#w-prev').onclick = () => pick(sel - 1); $('#w-next').onclick = () => pick(sel + 1);
addEventListener('keydown', e => { if (scene !== 4 || e.target.matches('input,textarea,select')) return; if (e.key === 'ArrowLeft') pick(sel - 1); if (e.key === 'ArrowRight') pick(sel + 1); });

// ---- the moon --------------------------------------------------------------------------------------------
const shapes = $$('[data-shape]'); let easel = null;
function draw(on) {
  drawing = on; $('#t-draw').setAttribute('aria-pressed', on); $('#t-draw').textContent = on ? SAY[lang].stop : lang === 'de' ? DE.sD : EN.sD; const m = D?.worlds[3]; if (!m) return;
  if (!on) { easel?.remove(); easel = null; return; }
  shapes.forEach(b => b.setAttribute('aria-pressed', false)); m.touched = true; easel = document.createElement('div'); easel.className = 'easel'; document.body.append(easel); let down = false, first = true;
  const at = e => { const r = easel.getBoundingClientRect(); m.paint(((e.clientX - r.left) / r.width * 2 - 1) * 1.12, -((e.clientY - r.top) / r.height * 2 - 1) * 1.12, first); first = false; };
  easel.onpointerdown = e => { down = true; easel.setPointerCapture(e.pointerId); at(e); }; easel.onpointermove = e => { if (down) for (const q of e.getCoalescedEvents?.() ?? [e]) at(q); }; easel.onpointerup = easel.onpointercancel = () => { down = false; };
}
shapes.forEach(b => b.onclick = () => { draw(false); shapes.forEach(x => x.setAttribute('aria-pressed', x === b)); const m = D?.worlds[3]; if (m) { m.touched = true; m.teach(b.dataset.shape); } });
$('#t-draw').onclick = () => draw(!drawing); $('#t-forget').onclick = () => { const m = D?.worlds[3]; if (m) { m.touched = true; m.forget(); } };

// ---- the ticket ---------------------------------------------------------------------------------------------
const form = $('#ticket'), say = $('#f-say'), KEY = 'c6285def-7fac-4104-97bc-089a1b90085e'; let captcha = null;
form.addEventListener('focusin', () => { if (captcha !== null) return; captcha = false; const c = $('#cap'); c.className = 'h-captcha'; Object.assign(c.dataset, { captcha: 'true', lang, theme: 'light', size: 'normal' }); const s = document.createElement('script'); s.src = 'https://web3forms.com/client/script.js'; s.async = true; s.onload = () => { captcha = true; }; document.head.append(s); });
form.addEventListener('submit', async e => {
  e.preventDefault(); const S = SAY[lang], f = new FormData(form), need = ['name', 'email', 'message'].filter(k => !String(f.get(k)).trim()), mail = /^\S+@\S+\.\S{2,}$/.test(f.get('email')); ['name', 'email', 'message'].forEach(k => form.elements[k].setAttribute('aria-invalid', need.includes(k) || (k === 'email' && !mail)));
  if (need.length) { say.textContent = S.need; form.elements[need[0]].focus(); return; } if (!mail) { say.textContent = S.mail; form.elements.email.focus(); return; }
  if (captcha && $('#cap iframe') && !f.get('h-captcha-response')) { say.textContent = S.cap; return; }
  say.textContent = S.busy; f.append('access_key', KEY); f.append('subject', lang === 'de' ? 'Neue Nachricht über das Portfolio' : 'New portfolio contact form message'); f.append('from_name', 'Nevil Maru Portfolio');
  try { const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', body: f, headers: { Accept: 'application/json' } }), j = await r.json(); if (!j.success) throw 0; form.reset(); say.textContent = S.ok; form.classList.add('sent'); setTimeout(() => form.classList.remove('sent'), 2600); }
  catch { const a = document.createElement('a'); a.href = `mailto:nevilmaru03@gmail.com?subject=${encodeURIComponent('Portfolio: ' + f.get('name'))}&body=${encodeURIComponent(f.get('message') + '\n\n' + f.get('name') + '\n' + f.get('email'))}`; a.textContent = 'nevilmaru03@gmail.com'; say.replaceChildren(S.no, a, '.'); }
});
// the CV lives next to the page on the real site
if (!/(^|\.)github\.io$|nevilmaru|localhost|127\.0\.0\.1/.test(location.hostname)) $$('[data-cv]').forEach(a => { a.href = 'https://nevilmaru.work/assets/Lebenslauf_Nevil_Maru_IT_Support.pdf'; a.target = '_blank'; a.rel = 'noopener'; });

// ---- sound, only when asked for ---------------------------------------------------------------------------------
let snd = null; const sb = $('#snd');
sb.onclick = async () => { const on = sb.getAttribute('aria-pressed') !== 'true'; sb.setAttribute('aria-pressed', on); try { if (!snd) { const { Sound } = await import('./sound.js'); snd = new Sound(); } snd.on(on); } catch { sb.hidden = true; } };
document.addEventListener('visibilitychange', () => { if (snd && sb.getAttribute('aria-pressed') === 'true') document.hidden ? snd.c.suspend() : snd.c.resume(); });

// ---- start -----------------------------------------------------------------------------------------------------
words(); csel.value = ccl; measure();
const boot = $('#boot'), flat = () => { root.classList.add('flat'); root.classList.remove('live'); boot.remove(); words(); };
try {
  const t = document.createElement('canvas').getContext('webgl2'); if (!t) throw 'no webgl2'; t.getExtension('WEBGL_lose_context')?.loseContext();
  const [{ Director }, core, a, b, c, d, e, f] = await Promise.all([import('./director.js'), import('./core.js'), import('./worlds/dawn.js'), import('./worlds/noon.js'), import('./worlds/dusk.js'), import('./worlds/night.js'), import('./worlds/inside.js'), import('./worlds/blue.js')]);
  root.classList.add('live'); measure(); const cv = $('#view'); D = window.D = new Director(cv, [new a.Dawn(), new b.Noon(), new c.Dusk(), new d.Night(), new e.Inside(), new f.Blue()]);
  core.load.on = k => $('#bootc')?.setAttribute('stroke-dasharray', `${Math.round(clamp(k * .92) * 100)} 100`);
  // The canvas has every pixel of the screen. The picture behind it is drawn larger than that when the graphics card has time to spare, a little smaller when it has not.
  const cap = +Q.get('dpr') || 2, qual = { lo: .8, hi: 1, cool: 0, ok: 0, beat: 16.7, gaps: [] }, fit = () => { measure(); const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, cap, Math.sqrt(8.4e6 / (w * h))), s = D.stage; qual.hi = Math.min(d < 1.3 ? 1.5 : d < 1.8 ? 1.25 : 1, Math.sqrt(6e6 / (w * h * d * d))); qual.lo = Math.min(qual.hi, d < 1.3 ? .8 : d < 1.8 ? .66 : .5); if (!Q.has('q')) s.scale = clamp(s.scale, qual.lo * (s.samples ? 1 : .7), qual.hi); D.resize(w, h, d); if (core.load.done === core.load.total) D.replan(() => Object.assign(new a.Dawn(), { lift })); };
  if (Q.has('q')) D.stage.scale = +Q.get('q');
  await D.init(cv.clientWidth / cv.clientHeight); fit(); let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(fit, 120); });
  const hash = ch.findIndex(s => '#' + s.id === location.hash); if (hash > 0) { Ps = Pt = hash + READ[hash]; scrollTo({ top: toY(Ps), behavior: 'instant' }); } else Ps = Pt = toP(scrollY);
  await D.warm(0);
  if (!Q.has('still') && !Q.has('q')) { // draw a few frames behind the loading ring to see how fast this card is
    const s = D.stage, one = () => { const t = performance.now(); D.frame(Ps, 1, .016); s.sync(); return performance.now() - t; }; one(); one(); const ms = Math.min(one(), one(), one(), one()); if (ms > 60) s.samples = 2; if (ms > 140) s.samples = 0; s.scale = clamp(Math.round(Math.sqrt(9.5 / ms) * 20) / 20, qual.lo, qual.hi); fit(); one(); s.times.length = 0;
  }

  // pointer
  const nd = (x, y) => [x / cv.clientWidth * 2 - 1, 1 - y / cv.clientHeight * 2]; let last = 0, hover = -1;
  addEventListener('pointermove', ev => { const [x, y] = nd(ev.clientX, ev.clientY); if (ev.pointerType === 'mouse') { D.ptr.x = x; D.ptr.y = -y; } const now = performance.now(); if (now - last > 150 && !ev.target.closest('.paper,.day,header')) { if (D.splash(x, y, .55)) { last = now; if (Math.random() < .3) snd?.pluck(ev.clientX / innerWidth, .05); } } const m = D.worlds[3]; m.point = scene === 3 ? m.hit(D.ray(x, y)) : null; if (m.point && snd) snd.pluck((m.net.a2[Math.floor(Math.abs(m.point[0] * 7) % 20)] + 1) / 2, .07); if (scene === 4) { hover = D.worlds[4].pick(D.ray(x, y)); cv.style.cursor = hover >= 0 ? 'pointer' : ''; } else cv.style.cursor = ''; }, { passive: true });
  cv.addEventListener('pointerleave', () => { D.worlds[3].point = null; });
  let swiped = -1e4; addEventListener('click', ev => { if (performance.now() - swiped < 400) return; if (ev.target !== cv && ev.target !== document.body && !ev.target.matches('main,section,.pin,.col')) return; const [x, y] = nd(ev.clientX, ev.clientY); if (scene === 4) { const g = D.worlds[4].pick(D.ray(x, y)); if (g >= 0) return pick(WORKS.findIndex(w => w.globe === g)); } D.splash(x, y, 1.5); });

  // swipe sideways through the projects
  let sx = 0, sy = 0; cv.addEventListener('pointerdown', ev => { sx = ev.clientX; sy = ev.clientY; }, { passive: true });
  cv.addEventListener('pointerup', ev => { const dx = ev.clientX - sx, dy = ev.clientY - sy; if (scene === 4 && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) { pick(sel + (dx < 0 ? 1 : -1)); swiped = performance.now(); } });
  // every frame
  let hinted = false, opened = Infinity, t0 = 0, lastScene = -1, lastMood = '';
  function show(P) {
    const [i, t] = D.locate(P), view = Math.round(P) % N; // words follow the scroll chapter, not the portal crossing
    const s = Math.min(N - 1, Math.floor(P + .06)) % N; scene = i;
    for (const b of beats) { const a = seq ? b.a : b.A, z = seq ? b.b : b.B, x = P - b.i, o = still ? +(x >= a - .06 && x < z + .1) : smooth(a - .05, a, x) * (1 - smooth(z, z + .05, x)); if (Math.abs(o - b.o) > .003 || (o === 0) !== (b.o === 0)) { b.o = o; b.e.style.opacity = o; b.e.style.transform = still ? '' : `translateY(${((1 - smooth(a - .05, a, x)) * 22 - smooth(z, z + .05, x) * 22).toFixed(1)}px)`; } const on = o > .5; if (on !== b.on) { b.on = on; b.e.classList.toggle('on', on); } }
    const say = Math.max(...beats.map(b => b.o)), [k, sc] = mood(i, t), key = k + sc + (say > .05); if (key !== lastMood) { lastMood = key; document.body.style.color = INK[k][0]; veil.style.color = say > .05 ? sc : 'transparent'; veil.classList.toggle('low', i === 0); }
    let v = 0; for (const b of beats) if (b.o > .06 && b.v > v) v = b.v; if (v && v !== lastV) { lastV = v; veil.style.setProperty('--v', v + '%'); }
    if (!hinted && i === 0 && P < .01 && performance.now() - opened > 5200) { hinted = true; caption(6); }
    if (i !== lastScene) { lastScene = i; caption(i); $$('.links a,.day a').forEach(a => { a.getAttribute('href') === '#' + ch[i].id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }); if (drawing && i !== 3) draw(false); }
    const q = Math.floor(P), h = H[q] + (H[q + 1] - H[q]) * smooth(.5, 1, P - q), hh = Math.floor(h) % 24, mm = Math.floor(h % 1 * 60); clock.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; hand.setAttribute('transform', `rotate(${h * 15} 60 60)`);
    if (i === 3) { const m = D.worlds[3]; $('#m-step').textContent = m.net.t.toLocaleString(lang); $('#m-err').textContent = (m.net.err * 100).toLocaleString(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + '%'; if (easel) { const [x, y, r] = D.spot([0, 17, -64], 11.2); easel.style.cssText = `left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px`; } }
  }
  // Goes by the time the graphics card really needs, not by dropped frames: another busy tab must not blur the picture.
  const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  function tune(now) {
    const s = D.stage, gap = now - (tune.p || now); tune.p = now; if (core.load.done < core.load.total || document.hidden || now < qual.cool) { qual.gaps.length = s.times.length = 0; return; }
    if (gap > 0 && gap < 300) qual.gaps.push(gap); const has = s.times.length >= 16; if (!has && qual.gaps.length < 48) return;
    const g = med(qual.gaps) || 16.7, m = has ? med(s.times) : 0, real = m > .3, still_ = Math.abs(Pt - Ps) < .002; if (qual.gaps.length > 20) qual.beat = Math.min(qual.beat, Math.max(6, g)); qual.gaps.length = s.times.length = 0; let to = s.scale;
    if (real) { if (m > 13.5) to = s.scale * Math.max(.7, Math.sqrt(10.5 / m)); else if (m < 8.4 && still_ && g < qual.beat * 1.5) { if (++qual.ok > 2) to = s.scale * Math.min(1.25, Math.sqrt(10.4 / m)); } else qual.ok = 0; }
    else if (!s.tq && g > 21 && g > qual.beat * 1.35) to = s.scale * (g > 40 ? .75 : .87);
    const lo = qual.lo * (s.samples ? 1 : .7); if (to < s.scale && s.scale <= lo * 1.02) { if (!s.samples) return; s.samples = s.samples > 2 ? 2 : 0; qual.cool = now + 1200; return fit(); }
    to = clamp(Math.round(to * 20) / 20, lo, qual.hi); if (Math.abs(to - s.scale) > .045) { s.scale = to; qual.ok = 0; qual.cool = now + 1000; fit(); }
  }
  const hold = P => { if (!still) return P; const i = Math.floor(P + .5); return P - Math.floor(P) > .8 ? (Math.floor(P) + 1) % N + READ[(Math.floor(P) + 1) % N] : Math.floor(P) + READ[Math.floor(P)]; };
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - t0) / 1000 || .016); t0 = now;
    if (scrollY >= end - 1.5 && Ps > N - .03) { scrollTo({ top: 0, behavior: 'instant' }); Ps -= N; Pt = 0; }
    Pt = toP(scrollY); Ps += (Pt - Ps) * (1 - Math.exp(-dt * 5.5)); if (Math.abs(Pt - Ps) < 1e-5) Ps = Pt; const P = clamp(Ps, 0, N - 1e-6);
    iris.v += Math.sign(iris.to - iris.v) * Math.min(Math.abs(iris.to - iris.v), dt * 2.3); if (iris.v >= 1 && iris.then) { iris.then(); iris.then = null; iris.to = 0; }
    show(P); D.iris(iris.v); D.frame(hold(P), still ? 3 : now / 1000, dt);
    if (!Q.has('q')) tune(now);
    if (snd && sb.getAttribute('aria-pressed') === 'true') { const m = D.worlds[3]; snd.tune(scene, scene === 3 ? clamp(m.net.err * 2.4) * (1 - m.force.value) : 0, [.7, 1, .6, .35, .9, .4][scene]); }
  }
  window.shot = (P, time = 3, o = {}) => { D.ptr.sx = D.ptr.sy = D.ptr.x = D.ptr.y = 0; Ps = Pt = P; if (o.reset) D.worlds[3].net.reset(o.reset); if (o.shape) D.worlds[3].teach(o.shape); scrollTo({ top: toY(P), behavior: 'instant' }); if (o.train) for (let i = 0; i < o.train; i++) D.worlds[3].net.step(40, .012); show(P); D.iris(0); D.frame(P, time, .016); D.frame(P, time, .016); D.stage.r.getContext().finish(); return D.locate(P); };
  if (Q.has('still')) { await D.rest(true); window.shot(Ps); boot.remove(); document.title = 'ready'; }
  else {
    $('#bootn').textContent = '05:30'; $('#bootc').setAttribute('stroke-dasharray', '100 100'); requestAnimationFrame(frame); setTimeout(() => { opened = performance.now(); boot.classList.add('open'); setTimeout(() => boot.remove(), 1000); caption(scene); }, 260);
    D.rest();
  }
} catch (err) { console.error(err); flat(); if (Q.has('still')) document.title = 'ready'; }
