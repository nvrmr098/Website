# Seamless salt crust, 2048 x 2048, height only (the page works out the slopes on the graphics card).
import numpy as np, os
from PIL import Image
from scipy import ndimage as ni
N = 2048; H = os.path.dirname(os.path.abspath(__file__)); f = np.fft.fftfreq(N) * N; KX, KY = np.meshgrid(f, f); K = np.hypot(KX, KY); K[0, 0] = 1
Y, X = np.mgrid[0:N, 0:N] / N
std = lambda x: (x - x.mean()) / (x.std() + 1e-9)
def noise(seed, f0, f1, p): return std(np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).standard_normal((N, N))) * np.where((K >= f0) & (K < f1), K ** -p, 0)).real)
blur = lambda x, s: ni.gaussian_filter(x, s, mode='wrap')
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def voro(seed, n, jit, wx, wy, stag=0):
    r = np.random.default_rng(seed); px = (np.arange(n) + .5)[None] + r.uniform(-.5, .5, (n, n)) * jit + (np.arange(n)[:, None] % 2) * stag; py = (np.arange(n) + .5)[:, None] + r.uniform(-.5, .5, (n, n)) * jit
    gx, gy = ((X + wx) % 1) * n, ((Y + wy) % 1) * n; cx, cy = gx.astype(int), gy.astype(int); d1 = np.full((N, N), 9., np.float32); d2 = d1.copy(); idn = np.zeros((N, N), np.int32)
    for j in range(-2, 3):
        for i in range(-2, 3):
            ax, ay = cx + i, cy + j; mx, my = ax % n, ay % n; d = np.hypot(px[my, mx] + (ax - mx) - gx, py[my, mx] + (ay - my) - gy); c = d < d1; d2 = np.where(c, d1, np.minimum(d2, d)); idn = np.where(c, my * n + mx, idn); d1 = np.where(c, d, d1)
    return d1, d2, idn
wx, wy = noise(1, 3, 180, 1.75) * .0062, noise(2, 3, 180, 1.75) * .0062
d1, d2, c = voro(7, 9, .66, wx, wy); e = d2 - d1; rnd = np.random.default_rng(3).uniform(-1, 1, 81)[c]
grain = blur(noise(3, 220, 1024, .1), .7); lump = noise(4, 40, 400, 1.15); wide = noise(5, 2, 14, 1.6); mid = noise(6, 9, 60, 1.3)
body = np.exp(-(e / (.062 * (1 + .35 * mid.clip(-1.5, 1.5)))) ** 1.5); foot = np.exp(-(e / .17) ** 1.25)              # the raised, broken rim and the crust at its foot
ridge = body * (.62 + .17 * lump.clip(-1.6, 1.8) + .05 * grain) + foot * (.22 + .10 * lump.clip(-1.5, 2) + .035 * grain)
split = np.exp(-(e / .0065) ** 1.4) * smooth(-.4, .8, mid) * .34                                                          # hairline split along the crest
q1, q2, _ = voro(11, 34, .95, wx * 1.4, wy * 1.4); fine = np.exp(-((q2 - q1) / .045) ** 1.2) * smooth(.15, 1.4, noise(8, 2, 10, 1.4)) * .085   # a second, finer net in some places
s1, s2, si = voro(13, 60, 1., wx, wy); r2 = np.random.default_rng(14).uniform(0, 1, 3600)[si]; clump = np.clip(1 - (s1 / (.17 + .25 * r2)) ** 2, 0, 1) ** .7 * (r2 > .90) * .20 * (1 + .25 * grain)   # loose crumbs
h = ridge - split + fine + clump + .030 * wide + .022 * rnd + .012 * grain * (1 + 1.2 * smooth(0, 2, wide)) + .012 * lump
lo, hi = np.percentile(h, .5), np.percentile(h, 99.8); hh = np.clip((h - lo) / (hi - lo), 0, 1)
im = Image.fromarray(np.round(hh * 255).astype(np.uint8)); p = H + '/../assets/salt.webp'; im.save(p, quality=80, method=6); print(os.path.getsize(p) >> 10, 'KB', 'share above .36:', (hh > .36).mean().round(3), 'median', np.median(hh).round(3)); np.save(H + '/out/salt.npy', hh.astype(np.float32))
g = hh[:900, :900]; gx = np.gradient(g, axis=1) * 9; gy = np.gradient(g, axis=0) * 9; n = np.stack([-gx, -gy, np.ones_like(g)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); Image.fromarray((np.clip(n @ np.array([-.6, -.5, .62]) * .8 + .1 + g * .2, 0, 1) * 255).astype(np.uint8)).save(H + '/out/salt.png')
