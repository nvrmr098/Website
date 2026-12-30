import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
WELL = (0.5, 33, 3.5); BASE = (10, 37); EX = (-13, 74, math.radians(11)); BELT_Y, BELT_Z = 50, 2.0; SUN_R = 2.7

def pal():
    return dict(white=mat('white', '#f1ece8'), ringw=mat('ringw', '#f1ece8', cls=PLASTER), cobalt=mat('cobalt', '#1c45e0'), dark=mat('dark', '#1c1b2e'), steel=mat('steel', '#a9b0c4', cls=BRASS), yellow=mat('yellow', '#ffb81c'), coral=mat('coral', '#ff5a3c', cls=PLASTIC), belt=mat('belt', '#26263c', cls=FABRIC), spare=mat('spare', '#e8a33a', cls=PEEL), rim=mat('rim', '#f1ece8', cls=STONE))

def static(P):
    S = []
    x, y, r = WELL
    S.append(dens(lathe('well', [(r + .55, 0), (r + .55, .42), (r, .42), (r, -9)], P['rim'], (x, y, 0), 112, caps=False), 1.3))
    # drop the bottom cap so that light can fall in; keep a floor
    # conveyor
    for i in range(-10, 10):
        x0 = i * 6 + 3
        S += [box('beltt', (6.0, 3.0, .18), (x0, BELT_Y, BELT_Z - .18), P['belt']), box('side', (6.0, .16, .5), (x0, BELT_Y - 1.55, BELT_Z - .42), P['cobalt'])]
    for i in range(-10, 11): S += [box('leg', (.22, .22, BELT_Z - .4), (i * 6, BELT_Y - 1.35, 0), P['cobalt']), box('leg', (.22, .22, BELT_Z - .4), (i * 6, BELT_Y + 1.35, 0), P['cobalt'])]
    S += [cyl('ped', 2.3, .5, (BASE[0], BASE[1], 0), P['rim'], 80), cyl('ped2', 1.8, 1.0, (BASE[0], BASE[1], .5), P['dark'], 80)]
    # a small switch on a post: today / tomorrow
    S += [cyl('sp', .06, 1.1, (5.6, 24.5, 0), P['dark'], 20), rbox('sb', (.5, .3, .6), (5.6, 24.5, 1.05), P['coral'], .05), rbox('sl', (.1, .3, .22), (5.6, 24.3, 1.32), P['white'], .03, rot=(.5, 0, 0))]
    rg = ring('ring', 9.2, .85, 2.2, (0, 0, 8.3), P['ringw'], 192); parent([rg], (EX[0], EX[1], 0), (0, 0, EX[2])); S.append(rg)
    dens(rg, .7)
    return S

def arm(P):
    """Robot parts in an exploded layout; every part has its joint at the origin given in PIV."""
    PIV = {}; O = []
    def put(name, objs, x): parent(objs, (x, 0, 0)); tag(objs, name); PIV[name] = (x, 0, 0); O.extend(objs)
    put('turret', [cyl('t', 1.55, .5, (0, 0, 0), P['white'], 72), rbox('tb', (2.3, 2.5, 2.2), (0, 0, .5), P['cobalt'], .35, 7), cyl('tj', 1.15, 3.0, (0, 1.5, 2.1), P['white'], 72, rot=(math.pi / 2, 0, 0)), cyl('tj2', .7, 3.3, (0, 1.65, 2.1), P['dark'], 56, rot=(math.pi / 2, 0, 0))], 0)
    put('lower', [rbox('la', (1.5, 1.35, 8.4), (0, 0, .2), P['cobalt'], .42, 8), rbox('lp', (.8, 1.5, 5.4), (0, 0, 1.7), P['white'], .3, 6), cyl('lj', 1.0, 1.9, (0, .95, 9), P['white'], 64, rot=(math.pi / 2, 0, 0)), cyl('lj2', .6, 2.2, (0, 1.1, 9), P['dark'], 48, rot=(math.pi / 2, 0, 0))], 20)
    put('upper', [rbox('ua', (1.15, 1.1, 7.8), (0, 0, .3), P['cobalt'], .34, 8), cyl('ur', .42, 7.6, (0, 0, .6), P['white'], 20) if False else rbox('up', (.6, 1.24, 4.6), (0, 0, 1.6), P['white'], .24, 6), cyl('uj', .72, 1.5, (0, .75, 8.5), P['white'], 60, rot=(math.pi / 2, 0, 0)), cyl('uj2', .42, 1.8, (0, .9, 8.5), P['dark'], 44, rot=(math.pi / 2, 0, 0))], 40)
    # claw: hangs below its origin, holds a ball of radius SUN_R centred 3.5 below
    c = [cyl('cw', .5, 1.0, (0, 0, -.85), P['white'], 48), cyl('cp', .95, .34, (0, 0, -.98), P['dark'], 56)]
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2; R = SUN_R + .16; pts = []
        for i in range(11): t = math.radians(20 + 98 * i / 10); pts.append((math.cos(a) * R * math.sin(t), math.sin(a) * R * math.sin(t), -3.5 + R * math.cos(t)))
        c += [tube('claw', [(math.cos(a) * .55, math.sin(a) * .55, -.8)] + pts, .13, P['white'], 14), sphere('tip', .2, pts[-1], P['coral'], 28, 18)]
    put('claw', c, 60)
    # spare suns on trays
    put('tray', [rbox('tr', (3.0, 2.5, .3), (0, 0, 0), P['white'], .1), lathe('cup', [(1.0, .3), (1.25, .62), (1.12, .62), (.9, .34)], P['steel'], (0, 0, 0), 56), sphere('sp', 2.0, (0, 0, 2.45), P['spare'], 72, 46)], 80)
    return O, PIV

