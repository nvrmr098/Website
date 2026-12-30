import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

H = 13.0; D = 4.2

def M_(maru='#f3eef0'):
    P = dict(
        wall=mat('wall', '#f3eef0', cls=PLASTER), wall2=mat('wall2', maru, cls=PLASTER), inner=mat('inner', '#e9dfe4', cls=PLASTER), glow=mat('glow', emit='#ffb45e', strength=1.7),
        coral=mat('coral', '#ff5a3c'), blue=mat('blue', '#1f3fd6'), sun_=mat('yellow', '#ffb81c'), frame=mat('frame', '#fbf4ef'), step=mat('step', '#d9cfd4', cls=STONE),
        teal=mat('teal', '#0f8f8c'), dark=mat('dark', '#1b1a2b'), rose=mat('rose', '#f7a6b4'), wood=mat('wood', '#b0683f', cls=WOOD), leaf=mat('leaf', '#2f7d4f', cls=LEAF), brass=mat('brass', '#ffb81c', cls=BRASS),
        g_blue=mat('g_blue', '#1f3fd6', cls=GLASS), g_teal=mat('g_teal', '#0f8f8c', cls=GLASS), g_rose=mat('g_rose', '#f7a6b4', cls=GLASS), water=mat('water', '#1b49d8', cls=GLASS), skin=mat('skin', '#b0683f', cls=PLASTIC),
        f_coral=mat('f_coral', '#ff5a3c', cls=FABRIC), f_wall=mat('f_wall', '#f3eef0', cls=FABRIC), f_blue=mat('f_blue', '#1f3fd6', cls=FABRIC), f_sun_=mat('f_sun', '#ffb81c', cls=FABRIC), f_rose=mat('f_rose', '#f7a6b4', cls=FABRIC), f_teal=mat('f_teal', '#0f8f8c', cls=FABRIC), f_dark=mat('f_dark', '#1b1a2b', cls=FABRIC))
    return P

def door(P, x, z, w, h, col, depth=.55, arch=True):
    """Returns (hole outline, list of panel objects)"""
    hole = arched(x, z, x + w, z + h) if arch else rect(x, z, x + w, z + h)
    pan = poly('panel', hole, [], .2, P[col], (0, depth, 0)); b = .09
    inn = arched(x + b, z, x + w - b, z + h - b) if arch else rect(x + b, z, x + w - b, z + h - b)
    fr = poly('dframe', hole, [inn], .14, P['frame'], (0, depth - .1, 0))
    knob = sphere('knob', .07, (x + w * .78, depth - .05, z + h * .45), P['brass'], 20, 12)
    o = [pan, fr, knob, rbox('sill', (w + .34, .5, .11), (x + w / 2, -.12, z), P['step'], .025, 2)]
    for k in range(1, 5): o.append(box('plank', (.018, .02, h * (.94 if k in (2, 3) else .84) - b), (x + w * k / 5, depth - .004, z + .02), P['dark']))
    return hole, o

def window(P, x, z, w, h, col='blue', depth=.6, arch=False):
    hole = arched(x, z, x + w, z + h) if arch else rect(x, z, x + w, z + h)
    g = P.get('g_' + col, P[col]); b = .075; inn = arched(x + b, z + b, x + w - b, z + h - b) if arch else rect(x + b, z + b, x + w - b, z + h - b)
    o = [poly('win', hole, [], .2, g, (0, depth, 0)), poly('wframe', hole, [inn], .12, P['frame'], (0, depth - .1, 0)), box('mull', (.05, .07, h - .1), (x + w / 2, depth - .035, z + .05), P['frame']), box('mull', (w - .1, .07, .05), (x + w / 2, depth - .035, z + h * .56), P['frame'])]
    o.append(rbox('sill', (w + .26, .34, .09), (x + w / 2, .05, z - .09), P['inner'], .02, 2)); return hole, o

def stairs_profile(x0, z0, x1, z1, n):
    """stepped line from (x0,z0) to (x1,z1)"""
    pts = [(x0, z0)]
    dx, dz = (x1 - x0) / n, (z1 - z0) / n
    for i in range(n):
        pts.append((x0 + dx * (i + 1), z0 + dz * i)); pts.append((x0 + dx * (i + 1), z0 + dz * (i + 1)))
    return pts

def rack(P, loc, w=.8, d=.9, h=1.9):
    o = [box('rack', (w, d, h), loc, P['dark'])]
    return o

WALL = ['wall']
def letter(P, outline, cuts, extra=()):
    holes = [c[0] for c in cuts]; objs = [p for c in cuts for p in c[1]]
    objs.append(poly('letter', outline, holes, D, P[WALL[0]], bevel=.045))
    return objs + list(extra)

