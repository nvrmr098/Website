import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
GR, FZ, TR, CZ = 1.75, -.62, 7.4, 3.35            # globe radius, floor height inside, carousel radius, globe centre height
NAMES = ['subs', 'tree', 'bell', 'siege', 'court', 'rail']
FLOORC = ['#ff6b4d', '#1f9e8f', '#fbfaf5', '#e9b949', '#f3b6c4', '#2f7d5a']
SKYC = [('#ffb37a', '#3a2a7a'), ('#ffe9a8', '#ff9a5a'), ('#d8f0ff', '#2d8ff0'), ('#ffd9a0', '#e2543a'), ('#ffe3ea', '#8a6be0'), ('#ffe0a0', '#2f8f9f')]

def pal():
    return dict(white=mat('white', '#f4f3f8', cls=PLASTIC), stone=mat('stone', '#f4f3f8', cls=STONE), dark=mat('dark', '#1c1b2e'), coral=mat('coral', '#ff4f38'), blue=mat('blue', '#2748e6'), yellow=mat('yellow', '#ffb81c'), teal=mat('teal', '#0f8f8c'), leaf=mat('leaf', '#2fa35a', cls=LEAF), red=mat('red', '#e3281c'), wood=mat('wood', '#8a4f34', cls=WOOD), steel=mat('steel', '#a9b0c4', cls=BRASS), rose=mat('rose', '#f7a6b4', cls=PLASTER), skin=mat('skin', '#b0683f', cls=PLASTIC), grey=mat('grey', '#6d7390'), sand=mat('sand', '#e9c98a'))

def person(P, x, y, z, col='coral', s=.3):
    return parent([cyl('legs', .15, .85, (0, 0, 0), P['dark'], 10, .17), cyl('body', .2, .7, (0, 0, .82), P[col], 12, .13), sphere('head', .15, (0, 0, 1.68), P['skin'], 12, 8)], (0, 0, 0)) and None

def folk(P, x, y, z, col, s):
    o = [cyl('legs', .15 * s, .85 * s, (x, y, z), P['dark'], 18, .17 * s), cyl('body', .2 * s, .7 * s, (x, y, z + .82 * s), P[col], 20, .13 * s), sphere('head', .15 * s, (x, y, z + 1.68 * s), P['skin'], 20, 14)]
    return o

def subs(P):
    z = FZ; o = []; g = mat('scr', emit='#26306e', strength=1.0)
    o += [rbox('phone', (2.05, .12, 1.08), (0, .55, z + .5), P['dark'], .09, 4), box('screen', (1.88, .01, .92), (0, .485, z + .58), g), sphere('sunny', .2, (0, .0, 0), mat('sb', emit='#ffb36b', strength=1.5), 24, 14, (1, .02, 1))]
    o[-1].location = (.0, .478, z + 1.17)
    o += [poly('dune', [(-.94, 0), (.94, 0), (.94, .3), (.4, .42), (-.2, .3), (-.94, .46)], [], .004, mat('dn', emit='#ff5a4a', strength=.95), (0, .472, z + .58))]
    o += [box('bar', (1.36, .006, .2), (0, .464, z + .66), P['dark']), text('t1', 'Good morning', .17, .006, mat('tx', emit='#ffffff', strength=1.5), (0, .455, z + .71))]
    for sx in (-.7, .7): o.append(cyl('post', .035, .55, (sx, .56, z), P['dark'], 10))
    for j in range(3):
        for i in range(-2 + (j > 1), 3 - (j > 1)):
            x, y = i * .34, -.05 - j * .3; o += [box('se', (.17, .15, .025), (x, y, z + .14), P[['yellow', 'white', 'blue'][j]]), box('ba', (.17, .02, .17), (x, y - .07, z + .15), P[['yellow', 'white', 'blue'][j]]), cyl('sl', .012, .14, (x, y, z), P['dark'], 6)]
    o += folk(P, -.36, -.36, z + .0, 'white', .27) + folk(P, .34, -.05, z, 'blue', .27)
    return o

