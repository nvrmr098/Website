# Raw light -> WebP. Repairs the rims, grows every island into the empty space (so that mipmaps never pull black into the seams),
# and writes the models as text, so that every web host compresses them.
import sys, json, struct, base64, numpy as np, os
from PIL import Image, ImageDraw
from scipy import ndimage
H = os.path.dirname(os.path.abspath(__file__)); O = H + '/out/'; S = H + '/../assets/'
Image.MAX_IMAGE_PIXELS = None
def head(b): k = struct.unpack('<I', b[:4])[0]; return json.loads(b[4:4 + k]), 4 + k
def mask(b, n):
    h, o = head(b); o += h['v'] * 8; uv = np.frombuffer(b[o:o + h['v'] * 4], np.uint16).reshape(-1, 2) / 65535; o += h['v'] * 4 + h['v'] * 4 + (h['v'] * 4 if h.get('col') else 0)
    ix = np.frombuffer(b[o:o + h['i'] * (4 if h['big'] else 2)], np.uint32 if h['big'] else np.uint16).reshape(-1, 3)
    im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im); q = np.stack([uv[:, 0] * n - .5, (1 - uv[:, 1]) * n - .5], 1)
    for t in ix: d.polygon([tuple(q[i]) for i in t], fill=255, outline=255)
    return np.asarray(im) > 0
def enc(a, M, rng=np.random.default_rng(1)):
    a = a.astype(np.float32); k = a.max(-1, keepdims=True); a = a * np.where(k > M, M / np.maximum(k, 1e-6), 1)   # too bright for the format: darker, but in the same hue
    x = np.clip(a / M, 0, 1); x = np.where(x <= .0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-8), 1 / 2.4) - .055)
    return np.clip(x * 255 + rng.random(x.shape, np.float32) - .5, 0, 255).round().astype(np.uint8)
MAPS = {'s1_land': [''], 's1_port': [''], 's2': [''], 's3': ['a', 'b', 'c'], 's3_arm': [''], 's4': [''], 's5': [''], 's5_globes': [''], 's6': ['']}
for b_ in sys.argv[1:] or MAPS:
    b = open(O + b_ + '.bin', 'rb').read(); h, _ = head(b); m = None
    for s in MAPS[b_]:
        a = np.load(O + f'raw_{b_}{s}_l.npy')[::-1].astype(np.float32); n = a.shape[0]
        if m is None:
            m = mask(b, n); r = 2 if n >= 1536 else 1; lab, k = ndimage.label(m, np.ones((3, 3))); core = ndimage.binary_erosion(m, iterations=r); has = np.zeros(k + 1, bool); has[np.unique(lab[core])] = True; has[0] = False
            rim = m & ~core & has[lab]; i1 = ndimage.distance_transform_edt(~core, return_distances=False, return_indices=True).astype(np.int32); i2 = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True).astype(np.int32)
        a = a.copy(); a[rim] = a[i1[0], i1[1]][rim]; a = a[i2[0], i2[1]]; p = f'{S}{b_}{s}_l.webp'; Image.fromarray(enc(a, h['M'])).save(p, quality=86, method=6); print(p, n, f'{m.mean():.2f} covered', os.path.getsize(p) >> 10, 'KB', flush=True)
        g = O + f'raw_{b_}{s}_g.npy'
        if os.path.exists(g): p = f'{S}{b_}{s}_g.webp'; Image.fromarray(enc(np.load(g)[::-1], h['M'])).save(p, quality=88, method=6); print(p, os.path.getsize(p) >> 10, 'KB', flush=True)
    open(S + b_ + '.json', 'w').write(json.dumps(base64.b64encode(b).decode())); print(b_, len(b) >> 10, 'KB model, M', h['M'], flush=True)