def letters(P):
    L = {}
    S = 2.5
    # N: two towers joined by a flight of stairs
    w = 8.2
    top = stairs_profile(S, H, w - S, 5.4, 11)
    out = [(0, 0), (S, 0), (S, 7.2), (w - S, 0), (w, 0), (w, H), (w - S, H)] + [(w - S, 5.4)] + top[::-1][1:] + [(0, H)]
    ex = [cyl('pole', .05, 3.2, (w - 1.2, 2, H), P['dark'], 16), tag(box('flag', (1.5, .05, .8), (w - .42, 2, H + 2.3), P['f_coral']), 'flag')]
    L['N'] = (w, letter(P, out, [door(P, .7, 0, 1.15, 2.6, 'coral'), window(P, .8, 5.2, .9, 1.3, 'glow'), window(P, .8, 8.6, .9, 1.3), window(P, w - 1.7, 8.2, .9, 1.3, 'blue'), window(P, w - 1.7, 3.6, .9, 1.3, 'blue')], ex))
    # E: a tower with three floors, racks live on the terraces
    w = 6.2
    out = [(0, 0), (w, 0), (w, 2.7), (S, 2.7), (S, 5.2), (w - .4, 5.2), (w - .4, 7.6), (S, 7.6), (S, 10.3), (w, 10.3), (w, H), (0, H)]
    ex = []
    for i in range(3): ex += rack(P, (S + .75 + i * 1.02, 1.6, 2.7)) + rack(P, (S + .75 + i * 1.02, 1.6, 7.6))
    ex += [box('ac', (1.2, 1, .7), (1.3, 1.8, H), P['inner']), box('ac2', (.9, 1, .9), (4.6, 2.2, H), P['inner'])]
    L['E'] = (w, letter(P, out, [window(P, .75, 3.6, .9, 1.3), window(P, .75, 6.6, .9, 1.3, 'glow'), window(P, .75, 9.6, .9, 1.3), door(P, .7, 0, 1.1, 2.3, 'teal')], ex))
    # V: a valley holding a ball
    w = 8.4; c = w / 2
    out = [(c - 1.45, 0), (c + 1.45, 0), (w, H), (w - S - .1, H), (c, 4.6), (S + .1, H), (0, H)]
    ex = [tag(sphere('ball', 1.75, (c, D / 2, 10.1), P['coral'], 72, 44), 'ball')]
    L['V'] = (w, letter(P, out, [window(P, c - .45, 1.3, .9, 1.5, 'blue', arch=True)], ex))
    # I: a watch tower
    w = 2.9
    ex = [cyl('mast', .06, 3.4, (1.45, 2, H), P['dark'], 16), sphere('beacon', .22, (1.45, 2, H + 3.5), P['coral'], 28, 18)]
    for i in range(24): ex.append(box('rung', (.5, .05, .05), (2.2, -.16, .5 + i * .5), P['dark']))
    ex += [box('rail', (.05, .05, 12.4), (1.95, -.16, .3), P['dark']), box('rail', (.05, .05, 12.4), (2.45, -.16, .3), P['dark'])]
    L['I'] = (w, letter(P, rect(0, 0, w, H), [door(P, .5, 0, 1.1, 2.5, 'blue'), window(P, .6, 5.0, .8, 1.2, 'rose'), window(P, .6, 7.7, .8, 1.2, 'rose'), window(P, .6, 10.4, .8, 1.2, 'rose')], ex))
    # L: a tower with a swimming pool
    w = 6.4
    ex = [box('pool', (3.3, D - .7, .12), ((S + w) / 2, D / 2, 2.72), P['water'])]
    ex += [box('rim', (3.7, .25, .3), ((S + w) / 2, .15, 2.7), P['wall']), box('rim', (.25, D, .3), (w - .12, D / 2, 2.7), P['wall'])]
    ex += [cyl('umb', 1.05, .55, (w - 1.2, 1.0, 4.9), P['f_coral'], 16, 0.03, smooth=False), cyl('umbp', .05, 2.2, (w - 1.2, 1.0, 2.8), P['frame'], 14)]
    L['L'] = (w, letter(P, [(0, 0), (w, 0), (w, 2.7), (S, 2.7), (S, H), (0, H)], [door(P, 3.4, 0, 1.1, 2.1, 'coral'), window(P, .8, 9.6, .9, 1.3), window(P, .8, 6.6, .9, 1.3), window(P, .8, 3.6, .9, 1.3)], ex))
    WALL[0] = 'wall2'
    # M: double arch
    S2 = 2.15; w = 10.4; r = (w + S2) / 4; hc = H - r; ri = r - S2
    a1 = arc(r, hc, r, 180, 0, 28); a2 = arc(w - r, hc, r, 180, 0, 28)
    zx = hc + math.sqrt(max(0, r * r - (w / 2 - r) ** 2))
    left = [p for p in a1 if p[0] < w / 2 - .01]; right = [p for p in a2 if p[0] > w / 2 + .01]
    out = [(0, 0), (S2, 0)] + arc(r, hc, ri, 180, 0, 20) + [(r + ri, 0), (w - r - ri, 0)] + arc(w - r, hc, ri, 180, 0, 20) + [(w - S2, 0), (w, 0)] + right[::-1] + [(w / 2, zx)] + left[::-1]
    ex = [box('bench', (1.6, .5, .45), (r, 1.4, 0), P['wood'])]
    L['M'] = (w, letter(P, out, [window(P, .6, 5.0, .9, 1.4, 'glow', arch=True), window(P, w / 2 - .45, 3.4, .9, 1.4, 'blue', arch=True), door(P, w - 1.65, 0, 1.1, 2.5, 'sun_')], ex))
    # A: round arch
    w = 7.6; r = w / 2; hc = H - r; ri = r - 2.15
    out = [(0, 0), (2.15, 0)] + arc(r, 2.7, ri, 180, 0, 16) + [(w - 2.15, 0), (w, 0)] + arc(r, hc, r, 0, 180, 40)
    hole = [(r - ri, 6.6), (r + ri, 6.6)] + arc(r, hc, ri, 0, 180, 24)
    ex = [sphere('lampA', .55, (r, 1.6, 10.0), P['sun_'], 44, 28), cyl('wireA', .03, .6, (r, 1.6, 10.5), P['dark'], 6)]
    L['A'] = (w, letter(P, out, [(hole, []), window(P, .6, 4.2, .85, 1.3, 'teal', arch=True), window(P, w - 1.45, 4.2, .85, 1.3, 'teal', arch=True)], ex))
    # R: a round window and a stair for a leg
    w = 7.4; rb = 3.35; cx = w - .3 - rb; cz = H - rb
    leg = stairs_profile(4.6, H - 2 * rb, w, 0, 13)
    out = [(0, 0), (2.35, 0), (2.35, 5.0)] + [(w - 2.5, 0), (w, 0)] + leg[::-1][1:] + arc(cx, cz, rb, -78, 90, 30) + [(0, H)]
    hole = arc(cx - .15, cz, 1.35, 0, 360, 40)[:-1]
    ex = [sphere('eye', .75, (cx - .15, 1.7, cz - .6), P['blue'], 48, 30)]
    L['R'] = (w, letter(P, out, [(hole, []), door(P, .6, 0, 1.15, 2.6, 'blue'), window(P, .75, 5.6, .85, 1.3, 'glow')], ex))
    # U: a harbour basin
    w = 7.6; r = w / 2; ri = r - 2.15
    out = arc(r, r, r, 180, 360, 40) + [(w, H), (w - 2.15, H)] + arc(r, r, ri, 0, -180, 24) + [(2.15, H), (0, H)]
    ex = [box('water', (2 * ri - .02, D - .5, 7.2), (r, D / 2, r - 1.2), P['water'])]
    hz = r - 1.2 + 7.2
    ex += tag([poly('hull', [(-1.05, .55), (-.75, 0), (.75, 0), (1.05, .55)], [], .7, P['coral'], (r, 1.2, hz - .12)), poly('sail', [(.06, .7), (.95, .7), (.06, 2.7)], [], .04, P['f_wall'], (r, 1.5, hz)), poly('sail2', [(-.06, .8), (-.75, .8), (-.06, 2.3)], [], .04, P['f_rose'], (r, 1.5, hz)), cyl('mast2', .035, 2.7, (r, 1.52, hz + .2), P['wood'], 6)], 'boat')
    L['U'] = (w, letter(P, out, [window(P, .6, 7.6, .85, 1.3, 'rose', arch=True), window(P, w - 1.45, 9.4, .85, 1.3, 'rose', arch=True)], ex))
    return L