def tree(P):
    z = FZ; o = []; rng = np.random.default_rng(5); leaves = []
    def br(p, d, L, r, k, code):
        q = p + d * L; o.append(tube('br', [tuple(p), tuple(p.lerp(q, .5) + Vector((0, .02, 0))), tuple(q)], r, P['wood'], 8))
        if k == 0: leaves.append((q, code)); return
        sp = [.62, .5, .42][3 - k] if k <= 3 else .6
        for s in (-1, 1):
            a = math.atan2(d.x, d.z) + s * sp; br(q, Vector((math.sin(a), .12 * s * (1 if k % 2 else -1), math.cos(a))).normalized(), L * .74, r * .66, k - 1, code * 2 + (s > 0))
    br(Vector((0, .15, z)), Vector((0, 0, 1)), .55, .085, 3, 1)
    yes = {8, 9, 11, 14}
    for q, c in leaves: o.append(sphere('leaf', .17, tuple(q + Vector((0, 0, .07))), P['leaf' if c in yes else 'red'], 32, 22))
    # shopping cart
    x, y, s = -.62, -.62, 1.0; c = []
    for i in range(7): t = i / 6; c.append(tube('w', [(-.26 + .52 * t, -.15, .2), (-.3 + .62 * t, -.18, .46)], .009, P['steel'], 4, smooth_curve=False)); c.append(tube('w', [(-.26 + .52 * t, .15, .2), (-.3 + .62 * t, .18, .46)], .009, P['steel'], 4, smooth_curve=False))
    for zz, e in ((.2, 0), (.33, .5), (.46, 1)): a, b, w = -.26 - .04 * e, .26 + .06 * e, .15 + .03 * e; c.append(tube('r', [(a, -w, zz), (b, -w, zz), (b, w, zz), (a, w, zz)], .012, P['steel'], 5, True, False))
    c += [box('cb', (.5, .3, .02), (0, 0, .19), P['steel']), tube('hd', [(-.3, -.18, .46), (-.42, -.18, .55), (-.42, .18, .55), (-.3, .18, .46)], .02, P['coral'], 6, smooth_curve=False), tube('ch', [(-.26, 0, .2), (-.28, 0, .08), (.24, 0, .08)], .014, P['steel'], 5)]
    for sx in (-.24, .22):
        for sy in (-.12, .12): c.append(cyl('wh', .045, .03, (sx, sy + .015, .045), P['dark'], 14, rot=(math.pi / 2, 0, 0)))
    c += [rbox('p1', (.2, .2, .24), (-.05, 0, .22), P['yellow'], .02), rbox('p2', (.16, .18, .16), (.15, .02, .22), P['blue'], .02), sphere('p3', .08, (-.02, .03, .53), P['coral'], 14, 10)]
    o += parent(c, (x + .1, y, z), (0, 0, .35)) + folk(P, .62, -.55, z, 'yellow', .3)
    return o

def bell(P):
    z = FZ; o = []; n = 11; cols = ['blue', 'blue', 'teal', 'teal', 'yellow', 'coral', 'yellow', 'teal', 'teal', 'blue', 'blue']
    for i in range(n):
        x = (i - 5) * .215; h = .07 + 1.18 * math.exp(-((i - 5) / 2.35) ** 2); o.append(rbox('bar', (.195, .42, h), (x, .3, z), P[cols[i]], .02, 2))
    pts = [((i / 40 - .5) * 2.7, .3, z + .12 + 1.2 * math.exp(-(((i / 40 - .5) * 2.7 / .215) / 2.35) ** 2)) for i in range(41)]
    o.append(tube('curve', pts, .022, P['dark'], 8))
    o += [cyl('fp', .012, .42, (0, .3, z + 1.25), P['dark'], 6), box('fl', (.22, .012, .13), (.115, .3, z + 1.52), P['coral'])]
    o += folk(P, -.215, .3, z + .07 + 1.18 * math.exp(-(1 / 2.35) ** 2), 'white', .22) + folk(P, -.645, .3, z + .07 + 1.18 * math.exp(-(3 / 2.35) ** 2), 'coral', .22)
    # magnifier
    o += parent([ring('mg', .27, .04, .05, (0, 0, .62), P['dark'], 48), cyl('mh', .035, .36, (0, .025, 0), P['wood'], 12)], (.72, -.55, z), (0, .5, 0))
    return o

