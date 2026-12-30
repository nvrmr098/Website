import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from s2 import *
reset(32, 4); P, S = build(); light()
for o in S:
    k = o.name.split('.')[0]
    f = .42 if k in ('ring', 'ptr', 'ptrb') else .5 if k == 'bar' else .5 if k == 'cable' else 1.9
    dens(o, f)
cams = [(0, 0, 8.3), (-1, 6, 6), (-1.5, 13.5, 2.8), (2, 15, 2.6), (6, 20, 3), (9.5, 28, 4.2), (13, 46, 7), (17, 66, 8.3), (-4, 4, 5), (4, 4, 5), (0, -4, 8)]
bake_scene('s2', S, cams, (0, 36, 34, 38), 4096, (2816, 3072), spp=20, gspp=14)