def word(L, s, gap=1.25):
    x = 0; objs = []
    for ch in s:
        w, o = L[ch]
        parent(o, (x, 0, 0)); objs += o; x += w + gap
    return objs, x - gap

RING_R, RING_W, RING_Z = 9.2, .85, 8.3

def tree(P, x, y, s=1.0, z=0):
    return [cyl('trunk', .09 * s, .7 * s, (x, y, z), P['wood'], 14), sphere('crown', .62 * s, (x, y, z + 1.75 * s), P['leaf'], 40, 32, (1, 1, 2.1))]

def lamp(P, x, y, h=3.4):
    return [cyl('post', .05, h, (x, y, 0), P['dark'], 18), cyl('foot', .13, .16, (x, y, 0), P['dark'], 24, .08), cyl('cup', .07, .1, (x, y, h - .06), P['brass'], 20, .13), sphere('bulb', .26, (x, y, h + .24), P['glow'], 28, 18)]

def person(P, x, y, z, col='coral', rot=0, s=1.0):
    o = [cyl('legs', .15 * s, .85 * s, (0, 0, 0), P['f_dark'], 20, .17 * s), cyl('body', .2 * s, .7 * s, (0, 0, .82 * s), P['f_' + col], 24, .13 * s), sphere('head', .15 * s, (0, 0, 1.68 * s), P['skin'], 24, 16)]
    return parent(o, (x, y, z), (0, 0, rot))

