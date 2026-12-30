import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
EX = (0, 66, 0)

def pal():
    return dict(white=mat('white', '#eceaf2', cls=PLASTIC), ringw=mat('ringw', '#eceaf2', cls=PLASTER), wood=mat('wood', '#9c5a36', cls=WOOD), dark=mat('dark', '#17162a'), red=mat('red', '#e3281c', cls=PLASTIC), blue=mat('blue', '#2748e6'), p_blue=mat('p_blue', '#2748e6', cls=PLASTIC), p_coral=mat('p_coral', '#ff5a3c', cls=PLASTIC), paper=mat('paper', '#f5f2ea', cls=PAPER), ink=mat('ink', '#2a2940', cls=PAPER), glow=mat('glow', emit='#ffd08a', strength=9), yellow=mat('yellow', '#ffb81c', cls=BRASS), coral=mat('coral', '#ff5a3c'), leaf=mat('leaf', '#2f7d4f'), cream=mat('cream', '#e9e0cc', cls=PLASTIC))

def chair(P, x, y, rot, col='coral', s=1.0):
    o = [rbox('seat', (.62, .58, .09), (0, 0, .5), P['p_' + col], .04, 4), rbox('back', (.62, .08, .62), (0, .3, .66), P['p_' + col], .035, 4, rot=(-.16, 0, 0))]
    for sx in (-1, 1):
        for sy in (-1, 1): o.append(cyl('leg', .022, .52, (sx * .26, sy * .23, 0), P['dark'], 14))
    return parent(o, (x, y, 0), (0, 0, rot))

def strip(P):
    """The ticket: one endless sheet that starts in the printer and becomes the way out."""
    W = .62; ctl = [(1.05, 21.15, 1.12), (1.05, 20.62, 1.13), (1.05, 20.3, .92), (1.02, 20.05, .4), (.9, 19.6, .045), (.1, 18.4, .035), (-1.9, 18.0, .035), (-3.5, 19.8, .035), (-3.2, 23, .035), (-.6, 26, .035), (2.2, 29.6, .035), (2.6, 34, .035), (.4, 38.6, .035), (-1.8, 43, .035), (-1.6, 48.5, .035), (.2, 54, .035), (.2, 60, .035), (0, 66, .035)]
    # Catmull-Rom
    P3 = [Vector(c) for c in ctl]; pts = []
    for i in range(len(P3) - 1):
        a, b, c, d = P3[max(0, i - 1)], P3[i], P3[i + 1], P3[min(len(P3) - 1, i + 2)]; n = max(6, int((c - b).length / .28))
        for k in range(n): t = k / n; pts.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    pts.append(P3[-1]); V, F, S = [], [], []; L = [0]
    for i in range(1, len(pts)): L.append(L[-1] + (pts[i] - pts[i - 1]).length)
    side = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]); t.z = 0; s = Vector((t.y, -t.x, 0)).normalized() if t.length > 1e-4 else Vector((1, 0, 0)); g = 1 + .9 * min(1, max(0, (L[i] - 6) / 30)); side.append(s * W * g)
        V += [p - s * W * g, p + s * W * g]
    for i in range(len(pts) - 1): F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    for i in range(0, len(F), 14): q = F[i:i + 14]; lo = min(min(f) for f in q); hi = max(max(f) for f in q); S.append(mesh_obj('paper', V[lo:hi + 1], [tuple(k - lo for k in f) for f in q], P['paper'], True))
    rng = np.random.default_rng(4); d = .0; IV, IF = [], []
    def at(l, u):
        i = min(max(int(np.searchsorted(L, l)) - 1, 0), len(pts) - 2); f = (l - L[i]) / max(1e-6, L[i + 1] - L[i]); return pts[i].lerp(pts[i + 1], f) + side[i].lerp(side[i + 1], f) * u + Vector((0, 0, .012))
    l = 3.2
    while l < L[-1] - 1:
        g = 1 + .9 * min(1, max(0, (l - 6) / 30)); u0 = -.78; n = rng.integers(1, 4)
        for w in range(n):
            u1 = min(.8, u0 + rng.uniform(.25, .7)); 
            if u1 - u0 > .12: k = len(IV); IV += [at(l, u0), at(l, u1), at(l + .085 * g, u1), at(l + .085 * g, u0)]; IF.append((k, k + 1, k + 2, k + 3))
            u0 = u1 + .1
        l += .24 * g * (2.6 if rng.random() < .14 else 1)
    S.append(mesh_obj('print', IV, IF, P['ink'])); return S

