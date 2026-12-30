import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from s6 import *
reset(32, 4); P, S = build(); light()
cams = [(0, 0, 8.3), (-1.5, 9.5, 3.4), (-3, 14, 3), (-4, 24, 4), (-3, 34, 6), (-1, 50, 8), (0, 66, 8.3), (3, 6, 4), (-6, 8, 4), (0, -5, 7)]
bake_scene('s6', S, cams, (4, 36, 34, 36), 2560, (1920, 2016), spp=16, gspp=12)