def line(P, a, b, sag, n=9, wash=True):
    pts = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)) for t in [i / 10 for i in range(11)]]
    o = [tube('line', pts, .025, P['dark'], 4)]
    if wash:
        for i, t in enumerate([.2, .32, .45, .58, .7, .82]):
            z = a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)
            o.append(box('wash', (.42, .03, .55 + .15 * (i % 3)), (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z - .6 - .15 * (i % 3)), P['f_' + ['coral', 'wall', 'blue', 'sun_', 'rose', 'teal'][i]]))
    return o

def build(layout='land', maru='#f3eef0'):
    P = M_(maru)
    L = letters(P)
    nev, wn = word(L, 'NEVIL'); mar, wm = word(L, 'MARU')
    nev += [cyl('wpole', .05, 5.2, (36.75, 1.3, 2.7), P['dark'], 16)] + line(P, (33.2, 1.3, 9.0), (36.75, 1.3, 7.8), .45)
    nev += tree(P, -1.6, .8, 1.25) + tree(P, 37.9, .4, 1.15) + person(P, 34.0, .7, 2.82, 'sun_')
    mar += tree(P, -1.3, .6, 1.2) + tree(P, 37.0, .8, 1.35) + person(P, 2.9, -1.6, 0, 'blue') + person(P, 14.6, 1.2, 4.9 + .0, 'coral')
    if layout == 'land':
        a = math.radians(13); g = 12.2
        parent(nev, (-wn, 0, 0)); parent(nev, (-g, 0, 0), (0, 0, a))     # pivot on inner edge, outer end comes forward
        parent(mar, (g, 0, 0), (0, 0, -a))
        ringy = 7
    else:
        for o in nev: pass
        M = Matrix.Translation((0, 34, 0)) @ Matrix.Scale(1.28, 4) @ Matrix.Translation((-wn / 2, 0, 0))
        for o in nev: bpy.context.view_layer.update(); o.matrix_world = M @ o.matrix_world
        parent(mar, (-wm / 2, 0, 0)); ringy = 66
    R, Z = (RING_R, RING_Z) if layout == 'land' else (15.0, 13.4)
    rg = [ring('ring', R, RING_W * R / RING_R, 2.2 * R / RING_R, (0, ringy, Z), P['wall'], 224)]
    lamps = []
    if layout == 'land':
        for y in (-26, -14, -2): lamps += lamp(P, -4.6, y) + lamp(P, 4.6, y)
    else:
        for y in (52, 60): lamps += lamp(P, -4.6, y) + lamp(P, 4.6, y)
    rg = rg + lamps
    return dict(P=P, nevil=nev, maru=mar, ring=rg, ringy=ringy, R=R, Z=Z)

def light():
    sky([(-1, '#b98a92'), (-.02, '#f0b79b'), (.0, '#ffe2ae'), (.07, '#ffc79c'), (.2, '#e79c97'), (.42, '#8f8fc4'), (.7, '#3f6fc0'), (1, '#1f4fae')], .9)
    sun((-.66, -.66, .27), '#ffbe88', 5.6, 1.6)

def disc(ringy, R=RING_R, Z=RING_Z):
    m = mat('noon', emit='#4fb4ff', strength=1.15)
    o = poly('noon', arc(0, 0, R + .1, 0, 360, 96)[:-1], [], .02, m, (0, ringy + 1.0, Z)); return o

if __name__ == '__main__':
    lay = sys.argv[1] if len(sys.argv) > 1 else 'land'
    col = sys.argv[2] if len(sys.argv) > 2 else '#f3eef0'
    reset(24, 4)
    d = build(lay, col); light(); disc(d['ringy'], d['R'], d['Z'])
    g = mesh_obj('ground', [(-800, -400, 0), (800, -400, 0), (800, 1400, 0), (-800, 1400, 0)], [(0, 1, 2, 3)], mat('salt', '#eee6ea', rough=.16))
    if lay == 'land': camera((0, -98, 3.6), (0, 0, 10.5), 33, 1120, 630)
    else: camera((0, -76, 41), (0, 26, 1.5), 56, 430, 932)
    shot(f'{OUT}/prev_s1_{lay}.png', 24)
