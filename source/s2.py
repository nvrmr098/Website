import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
C = (0, 27)            # centre of the loading circle

def pal():
    return dict(white=mat('white', '#f2f2f4'), bar=mat('barw', '#f2f2f4', cls=TERRAZZO), ptr=mat('ptrw', '#f2f2f4', cls=PLASTER), ringw=mat('ringw', '#f2f2f4', cls=PLASTER), moonm=mat('moonm', '#efe6d2', cls=ROCK), brass=mat('brass', '#ffb81c', cls=BRASS), p_blue=mat('p_blue', '#1f3fd6', cls=PLASTIC), p_dark=mat('p_dark', '#1c1b2e', cls=PLASTIC), p_yellow=mat('p_yellow', '#ffb81c', cls=PLASTIC), p_coral=mat('p_coral', '#ff5a3c', cls=PLASTIC), coral=mat('coral', '#ff5a3c'), blue=mat('blue', '#1f3fd6'), dark=mat('dark', '#1c1b2e'), grey=mat('grey', '#8f97ad'), yellow=mat('yellow', '#ffb81c'), wood=mat('wood', '#c07a4a', cls=WOOD), teal=mat('teal', '#0f8f8c'), rose=mat('rose', '#f7a6b4'), screen=mat('screen', emit='#7dffd0', strength=1.6), glow=mat('glow', emit='#ffd38a', strength=2.4), cream=mat('cream', '#efe6d2', cls=PLASTIC), red=mat('red', '#e0261b', cls=PLASTIC), leaf=mat('leaf', '#2f7d4f', cls=LEAF))

def chair(P, x, y, rot=0, col='blue', s=1.0):
    o = [rbox('seat', (.62, .58, .09), (0, 0, .5), P['p_' + col], .04, 4), rbox('back', (.62, .08, .62), (0, .3, .66), P['p_' + col], .035, 4, rot=(-.16, 0, 0))]
    for sx in (-1, 1):
        for sy in (-1, 1): o.append(cyl('leg', .022, .52, (sx * .26, sy * .23, 0), P['dark'], 14))
    M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Scale(s, 4)
    for q in o: bpy.context.view_layer.update(); q.matrix_world = M @ q.matrix_world
    return o

def desk(P):
    """Reception desk: an arc open to the back."""
    o = []; n = 40; a0, a1 = 200, 340                      # degrees, front faces the viewer (-Y)
    R0, R1 = 2.55, 3.15
    prof = arc(0, 0, R1, a0, a1, n) + arc(0, 0, R0, a1, a0, n)
    def slab(z0, z1, grow, m):
        pr = arc(0, 0, R1 + grow, a0 - grow * 8, a1 + grow * 8, n) + arc(0, 0, R0 - grow, a1 + grow * 8, a0 - grow * 8, n)
        N = len(pr); V = [(x, y, z0) for x, y in pr] + [(x, y, z1) for x, y in pr]; k = n + 1
        F = [(i, (i + 1) % N, (i + 1) % N + N, i + N) for i in range(N)]
        F += [(i + N, i + 1 + N, 2 * k - 2 - i + N, 2 * k - 1 - i + N) for i in range(n)] + [(i + 1, i, 2 * k - 1 - i, 2 * k - 2 - i) for i in range(n)]
        return auto_smooth(mesh_obj('slab', V, F, m), 30)
    o += [slab(.12, 1.04, 0, P['coral']), slab(0, .12, -.08, P['dark']), slab(1.04, 1.13, .1, P['white'])]
    for i in range(35):                                    # vertical reeds on the front
        a = math.radians(a0 + 2 + (a1 - a0 - 4) * i / 34); o.append(cyl('reed', .045, .86, ((R1 + .01) * math.cos(a), (R1 + .01) * math.sin(a), .15), P['coral'], 16))
    def put(a, r=2.85): a = math.radians(a); return (r * math.cos(a), r * math.sin(a), 1.13)
    # old terminal
    x, y, z = put(300); t = [rbox('crt', (.74, .62, .62), (0, 0, .1), P['cream'], .06), box('crtf', (.56, .02, .42), (0, -.31, .2), P['dark']), box('scr', (.5, .02, .36), (0, -.322, .23), P['screen']), rbox('foot', (.4, .4, .1), (0, 0, 0), P['cream'], .03), rbox('keys', (.62, .22, .05), (0, -.0, 0), P['cream'], .02)]
    t[-1].location = (0, .55, 0); o += parent(t, (x, y, z), (0, 0, math.radians(30 + 180)))
    # red phone
    x, y, z = put(262); t = [rbox('ph', (.34, .28, .13), (0, 0, 0), P['red'], .05), rbox('hs', (.44, .09, .08), (0, .02, .16), P['red'], .04), cyl('dial', .085, .03, (0, -.06, .115), P['white'], 20, rot=(.35, 0, 0))]; o += parent(t, (x, y, z), (0, 0, math.radians(-8)))
    # bell
    x, y, z = put(243); o += [cyl('bb', .1, .025, (x, y, z), P['dark'], 20), sphere('bell', .085, (x, y, z + .025), P['brass'], 32, 20), sphere('bn', .018, (x, y, z + .118), P['dark'], 12, 8)]
    # lamp
    x, y, z = put(222); o += [cyl('lb', .13, .03, (x, y, z), P['dark'], 20), tube('neck', [(x, y, z), (x, y, z + .55), (x + .1, y - .02, z + .78), (x + .38, y - .05, z + .8)], .016, P['dark'], 6), cyl('shade', .17, .17, (x + .4, y - .05, z + .66), P['blue'], 24, .07, caps=False), sphere('bulb', .06, (x + .4, y - .05, z + .66), P['glow'], 10, 8)]
    # little plant
    x, y, z = put(326); o += [cyl('pot', .1, .16, (x, y, z), P['white'], 28, .13), sphere('pl', .17, (x, y, z + .32), P['leaf'], 32, 24, (1, 1, 1.25))]
    return o

