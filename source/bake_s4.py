import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from s4 import *
reset(32, 4); P, S = build(); light()
moon = bpy.data.objects['moon']
cams = [(0, 0, 8.3), (1, 2, 5.2), (0, 8, 4.6), (-2, 20, 7), (-2, 34, 13), (0, 48, 17), (0, 60, 17), (4, 4, 5), (-6, 6, 5), (0, -6, 7)]
bake_scene('s4', S, cams, (0, 38, 40, 40), 2560, (1536, 1536), spp=14, gspp=16)
