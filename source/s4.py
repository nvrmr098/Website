import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
MOON = (0, 64, 17); MR = 10

def pal():
    return dict(key=mat('key', '#efecf6', cls=PLASTIC), ink=mat('ink', '#1c1b2e', cls=PLASTIC), coral=mat('coral', '#ff4f38', cls=PLASTIC), blue=mat('blue', '#2748e6', cls=PLASTIC), wood=mat('wood', '#a9653f', cls=WOOD), skin=mat('skin', '#a9653f', cls=PLASTIC), f_coral=mat('f_coral', '#ff4f38', cls=FABRIC), dark=mat('dark', '#17162a', cls=FABRIC), screen=mat('screen', emit='#9fd8ff', strength=7), steel=mat('steel', '#8f97ad', cls=BRASS), yellow=mat('yellow', '#ffb81c'))

def keycap(P, w, d, h, m):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        top = v.co.z > 0; k = .80 if top else 1; pad = d * (1 - k)
        v.co.x *= (w - pad) if top else w; v.co.y = v.co.y * d * k + (d * .04 if top else 0); v.co.z = (v.co.z + .5) * h
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.26, segments=8, affect='EDGES', profile=.5)
    me = bpy.data.meshes.new('key'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = link(bpy.data.objects.new('key', me)); setmat(o, m)
    mod = o.modifiers.new('n', 'WEIGHTED_NORMAL'); dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me2
    return o

def stairs(P):
    S = []; word = 'HELLO_WORLD!'; n = len(word)
    for i, ch in enumerate(word):
        k = i / (n - 1); y = 21 + 34 * k; z = .1 + 12.6 * k ** 1.06; x = -10.5 * (1 - k) ** 1.5 + 2.2 * math.sin(k * 5.2) * (1 - k)
        w = 7.2 if ch == '_' else 5.2 if ch == '!' else 3.3; m = P['blue'] if ch == '_' else P['coral'] if ch == '!' else P['key']
        o = [keycap(P, w, 3.1, 1.7, m)]
        if ch not in '_!': o.append(text('leg', ch, 1.55, .02, P['ink'], (0, -.52, 1.705), (0, 0, 0)))
        if ch == '!': o.append(text('leg', 'enter', 1.15, .02, P['key'], (0, -.34, 1.705), (0, 0, 0)))
        S += parent(o, (x, y, z), (math.radians(20 - 6 * k), 0, math.radians(-9 * (1 - k) + 4 * math.sin(k * 5.2))))
    return S

def coder(P):
    """Someone small, teaching the moon from a laptop."""
    x, y = 4.6, 19.5; o = [rbox('crate', (1.15, 1.15, .62), (0, 0, 0), P['wood'], .03), cyl('leg', .1, .62, (-.14, -.42, .0), P['dark'], 20), cyl('leg', .1, .62, (.14, -.42, .0), P['dark'], 20), rbox('lap', (.5, .7, .2), (0, -.18, .6), P['dark'], .09), cyl('body', .24, .78, (0, .12, .66), P['f_coral'], 32, .15), sphere('head', .19, (0, .06, 1.66), P['skin'], 32, 20), sphere('hair', .2, (0, .1, 1.72), P['ink'], 32, 20)]
    o += [rbox('base', (.62, .42, .035), (0, -.42, .84), P['steel'], .012), box('lid', (.62, .03, .42), (0, -.66, .86), P['steel'], (-.25, 0, 0)), box('sc', (.56, .005, .36), (0, -.635, .89), P['screen'], (-.25, 0, 0))]
    o = parent(o, (x, y, 0), (0, 0, math.radians(196)))
    ctl = [Vector(c) for c in ((4.6, 20.3, .85), (4.7, 20.9, .35), (4.9, 21.8, .06), (5.6, 24, .05), (4.2, 28, .05), (6.4, 34, .05), (5.2, 41, .05), (7.6, 50, .05), (6.9, 57.5, .06), (6.3, 61.5, 1.4), (5.5, 63.4, 4.6), (4.6, 64, 8.0))]; pts = []
    for i in range(len(ctl) - 1):
        a, b, c, d = ctl[max(0, i - 1)], ctl[i], ctl[i + 1], ctl[min(len(ctl) - 1, i + 2)]
        for k in range(8): t = k / 8; pts.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    pts.append(ctl[-1])
    for i in range(0, len(pts) - 1, 4): o.append(dens(tube('cable', [tuple(p) for p in pts[i:i + 5]], .05, P['coral'], 8, smooth_curve=False), .8))
    return o

def build():
    P = pal(); S = stairs(P); dens(S, .9); c = coder(P); dens([o for o in c if not o.name.startswith('cable')], 2.4); return P, S + c

def light():
    sky([(-1, '#0a0c2c'), (-.02, '#222c74'), (0, '#2c3a8e'), (.1, '#1b2566'), (.35, '#101850'), (1, '#0a0e34')], .95)
    m = mat('moonm', emit='#f3f1ff', strength=2.6)
    poly('moon', arc(0, 0, MR, 0, 360, 96)[:-1], [], .05, m, (MOON[0], MOON[1], MOON[2]))
    area((MOON[0], MOON[1] - .2, MOON[2]), (0, 25, 0), 2 * MR, '#eceaff', 5200)
    area((-16, -6, 14), (0, 36, 4), 14, '#8f9bff', 2600)

if __name__ == '__main__':
    reset(24, 4); P, S = build(); light(); floor(mat('salt', '#dfe0f2', rough=.13))
    v = sys.argv[1] if len(sys.argv) > 1 else 'a'
    if v == 'a': camera((1, 2, 5.2), (0, 40, 10.5), 54, 960, 540)
    else: camera((-2, 34, 13), (0, 64, 15.6), 50, 960, 540)
    shot(f'{OUT}/prev_s4_{v}.png', 24)