def moon(P, x, y, z, r):
    """A moon that has come in person."""
    o = sphere('moonie', r, (0, 0, 0), P['moonm'], 96, 64); rng = np.random.default_rng(3); cs = []
    for _ in range(26): v = rng.normal(size=3); v /= np.linalg.norm(v); cs.append((Vector(v), rng.uniform(.08, .3)))
    for v in o.data.vertices:
        n = v.co.normalized(); d = 0
        for c, w in cs:
            k = n.angle(c) / w
            if k < 1.25: d += (-.055 if k < .85 else .03 * (1 - abs(k - 1) / .25)) * min(1, w * 5)
        v.co = n * r * (1 + d)
    o.location = (x, y, z); return [o]

def pointer(P, x, y, h=8.5, lean=.2, turn=.5):
    """The mouse pointer that crashed into the salt."""
    s = h / 17.0; pts = [(0, 0), (0, -16), (3.7, -12.6), (6.1, -18.2), (8.7, -17.1), (6.3, -11.6), (11.4, -11.6)]
    p = [(a * s, b * s) for a, b in pts][::-1]; cx = sum(a for a, _ in p) / 7; cy = sum(b for _, b in p) / 7
    big = [(cx + (a - cx) * 1.16, cy + (b - cy) * 1.115) for a, b in p]
    o = [poly('ptr', p, [], .74, P['ptr'], (0, -.07, 0), bevel=.03), poly('ptrb', big, [], .6, P['dark'], (0, 0, 0), bevel=.03)]
    # flip so that the tip is buried
    return parent(o, (x, y, h * .02), (0, math.pi + lean, 0)) and parent(o, (0, 0, 0)) and o