def build():
    P = pal(); S = []; dx, dy = 2.0, 21.4
    top = [rbox('top', (3.5, 1.5, .09), (0, 0, 1.0), P['wood'], .03), rbox('dr', (.95, 1.3, .8), (1.12, 0, .2), P['wood'], .035)] + [box('drf', (.8, .02, .2), (1.12, -.66, .28 + i * .25), P['cream']) for i in range(3)] + [sphere('kn', .03, (1.12, -.68, .38 + i * .25), P['yellow'], 16, 12) for i in range(3)]
    top += [cyl('lg', .045, 1.0, (-1.6, -.6, 0), P['dark'], 10), cyl('lg', .045, 1.0, (-1.6, .6, 0), P['dark'], 10), cyl('lg', .045, .25, (.75, -.55, 0), P['dark'], 10), cyl('lg', .045, .25, (1.5, .55, 0), P['dark'], 10), cyl('lg', .045, .25, (1.5, -.55, 0), P['dark'], 10)]
    top += [rbox('prn', (1.42, .72, .4), (-.95, .2, 1.09), P['cream'], .07), box('slot', (1.26, .05, .05), (-.95, -.17, 1.12), P['dark']), cyl('btn', .05, .03, (-.4, .0, 1.49), P['coral'], 12), cyl('btn', .05, .03, (-.55, .0, 1.49), P['leaf'], 12)]
    top += [rbox('ph', (.46, .38, .17), (.35, -.12, 1.09), P['red'], .06), rbox('hs', (.62, .12, .1), (.35, -.02, 1.3), P['red'], .05), cyl('dial', .12, .04, (.35, -.2, 1.235), P['white'], 24, rot=(.4, 0, 0))]
    top += [cyl('mug', .075, .15, (-.02, -.42, 1.09), P['white'], 32)]
    S += parent(top, (dx, dy, 0), (0, 0, 0)); S += chair(P, dx - .2, dy + 1.35, 0, 'blue') + chair(P, dx - .3, dy - 2.5, math.radians(197), 'coral')
    S = dens(S, 1.7); st = strip(P); dens(st, 1.0)
    rg = ring('ring', 9.2, .85, 2.2, (0, EX[1], 8.3), P['ringw'], 192); dens(rg, .5)
    S += st + [rg]
    # a desk lamp the size of a tree
    B, K, E, H = (6.9, 24.6, .0), (7.6, 25.0, 4.3), (4.6, 23.6, 7.7), (2.5, 21.9, 6.6)
    G = [lathe('base', [(1.35, 0), (1.35, .16)] + curve_prof([(1.35, .18), (1.3, .26), (1.1, .34), (.55, .4), (.2, .42)], 5), P['blue'], B, 112), tube('a1', [(B[0], B[1], .3), K], .13, P['blue'], 24, smooth_curve=False), tube('a2', [K, E], .13, P['blue'], 24, smooth_curve=False), tube('a3', [E, H], .1, P['blue'], 20, smooth_curve=False), sphere('j1', .27, K, P['yellow'], 44, 28), sphere('j2', .27, E, P['yellow'], 44, 28)]
    G += [lathe('shade', curve_prof([(1.5, -1.35), (1.36, -.85), (.98, -.32), (.56, -.02), (.4, .22), (.18, .4)], 5), P['blue'], H, 80, rot=(math.radians(8), math.radians(14), 0), caps=False), lathe('shadein', curve_prof([(1.47, -1.34), (1.32, -.84), (.94, -.33), (.5, -.04), (.1, .1)], 5), P['white'], H, 80, rot=(math.radians(8), math.radians(14), 0), caps=False), sphere('bulb', .4, (H[0] - .12, H[1] + .1, H[2] - .72), P['glow'], 24, 16)]
    S += dens(G, .9)
    # telephone line that goes on forever
    for i in range(7): S += dens([cyl('pole', .07, 6.2, (13 + i * 1.2, 14 + i * 13, 0), P['dark'], 14), box('arm', (1.5, .08, .08), (13 + i * 1.2, 14 + i * 13, 5.7), P['dark'])], .7)
    for sx in (-.65, .65):
        for i in range(-1, 6): a = (13 + i * 1.2 + sx, 14 + i * 13, 5.85); b = (13 + (i + 1) * 1.2 + sx, 14 + (i + 1) * 13, 5.85); S += dens([tube('wire', [tuple(a[k] + (b[k] - a[k]) * t - (4 * .7 * t * (1 - t) if k == 2 else 0) for k in range(3)) for t in [j / 6 for j in range(7)]], .016, P['dark'], 4)], .5)
    return P, S

def light():
    sky([(-1, '#0d1748'), (-.02, '#4a74e0'), (0, '#8fb2ff'), (.06, '#5c86ea'), (.2, '#2f55cc'), (.5, '#1a3399'), (1, '#0e1d62')], .85)
    l = bpy.data.lights.new('Spot', 'SPOT'); l.color = srgb('#ffc27a'); l.energy = 9000; l.spot_size = math.radians(118); l.spot_blend = .55; l.shadow_soft_size = .38
    o = link(bpy.data.objects.new('Spot', l)); o.location = (2.3, 21.9, 5.6); o.rotation_euler = (Vector((2.3, 21.9, 5.6)) - Vector((1.5, 21.2, 0))).to_track_quat('Z', 'Y').to_euler()
    m = mat('dawn', emit='#ffb98a', strength=1.5); poly('dawn', arc(0, 0, 9.25, 0, 360, 96)[:-1], [], .02, m, (0, EX[1] + 1.0, 8.3))

if __name__ == '__main__':
    reset(24, 4); P, S = build(); light(); floor(mat('salt', '#dfe3f4', rough=.14))
    camera((-1.5, 9.5, 3.4), (.6, 26, 2.6), 46, 960, 540); shot(f'{OUT}/prev_s6.png', 24)
