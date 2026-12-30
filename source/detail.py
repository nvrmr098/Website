# Surface textures: 16 seamless height maps (1024 x 1024 each) in one grey WebP. The page turns them into relief on the graphics card.
import numpy as np, os, sys, json
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ni
N = 1024; H = os.path.dirname(os.path.abspath(__file__))
f = np.fft.fftfreq(N) * N; KX, KY = np.meshgrid(f, f); K = np.hypot(KX, KY); K[0, 0] = 1
Y, X = np.mgrid[0:N, 0:N] / N
def norm(x, lo=.5, hi=99.5): a, b = np.percentile(x, lo), np.percentile(x, hi); return np.clip((x - a) / (b - a + 1e-9), 0, 1)
def std(x): return (x - x.mean()) / (x.std() + 1e-9)
def noise(seed, f0, f1, p=1.6, ax=1., ay=1.):
    """seamless noise between two frequencies; ax/ay stretch it"""
    k = np.hypot(KX * ax, KY * ay); k[0, 0] = 1; a = np.where((k >= f0) & (k < f1), k ** -p, 0)
    return std(np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).standard_normal((N, N))) * a).real)
def streak(seed, kx, f0, f1, p=.3):
    """long fibres along x"""
    k = np.abs(KY); a = np.where((k >= f0) & (k < f1), np.maximum(k, 1) ** -p, 0) * np.exp(-(KX / kx) ** 2)
    return std(np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).standard_normal((N, N))) * a).real)
def blur(x, s): return ni.gaussian_filter(x, s, mode='wrap')
def warp(x, dx, dy): return ni.map_coordinates(x, [(Y * N + dy) % N, (X * N + dx) % N], order=1, mode='wrap')
def voro(seed, n, jit=.8):
    """distances to the two nearest points (in cells), id of the nearest, vector to it"""
    r = np.random.default_rng(seed); px = (np.arange(n) + .5)[None] + r.uniform(-.5, .5, (n, n)) * jit; py = (np.arange(n) + .5)[:, None] + r.uniform(-.5, .5, (n, n)) * jit
    gx, gy = X * n, Y * n; cx, cy = gx.astype(int), gy.astype(int); d1 = np.full((N, N), 9.); d2 = d1.copy(); ident = np.zeros((N, N), int); vx = d1 * 0; vy = d1 * 0
    for j in range(-1, 2):
        for i in range(-1, 2):
            ax, ay = cx + i, cy + j; mx, my = ax % n, ay % n; ox = px[my, mx] + (ax - mx) - gx; oy = py[my, mx] + (ay - my) - gy; d = np.hypot(ox, oy); c = d < d1
            d2 = np.where(c, d1, np.minimum(d2, d)); ident = np.where(c, my * n + mx, ident); vx = np.where(c, ox, vx); vy = np.where(c, oy, vy); d1 = np.where(c, d, d1)
    return d1, d2, ident, vx, vy
def strokes(seed, n, lmin, lmax, w, ang=None, spread=np.pi, curve=0.):
    """thin lines, wrapped over the borders, drawn four times too large"""
    S = 2; r = np.random.default_rng(seed); im = Image.new('L', (N * S, N * S), 0); d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y = r.uniform(0, N * S, 2); a = (r.uniform(0, np.pi) if ang is None else ang + r.normal(0, spread)); L = r.uniform(lmin, lmax) * S; c = r.normal(0, curve); v = int(r.uniform(60, 255)); pts = []
        for t in np.linspace(0, 1, 9): b = a + c * t; pts.append((x, y)); x += np.cos(b) * L / 8; y += np.sin(b) * L / 8
        for ox in (-N * S, 0, N * S):
            for oy in (-N * S, 0, N * S):
                q = [(a_ + ox, b_ + oy) for a_, b_ in pts]
                if max(p[0] for p in q) > 0 and min(p[0] for p in q) < N * S and max(p[1] for p in q) > 0 and min(p[1] for p in q) < N * S: d.line(q, fill=v, width=max(1, int(w * S)))
    return np.asarray(im.resize((N, N), Image.BOX), np.float32) / 255
def lic(seed, ang, L=40, src=None):
    """noise smeared along a direction field: brush and trowel marks"""
    x = noise(seed, 40, 512, .2) if src is None else src; o = x * 0; w = 0
    for s in (-1, 1):
        px, py = X * N, Y * N
        for i in range(L): k = 1 - i / L; o += k * ni.map_coordinates(x, [py % N, px % N], order=1, mode='wrap'); w += k; a = ni.map_coordinates(ang, [py % N, px % N], order=0, mode='wrap'); px = px + s * np.cos(a); py = py + s * np.sin(a)
    return std(o / w)
