import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from s1 import *
lay = sys.argv[1]
reset(32, 4)
d = build(lay, '#ff6a4d'); light()
objs = d['nevil'] + d['maru'] + d['ring']
if lay == 'land':
    cams = [(0, -98, 3.6), (-3, -80, 4), (3, -80, 4), (0, -50, 6), (0, -30, 7), (-1, -12, 8), (1, -12, 8), (0, 0, 8.3), (0, 6, 8.3)]
    bake_scene('s1_land', objs, cams, (0, 2, 78, 39), 4096, (3072, 1536), spp=16, gspp=16)
else:
    cams = [(0, -76, 41), (-6, -70, 36), (6, -70, 36), (0, -40, 34), (0, -5, 26), (0, 20, 22), (-2, 45, 18), (2, 45, 18), (0, 64, 13.4)]
    bake_scene('s1_port', objs, cams, (4, 34, 52, 64), 2048, (1280, 1536), spp=14, gspp=12)