def siege(P):
    z = FZ; o = []
    def tower(x, y, s, col, lv):
        q = [cyl('tw', .24 * s, .62 * s, (0, 0, 0), P['white'], 24, .2 * s), cyl('tb', .27 * s, .1 * s, (0, 0, 0), P[col], 24), cyl('tt', .27 * s, .12 * s, (0, 0, .62 * s), P[col], 24)]
        for i in range(8): a = i * math.pi / 4; q.append(box('m', (.09 * s, .06 * s, .1 * s), (.23 * s * math.cos(a), .23 * s * math.sin(a), .74 * s), P[col], (0, 0, a + math.pi / 2)))
        if lv: q += [cyl('t2', .13 * s, .34 * s, (0, 0, .74 * s), P['white'], 18), cyl('rf', .2 * s, .28 * s, (0, 0, 1.08 * s), P[col], 20, .005)]
        q += [poly('dr', arched(-.055 * s, 0, .055 * s, .2 * s), [], .03, P['dark'], (0, -.245 * s, 0))]
        return parent(q, (x, y, z))
    o += tower(-.78, .1, 1.05, 'blue', 1) + tower(.8, .3, 1.0, 'red', 1) + tower(.1, .75, .8, 'grey', 0) + tower(-.02, -.72, .72, 'blue', 0)
    def route(a, b, col, n=9):
        r = []; A, B = Vector((*a, z)), Vector((*b, z))
        for i in range(n): t = (i + .5) / n; p = A.lerp(B, t); r += [cyl('s', .035, .1, (p.x, p.y, z), P[col], 10, .012), sphere('sh', .03, (p.x, p.y, z + .12), P[col], 8, 6)]
        r.append(tube('rt', [tuple(A + Vector((0, 0, .012))), tuple(B + Vector((0, 0, .012)))], .03, P[col], 5, smooth_curve=False)); return r
    o += route((-.52, .14), (.54, .28), 'blue', 8) + route((-.1, -.5), (.04, .52), 'blue', 7) + route((.62, .48), (.3, .68), 'red', 3)
    for x, y in ((-.3, .95), (1.15, -.35), (-1.1, -.45), (.62, -.75)): o += [cyl('tk', .025, .1, (x, y, z), P['wood'], 6), cyl('tc', .11, .34, (x, y, z + .1), P['leaf'], 12, .005)]
    return o

def court(P):
    z = FZ; o = [rbox('win', (2.1, .1, 1.42), (0, .62, z + .12), P['white'], .05, 3), box('bar', (2.1, .02, .17), (0, .56, z + 1.33), P['dark'])] + [cyl('dot', .035, .02, (-.92 + i * .12, .555, z + 1.415), P[['coral', 'yellow', 'leaf'][i]], 16, rot=(math.pi / 2, 0, 0)) for i in range(3)]
    o += [rbox('url', (1.2, .02, .09), (.12, .553, z + 1.37), P['white'], .008, 2)]
    for i in range(4): o.append(box('st', (1.62 - i * .1, .95 - i * .16, .06), (0, .12 + i * .04, z + i * .06), P['white']))
    for i in range(5): x = (i - 2) * .29; o += [cyl('co', .065, .56, (x, -.02, z + .24), P['white'], 20, .055), box('cb', (.17, .17, .04), (x, -.02, z + .24), P['white']), box('ct', (.17, .17, .04), (x, -.02, z + .78), P['white'])]
    o += [box('ar', (1.44, .5, .09), (0, .16, z + .82), P['white']), poly('pd', [(-.78, 0), (.78, 0), (0, .3)], [], .5, P['white'], (0, -.09, z + .91)), poly('pi', [(-.56, .05), (.56, .05), (0, .235)], [], .02, P['blue'], (0, -.1, z + .91)), box('dr', (.26, .02, .46), (0, .38, z + .24), P['blue']), box('wall', (1.3, .1, .56), (0, .44, z + .24), P['rose'])]
    o += [sphere('ball', .06, (0, -.12, z + 1.02), P['yellow'], 14, 10)] + folk(P, .5, -.72, z, 'blue', .28) + folk(P, -.62, -.6, z, 'coral', .28)
    # cursor
    s = .034; pts = [(0, 0), (0, -16), (3.7, -12.6), (6.1, -18.2), (8.7, -17.1), (6.3, -11.6), (11.4, -11.6)]
    o += [poly('cur', [(a * s, b * s) for a, b in pts], [], .05, P['dark'], (.55, -.3, z + 1.05))]
    return o

def rail(P):
    z = FZ; o = []; R = 1.05
    for dr in (-.06, .06): o.append(tube('rl', [((R + dr) * math.cos(a), (R + dr) * math.sin(a), z + .055) for a in [2 * math.pi * i / 48 for i in range(48)]], .013, P['steel'], 5, True))
    for i in range(44): a = 2 * math.pi * i / 44; o.append(box('sl', (.24, .045, .03), (R * math.cos(a), R * math.sin(a), z), P['wood'], (0, 0, a)))
    # signal box
    o += [rbox('sb', (.52, .4, .42), (0, .1, z), P['coral'], .015, 2), box('sbw', (.6, .48, .26), (0, .1, z + .42), P['white']), box('sbg', (.56, .02, .17), (0, -.145, z + .47), P['blue']), box('rf', (.72, .6, .05), (0, .1, z + .68), P['dark']), cyl('ch', .035, .2, (.18, .22, z + .7), P['dark'], 10)]
    for i in range(6): o.append(box('sp', (.16, .06, .022), (.36, -.08 + i * .06, z + i * .07), P['white']))
    for x, y, c in ((-.55, -.42, 'red'), (.58, -.5, 'leaf')): o += [cyl('sg', .016, .72, (x, y, z), P['dark'], 8), rbox('sgb', (.12, .06, .24), (x, y, z + .62), P['dark'], .02, 2), sphere('l', .036, (x, y - .035, z + (.8 if c == 'red' else .69)), mat('L' + c, emit='#ff3b2a' if c == 'red' else '#3dff9a', strength=3), 12, 8)]
    for x, y, s in ((-.35, .62, 1), (.45, .6, .8), (-.6, .25, .7)): o += [cyl('tk', .025, .1, (x, y, z), P['wood'], 6), cyl('tc', .14 * s, .46 * s, (x, y, z + .1), P['leaf'], 12, .005)]
    o += folk(P, .1, -.55, z, 'yellow', .26)
    return o