L = {}
def plaster():
    d0, *_, vx, vy = voro(5, 7, 1.); ang = np.arctan2(warp(vy, noise(1, 2, 20) * 14, noise(2, 2, 20) * 14), vx) + np.pi / 2 + .5 * noise(3, 2, 9, 1.4)   # half circles of a hand with a trowel
    brush = lic(2, ang, 20, noise(9, 24, 150, .5)); swell = noise(3, 2, 16, 1.7); sand = blur(noise(4, 130, 512, .1), .55)
    d1, d2, *_ = voro(5, 4, .95); wx, wy = noise(6, 4, 60, 1.35) * 13, noise(7, 4, 60, 1.35) * 13; e = warp(d2 - d1, wx, wy); crack = np.exp(-(e / .0045) ** 1.2) * np.clip(noise(8, 1.5, 4, 1.2) * .9 - .5, 0, 1)
    pit = blur((noise(9, 60, 200, .8) > 2.9).astype(float), .9); return swell * .62 + brush * .24 + sand * .2 - crack * 3.4 - pit * 1.5
def paint():
    s = strokes(11, 90, 40, 420, .5, None, 0, .25); dust = blur((np.random.default_rng(12).random((N, N)) > .99985).astype(float), 1.1) * 14
    return noise(10, 34, 90, .4) * .5 + noise(13, 2, 10, 1.6) * .35 + noise(14, 200, 512, 0) * .10 - s * 1.5 + dust * .5
def plastic(): return blur(noise(20, 90, 420, .15), .6) + noise(21, 3, 14, 1.6) * .22 - strokes(22, 26, 40, 200, .5, None, 0, .3) * .8
def fabric():
    n = 56; u = X * n; v = Y * n; a = (np.floor(u) + np.floor(v)) % 2; fu, fv = u % 1 - .5, v % 1 - .5; t = noise(31, 1, 256, .7)
    warpy = np.sqrt(np.clip(1 - (fu / .52) ** 2, 0, 1)) * (.62 + .38 * np.cos(fv * np.pi) * (a * 2 - 1)); weft = np.sqrt(np.clip(1 - (fv / .52) ** 2, 0, 1)) * (.62 + .38 * np.cos(fu * np.pi) * (1 - a * 2))
    tw = .10 * np.sin((fu * 2 + fv * 5) * 6.28) * (a > .5) + .10 * np.sin((fv * 2 + fu * 5) * 6.28) * (a < .5); h = np.maximum(warpy, weft) + tw
    fz = strokes(32, 1500, 10, 34, .5, None, 0, .8); return blur(h, .7) * 2.2 + t * .22 + fz * .5
def wood():
    w = noise(41, 1, 9, 1.4, 1., .3) * 17; ph = Y * 2 * np.pi; ring = np.sin(ph * 15 + w * .42 + 1.1 * np.sin(ph * 2 + 1)); ring = np.where(ring > 0, ring ** 3, ring * .25)
    fib = streak(43, 5, 30, 512, .25); wav = lambda x: ni.map_coordinates(x, [(Y * N + w * .9) % N, X * N], order=1, mode='wrap'); pores = strokes(44, 2600, 10, 64, .5, 0., .015)
    return -ring * 1.25 + wav(fib) * .42 - wav(pores) * 1.6 + noise(45, 1, 8, 1.5) * .25
def stone():
    r = np.random.default_rng(50); h = noise(51, 2, 40, 1.7) * .35 + noise(52, 140, 512, .1) * .16 + noise(56, 40, 140, .6) * .14; im = Image.new('L', (N * 2, N * 2), 0); d = ImageDraw.Draw(im)
    for _ in range(230):
        x, y = r.uniform(0, 2 * N, 2); q = 1.6 + 10 * r.random() ** 5; q2 = q * r.uniform(.6, 1)
        for ox in (-2 * N, 0, 2 * N):
            for oy in (-2 * N, 0, 2 * N): d.ellipse([x + ox - q, y + oy - q2, x + ox + q, y + oy + q2], fill=255)
    p = blur(np.asarray(im.resize((N, N), Image.BOX), np.float32) / 255, .8); return h - p * 2.3