def build():
    P = pal(); S = []
    # loading circle
    cx, cy = C
    for i in range(12):
        a = math.radians(90 - i * 30); r = 11.6
        o = rbox('bar', (5.2, 1.7, 1.55), (0, 0, 0), P['bar'], .74, 12); o.location.z = -.28
        parent([o], (cx + r * math.cos(a), cy + r * math.sin(a), 0), (0, 0, a)); tag(o, f'bar{i}'); S.append(o)
    d = desk(P); parent(d, (cx + .4, cy + 1.6, 0)); S += d
    S += chair(P, cx + .4, cy + 1.9, math.pi, 'dark')        # operator's chair
    # server wall
    for i in range(5):
        x = cx + .4 + (i - 2) * 1.02; y = cy + 5.6 - abs(i - 2) * .16
        S += [rbox('rack', (.94, .95, 2.3), (x, y, 0), P['dark'], .04), box('door', (.8, .02, 2.1), (x, y - .478, .1), mat('rackin', '#2b2d49'))]
        for k in range(11): S.append(box('unit', (.72, .02, .13), (x, y - .49, .18 + k * .183), mat('unit', '#3d4270')))
        S.append(tube('cable', [(x, y, 2.3), (x, y, 3.2), (x + (i - 2) * .12, y + .2, 6), (x + (i - 2) * .5, y + .8, 14), (x + (i - 2) * .9, y + 1.2, 26)], .035, P[['blue', 'coral', 'yellow', 'teal', 'rose'][i]], 10))
    # the queue: a cloud (added live), a door, a moon
    S += chair(P, cx - 2.6, cy - 2.7, math.radians(-150), 'blue') + chair(P, cx - 5.0, cy - 1.4, math.radians(-110), 'yellow') + chair(P, cx - 5.6, cy + 1.2, math.radians(-80), 'coral')
    S += moon(P, cx - 5.05, cy - 1.45, 1.13, .58)
    dr = [box('frame', (.1, .16, 2.3), (-.55, 0, 0), P['white']), box('frame', (.1, .16, 2.3), (.55, 0, 0), P['white']), box('frame', (1.2, .16, .1), (0, 0, 2.3), P['white']), box('leaf', (1.0, .08, 2.28), (0, 0, .01), P['teal']), sphere('kn', .05, (.38, -.08, 1.05), P['brass'], 20, 14)]
    S += parent(dr, (cx - 6.5, cy + 3.1, 0), (0, 0, math.radians(-62)))
    # number display
    S += [cyl('np', .05, 3.1, (cx + 5.6, cy + 1.2, 0), P['dark'], 20), rbox('nb', (1.7, .22, .78), (cx + 5.6, cy + 1.2, 3.0), P['dark'], .06), text('n', '404', .62, .03, mat('led', emit='#ff6a4d', strength=2.2), (cx + 5.6, cy + 1.07, 3.17))]
    S += pointer(P, cx - 17.5, cy + 17, 10.5, .22)
    # power lead of the cloud, not plugged in
    S.append(tube('lead', [(cx - 2.5, cy - 2.6, 1.7), (cx - 2.4, cy - 3.0, .6), (cx - 2.2, cy - 3.6, .04), (cx - 1.2, cy - 4.3, .04), (cx - .2, cy - 3.9, .04), (cx + .6, cy - 4.4, .04), (cx + 1.5, cy - 4.2, .04)], .03, P['p_dark'], 12))
    S += parent([rbox('plug', (.26, .16, .12), (0, 0, 0), P['dark'], .04), cyl('pin', .014, .12, (.13, .035, .06), P['brass'], 12, rot=(0, math.pi / 2, 0)), cyl('pin', .014, .12, (.13, -.035, .06), P['brass'], 12, rot=(0, math.pi / 2, 0))], (cx + 1.62, cy - 4.2, 0), (0, 0, -.1))
    rg = ring('ring', 9.2, .85, 2.2, (0, 0, 8.3), P['ringw'], 192); parent([rg], (EX[0], EX[1], 0), (0, 0, EX[2])); S.append(rg)
    return P, S
EX = (17, 66, math.radians(-14))

def light():
    sky([(-1, '#b9c4d2'), (-.02, '#dfeaf5'), (0, '#eef7ff'), (.1, '#b9e0ff'), (.35, '#5aaef5'), (1, '#1c6fd0')], 1.0)
    sun((-.62, -.5, .62), '#fff0d2', 5.4, 1.2)

if __name__ == '__main__':
    reset(24, 4); P, S = build(); light(); floor(mat('salt', '#eeeef2', rough=.16))
    v = sys.argv[1] if len(sys.argv) > 1 else 'a'
    if v == 'a': camera((0, 0, 8.3), (0, 25, 1.5), 50, 960, 540)
    else: camera((-1.5, 13.5, 2.6), (-.6, 28, 1.7), 40, 960, 540)
    shot(f'{OUT}/prev_s2_{v}.png', 20)
