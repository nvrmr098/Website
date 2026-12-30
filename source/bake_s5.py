import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from s5 import *
if sys.argv[1] == 'globes':
    reset(32, 4); P = pal(); O, PIV = globes(P); glow()
    sky([(-1, '#d8d6e4'), (1, '#ffffff')], .55); sun((-.5, -.8, .9), '#fff4e4', 2.6, 6)
    for o in O:
        if not o.data.attributes.get('dens'): dens(o, 1.25)
    o = join(O, 's5_globes')
    # each globe always faces the visitor: drop what can only be seen from behind or below the bowl
    bm = bmesh.new(); bm.from_mesh(o.data); lay = bm.faces.layers.int['part']; kill = []
    for f in bm.faces:
        p = PARTS[f[lay]]; c = f.calc_center_median(); px, py, pz = PIV[p]
        if p.startswith('car'): continue
        eyes = [Vector((px + x, y, z)) for x, y, z in ((0, -10, .9), (-9, -8, 1), (9, -8, 1), (0, -14, 9), (-3, -9, 0), (3, -9, 0), (0, -20, 5), (-14, -4, 2), (14, -4, 2), (0, -10, -4.5), (-9, -8, -5), (9, -8, -5))]
        if not any((e - c).normalized().dot(f.normal) > -.02 for e in eyes): kill.append(f)
    print('globes cull', len(kill), len(bm.faces)); bmesh.ops.delete(bm, geom=kill, context='FACES'); bm.to_mesh(o.data); bm.free()
    unwrap(o, tex=3072); a = denoise(bake(o, 3072, 14)); M = round(float(np.clip(np.percentile(a.max(-1), 99.95), 1.2, 4.5)), 3); DRY or np.save(f'{OUT}/raw_s5_globes_l.npy', a.astype(np.float16))
    export(o, 's5_globes', dict(M=M, pivots={k: [v[0], v[2], -v[1]] for k, v in PIV.items()}))
else:
    reset(32, 4); P = pal(); S = []; T = []
    T += [lathe('table', [(TR + 2.1, 0), (TR + 2.1, .2), (TR + 2.0, .28), (.01, .28)], P['white'], (0, 0, 0), 128)]
    for i in range(6):
        a = -math.pi / 2 + i * math.pi / 3; x, y = TR * math.cos(a), TR * math.sin(a); h = CZ - 1.86 - .28
        T += [lathe('pl', [(.92, 0), (.92, .1), (.8, .16), (.8, h - .1), (.95, h)], P['white'], (x, y, .28), 56)]
        occ = sphere('occ', GR, (x, y, CZ), mat('occ%d' % i, SKYC[i][1]), 32, 20); occ['skip'] = 1
    T += [lathe('hub', [(1.7, .28), (1.7, .5), (1.2, .62), (.34, .75), (.26, 1.2), (.26, 4.6), (.02, 4.6)], P['white'], (0, 0, 0), 64), sphere('ball', .62, (0, 0, 5.1), P['coral'], 40, 26)]
    tag(T, 'table')
    # craters
    rng = np.random.default_rng(12)
    for (x, y, r) in ((-24, 22, 7), (22, 34, 9), (-13, -9, 2.6), (15, -7, 3.4), (-34, 52, 12), (40, 60, 14), (12, 27, 2.2), (-11, 38, 3.2), (30, 6, 5), (-30, -4, 5.5)):
        w = r * .3; pr = [(r + w * 1.5, 0)] + [(r + w * 1.5 * (1 - t), r * .13 * math.sin(math.pi / 2 * t) ** 1.6) for t in [k / 8 for k in range(1, 9)]] + [(r - w * t, r * .13 * math.cos(math.pi / 2 * t) ** 1.3) for t in [k / 6 for k in range(1, 7)]]
        S.append(dens(lathe('crater', pr, P['white'], (x, y, -.01), 72, caps=False), .55))
    rg = ring('ring', 9.2, .85, 2.2, (0, 48, 8.3), P['white'], 128); S.append(dens(rg, .5))
    sky([(-1, '#c9c8da'), (-.02, '#f3f1f8'), (0, '#ffffff'), (.4, '#e6e5f2'), (1, '#d5d6ea')], .92); area((0, 0, 26), (0, 0, 0), 26, '#fff6ea', 2600)
    cams = [(0, -27, 17), (0, -17, 4), (-3, -14, 4.5), (3, -14, 4.5), (0, -16, 7), (0, -8, 11), (0, 0, 12), (0, 20, 10), (0, 48, 8.3), (-8, -16, 5), (8, -16, 5), (0, -34, 10)]
    bake_scene('s5', T + S, cams, (0, 14, 46, 44), 2048, (1536, 1461), spp=12, gspp=14)