def leaf():
    r = np.random.default_rng(60); h = np.full((N, N), -1.); n = 1500; o = r.permutation(n)
    for q in range(n):
        x, y = r.uniform(0, N, 2); a = r.uniform(0, 2 * np.pi); l = r.uniform(34, 58); w = l * .42; z = q / n; R = int(l) + 2; xs = np.arange(int(x) - R, int(x) + R); ys = np.arange(int(y) - R, int(y) + R); gx, gy = np.meshgrid(xs - x, ys - y)
        u = (gx * np.cos(a) + gy * np.sin(a)) / l; v = (-gx * np.sin(a) + gy * np.cos(a)) / w; wd = np.clip(1 - np.abs(u) ** 1.7, 0, 1) * (1 - .25 * u); m = (np.abs(v) < wd) & (np.abs(u) < 1); rib = np.exp(-(v / .07) ** 2) * .10 + .045 * np.cos((np.abs(v) * 2.2 - u * 3) * 9)
        hh = z * 1.6 + .5 * (1 - (v / np.maximum(wd, .05)) ** 2) + rib - .35 * u; iy, ix = np.ix_(ys % N, xs % N); h[iy, ix] = np.where(m, hh, h[iy, ix])
    return blur(h, .6)
def paper(): return strokes(70, 5200, 16, 90, .5, None, 0, 1.0) * 1.1 + noise(71, 60, 512, .4) * .5 + noise(72, 2, 24, 1.5) * .5
def rock():
    h = noise(80, 1.5, 512, 1.75) * .9; r = np.random.default_rng(81)
    for _ in range(420):
        x, y = r.uniform(0, 1, 2); R = .006 + .085 * r.random() ** 6; dx = (X - x + .5) % 1 - .5; dy = (Y - y + .5) % 1 - .5; m = (np.abs(dx) < R * 1.7) & (np.abs(dy) < R * 1.7); d = np.hypot(dx[m], dy[m]) / R; h[m] += np.where(d < 1, (d ** 2.4 - 1) * 1.0 + .35, .35 * np.exp(-((d - 1) / .22) ** 2 * 1.2)) * min(1.5, .35 + R * 26)
    return h + noise(82, 100, 512, .4) * .1
def peel():
    d1, d2, *_ = voro(90, 46, .75); wx, wy = noise(91, 4, 60, 1.3) * 3, noise(92, 4, 60, 1.3) * 3; d = warp(d1, wx, wy); return -np.exp(-(d / .30) ** 2) * 1.7 + noise(93, 2, 12, 1.6) * .3 + noise(94, 60, 300, .5) * .13
def glass(): return noise(100, 1, 6, 1.5) + noise(101, 200, 512, 0) * .02
def brass(): return streak(110, 9, 20, 512, .2) + noise(111, 2, 10, 1.6) * .5 - strokes(112, 90, 60, 500, .5, 0., .05) * .8
def crystal():
    o = 0; W = [(38, 1.0), (74, .55), (150, .3)]
    for q, (n, a) in enumerate(W):
        d1, d2, i, vx, vy = voro(120 + q, n, 1.); r = np.random.default_rng(130 + q); tx, ty, tz = r.uniform(-1, 1, n * n)[i], r.uniform(-1, 1, n * n)[i], r.uniform(0, 1, n * n)[i]; o = o + a * (vx * tx * 1.1 + vy * ty * 1.1 + tz * .7 - .55 * np.exp(-((d2 - d1) / .12) ** 1.3))
    return blur(o, .5) + noise(140, 2, 20, 1.5) * .22
def mottle(): return noise(150, 1, 60, 1.45)
def drip():
    n = noise(160, 1, 512, .9, 1., .06); m = np.clip(noise(161, 2, 20, 1., 1., .12), 0, 9); return n * .5 + m
def terrazzo():
    d1, d2, i, *_ = voro(170, 26, .95); r = np.random.default_rng(171); v = r.uniform(0, 1, 26 * 26); on = v[i] > .35; e = (d2 - d1) > (.10 + .25 * r.uniform(0, 1, 26 * 26)[i]); return np.where(on & e, .35 + .65 * v[i], 0.) + noise(172, 150, 512, .1) * .015
F = [plaster, paint, plastic, fabric, wood, stone, leaf, paper, rock, peel, glass, brass, crystal, mottle, drip, terrazzo]
sheet = np.zeros((4 * N, 4 * N), np.uint8); prev = []
only = [int(a) for a in sys.argv[1:]]
if only and os.path.exists(H + '/out/sheet.npy'): sheet = np.load(H + '/out/sheet.npy')
for i, fn in enumerate(F):
    if only and i not in only: continue
    x = norm(fn(), .15, 99.85); sheet[i // 4 * N:(i // 4 + 1) * N, i % 4 * N:(i % 4 + 1) * N] = np.round(x * 255); print(i, fn.__name__, flush=True)
np.save(H + '/out/sheet.npy', sheet)
p = H + '/../assets/surfaces.webp'; Image.fromarray(sheet).save(p, quality=66, method=6); print(os.path.getsize(p) >> 10, 'KB')
