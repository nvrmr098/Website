import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from s3 import *
reset(32, 4); P = pal()
if sys.argv[1] == 'arm':
    O, PIV = arm(P); sky([(-1, '#ffffff'), (1, '#ffffff')], 1.0)
    o = join(O, 's3_arm'); unwrap(o, tex=1536); a = denoise(bake(o, 1536, 24)); DRY or np.save(f'{OUT}/raw_s3_arm_l.npy', a.astype(np.float16))
    export(o, 's3_arm', dict(M=1.0, pivots={k: [v[0], v[2], -v[1]] for k, v in PIV.items()}), col=True)
else:
    S = static(P)
    cams = [(0, 0, 8.3), (-3, 1, 4.6), (-4, 8, 4), (-6, 20, 5), (-9, 36, 8), (-11, 50, 10.5), (-13, 74, 8.3), (3, 4, 4), (-6, 10, 12), (-2, -6, 6)]
    bake_scene('s3', S, cams, (0, 40, 44, 40), 2048, (1536, 1366), spp=12, gspp=12, hole=WELL, states={'a': lambda: light('a'), 'b': lambda: light('b'), 'c': lambda: light('c')}, extra=dict(well=WELL))