SKY = {
    'a': ([(-1, '#a8664a'), (-.02, '#ffb469'), (0, '#ffdf8a'), (.08, '#ffb35a'), (.25, '#f5774a'), (.55, '#b34a63'), (1, '#6b3a78')], .75, 40.0, '#ffd27a', (0.5, 34, 13.6)),
    'b': ([(-1, '#6e3a48'), (-.02, '#e8683c'), (0, '#ff9a48'), (.08, '#f0603c'), (.25, '#b13a55'), (.55, '#5f2a62'), (1, '#33205a')], .42, 40.0, '#ff9440', (0.5, 33, 4.6)),
    'c': ([(-1, '#171a44'), (-.02, '#2a2f70'), (0, '#39408a'), (.08, '#2a2f74'), (.25, '#1a1d56'), (.55, '#10123e'), (1, '#0a0b2c')], 1.5, 26.0, '#ff8a3a', (0.5, 33, -4.6)),
}
_L = []
def light(k):
    st, s, e, col, pos = SKY[k]
    for o in _L: bpy.data.objects.remove(o)
    _L.clear(); sky(st, s)
    MATS.pop('sunm' + k, None); _L.append(sphere('SUN', SUN_R, pos, mat('sunm' + k, emit=col, strength=e), 32, 20))

if __name__ == '__main__':
    reset(20, 4); P = pal(); S = static(P); k = sys.argv[1]
    O, PIV = arm(P)
    # pose the arm for the preview
    st, s_, e, col, sp = SKY[k]
    sh = Vector((BASE[0], BASE[1], 1.5 + 2.1)); w = Vector((sp[0], sp[1], sp[2] + 3.5)); d = w - sh; L1, L2 = 9.0, 8.5; D = min(d.length, L1 + L2 - .05)
    yaw = math.atan2(d.y, d.x); h = math.hypot(d.x, d.y); el = math.atan2(d.z, h); A = math.acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)); th = el + A
    e1 = sh + Vector((math.cos(yaw) * math.cos(th), math.sin(yaw) * math.cos(th), math.sin(th))) * L1
    def place(name, M):
        for o in O:
            v = o.data.attributes['part'].data[0].value
            if PARTS[v] == name: bpy.context.view_layer.update(); o.matrix_world = M @ Matrix.Translation(-Vector(PIV[name])) @ o.matrix_world
    fr = lambda p, dr: Matrix.Translation(p) @ (Vector(dr).to_track_quat('Z', 'Y').to_matrix().to_4x4())
    place('turret', Matrix.Translation((BASE[0], BASE[1], 1.5)) @ Matrix.Rotation(yaw, 4, 'Z')); place('lower', fr(sh, e1 - sh)); place('upper', fr(e1, w - e1)); place('claw', Matrix.Translation(w)); place('tray', Matrix.Translation((-14, BELT_Y, BELT_Z)))
    light(k); disc_floor('floor', mat('salt', '#efe4e0', rough=.16), (0, 0, 1500, 1500), WELL)
    camera((-3, 1, 4.6), (1, 34, 8.2), 50, 960, 540); shot(f'{OUT}/prev_s3_{k}.png', 24)