def train(P):
    """Three cars, each placed on the ring at run time (origin = car centre on the rail)."""
    o = []
    for k in range(3):
        c = [rbox('car', (.21, .4, .2), (0, 0, .07), P['yellow' if k else 'red'], .035, 3), box('cw', (.215, .3, .07), (0, 0, .17), P['dark']), rbox('crf', (.17, .36, .03), (0, 0, .265), P['white'], .01, 2)]
        for sy in (-.12, .12): c.append(cyl('ww', .04, .2, (-.1, sy, .04), P['dark'], 12, rot=(0, math.pi / 2, 0)))
        o.append(c)
    return o

def globes(P):
    """Exploded layout: globe i sits at x = 12 i, centre at the origin of its part."""
    O, PIV = [], {}
    for i, (nm, fn) in enumerate(zip(NAMES, (subs, tree, bell, siege, court, rail))):
        o = fn(P); r = math.sqrt(GR * GR - FZ * FZ) - .06
        o += [cyl('fl', r, .1, (0, 0, FZ - .1), mat('fl%d' % i, FLOORC[i], cls=FABRIC), 96), dens(lathe('bowl', curve_prof([(.62, -GR * .985), (1.05, -1.43), (1.42, -1.08), (r + .005, FZ - .16)], 6) + [(r + .02, FZ - .1), (r + .02, FZ - .02)], P['white'], (0, 0, 0), 96), .8), dens(lathe('collar', [(.95, -1.86), (.95, -1.76)] + curve_prof([(.95, -1.74), (.9, -1.68), (.74, -1.62), (.66, -1.56)], 4), mat('fl%d' % i), (0, 0, 0), 56), .8)]
        parent(o, (12 * i, 0, 0)); tag(o, 'g%d' % i); PIV['g%d' % i] = (12 * i, 0, 0); O += o
    for k, c in enumerate(train(P)): parent(c, (12 * 5 + (k - 1) * .7, 40, 0)); tag(c, 'car%d' % k); PIV['car%d' % k] = (12 * 5 + (k - 1) * .7, 40, 0); O += c
    return O, PIV

def glow():
    """Every globe gets light from its own little sky behind and soft daylight from the front."""
    for i in range(6):
        for (z0, z1, c, s) in ((-.6, .3, SKYC[i][0], .75), (.3, 1.75, SKYC[i][1], .8)):
            V, F = [], []; N, K = 24, 6
            for a in range(K + 1):
                zz = z0 + (z1 - z0) * a / K; r = math.sqrt(max(0, GR * GR - zz * zz)) * .995
                for b in range(N + 1): t = math.pi * b / N; V.append((12 * i + r * math.cos(t), r * math.sin(t), zz))
            for a in range(K):
                for b in range(N): q = a * (N + 1) + b; F.append((q, q + 1, q + N + 2, q + N + 1))
            mesh_obj('sky', V, F, mat('sk%d%s' % (i, z0), emit=c, strength=s))

if __name__ == '__main__':
    reset(20, 4); P = pal(); O, PIV = globes(P); glow()
    sky([(-1, '#d8d6e4'), (1, '#ffffff')], .55); sun((-.5, -.8, .9), '#fff4e4', 2.6, 6)
    s = bpy.context.scene
    from PIL import Image
    im = Image.new('RGB', (1200, 800))
    for i in range(6):
        for o in list(bpy.data.objects):
            if o.type == 'CAMERA': bpy.data.objects.remove(o)
        camera((12 * i, -8.2, .75), (12 * i, 0, -.08), 30, 400, 400); shot(f'{OUT}/_g{i}.png', 20); im.paste(Image.open(f'{OUT}/_g{i}.png'), (400 * (i % 3), 400 * (i // 3)))
    im.save(f'{OUT}/prev_s5.png')
