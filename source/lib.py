"""Shared helpers: geometry, materials, sky, preview renders, light baking, export."""
import bpy, bmesh, math, os, json, struct, sys, time
import numpy as np
from mathutils import Vector, Matrix, Euler

ROOT = os.path.dirname(os.path.abspath(__file__)); DRY = bool(os.environ.get('DRY'))
OUT = ROOT + '/out'
os.makedirs(OUT, exist_ok=True)
MATS = {}

def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def reset(samples=32, bounces=5):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.03
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = bounces
    s.cycles.diffuse_bounces = bounces
    s.cycles.glossy_bounces = 3
    s.cycles.transmission_bounces = 6
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.cycles.sample_clamp_indirect = 6
    s.render.threads_mode = 'AUTO'
    s.view_settings.view_transform = 'Standard'
    s.render.film_transparent = False
    return s

# ---------- materials ----------
# surface classes, drawn by the page on top of the baked light (see js/core.js)
PLASTER, PAINT, PLASTIC, FABRIC, WOOD, STONE, LEAF, PAPER, ROCK, PEEL, GLASS, BRASS, PLAIN, TERRAZZO = range(14)
def mat(name, color='#ffffff', emit=None, strength=1.0, rough=None, glass=False, cls=PAINT):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; m['cls'] = PLAIN if emit else cls; m['emit'] = float(strength) if emit else 0.0
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    if glass:
        b = nt.nodes.new('ShaderNodeBsdfGlass'); b.inputs['IOR'].default_value = 1.45
        b.inputs['Color'].default_value = (*srgb(color), 1)
    elif emit:
        b = nt.nodes.new('ShaderNodeEmission')
        b.inputs['Color'].default_value = (*srgb(emit), 1); b.inputs['Strength'].default_value = strength
    elif rough is not None:
        b = nt.nodes.new('ShaderNodeBsdfPrincipled')
        b.inputs['Base Color'].default_value = (*srgb(color), 1); b.inputs['Roughness'].default_value = rough
    else:
        b = nt.nodes.new('ShaderNodeBsdfDiffuse'); b.inputs['Color'].default_value = (*srgb(color), 1)
    nt.links.new(b.outputs[0], out.inputs['Surface'])
    MATS[name] = m
    return m

def setmat(o, m):
    o.data.materials.clear(); o.data.materials.append(m); return o

def link(o):
    bpy.context.scene.collection.objects.link(o); return o

def mesh_obj(name, verts, faces, m=None, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    o = link(bpy.data.objects.new(name, me))
    if m: setmat(o, m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return o

def xf(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    o.location = loc; o.rotation_euler = rot; o.scale = scale; return o

def box(name, size, loc, m, rot=(0, 0, 0), bevel=0):
    """size and loc: loc is the centre of the base (z = bottom)."""
    x, y, z = size[0] / 2, size[1] / 2, size[2]
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co.x *= size[0]; v.co.y *= size[1]; v.co.z = (v.co.z + .5) * size[2]
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect='EDGES', profile=.5)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); setmat(o, m); return xf(o, loc, rot)

def cyl(name, r, h, loc, m, seg=32, r2=None, rot=(0, 0, 0), smooth=True, caps=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    for v in bm.verts: v.co.z += h / 2
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = len(p.vertices) == 4
    o = link(bpy.data.objects.new(name, me)); setmat(o, m); return xf(o, loc, rot)

def sphere(name, r, loc, m, seg=32, rings=16, scale=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = link(bpy.data.objects.new(name, me)); setmat(o, m); return xf(o, loc, (0, 0, 0), scale)

def poly(name, outline, holes, depth, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0):
    """Front profile given in (x, z); extruded from y=0 (front) to y=depth (back)."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = depth / 2 - bevel; cu.bevel_depth = bevel; cu.bevel_resolution = 0; cu.offset = -bevel
    for loop in [outline] + list(holes):
        sp = cu.splines.new('POLY'); sp.points.add(len(loop) - 1); sp.use_cyclic_u = True
        for p, (x, z) in zip(sp.points, loop): p.co = (x, z, 0, 1)
    tmp = link(bpy.data.objects.new(name, cu))
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    # curve plane XY -> XZ, extrude axis -> Y
    me.transform(Matrix.Translation((0, depth / 2, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    if bevel:                                             # remember which faces are only the broken edge, and which are the caps
        a = me.attributes.new('cham', 'INT', 'FACE'); a.data.foreach_set('value', [1 if .2 < abs(p.normal.y) < .95 else 2 if abs(p.normal.y) >= .95 else 0 for p in me.polygons])
    o = link(bpy.data.objects.new(name, me)); setmat(o, m); return xf(o, loc, rot)

def tube(name, pts, r, m, seg=6, cyclic=False, smooth_curve=True):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = max(0, seg // 2 - 1)
    cu.resolution_u = 6
    if smooth_curve:
        sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.order_u = 3; sp.use_endpoint_u = not cyclic
    else:
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    sp.use_cyclic_u = cyclic
    for p, c in zip(sp.points, pts): p.co = (*c, 1)
    tmp = link(bpy.data.objects.new(name, cu))
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg)); bpy.data.objects.remove(tmp)
    for p in me.polygons: p.use_smooth = True
    o = link(bpy.data.objects.new(name, me)); setmat(o, m); return o

def arc(cx, cy, r, a0, a1, n=24):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

def rect(x0, z0, x1, z1): return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
def arched(x0, z0, x1, z1, n=12):
    r = (x1 - x0) / 2; return [(x0, z0), (x1, z0)] + arc((x0 + x1) / 2, z1 - r, r, 0, 180, n)

def ring(name, R, w, depth, loc, m, seg=128, rot=(0, 0, 0)):
    return poly(name, arc(0, 0, R + w, 0, 360, seg)[:-1], [arc(0, 0, R, 0, 360, seg)[:-1]], depth, m, loc, rot)

def parent(objs, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Bake a group transform into the objects."""
    M = Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4()
    for o in objs:
        bpy.context.view_layer.update()
        o.matrix_world = M @ o.matrix_world
    return objs

# ---------- light ----------
def sky(stops, strength=1.0):
    """stops: [(elevation -1..1, hex)] vertical gradient used for ambient light."""
    w = bpy.data.worlds.new('W'); bpy.context.scene.world = w; w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear()
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs['From Min'].default_value = -1
    ramp = nt.nodes.new('ShaderNodeValToRGB'); bg = nt.nodes.new('ShaderNodeBackground'); out = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mp.inputs['Value'])
    nt.links.new(mp.outputs['Result'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], bg.inputs['Color']); nt.links.new(bg.outputs[0], out.inputs[0])
    bg.inputs['Strength'].default_value = strength
    el = ramp.color_ramp.elements
    while len(el) > 1: el.remove(el[-1])
    for i, (z, h) in enumerate(stops):
        e = el[0] if i == 0 else el.new((z + 1) / 2)
        e.position = (z + 1) / 2; e.color = (*srgb(h), 1)
    return w

def sun(direction, color, strength, angle=3):
    """direction: vector pointing FROM the scene TOWARDS the sun."""
    l = bpy.data.lights.new('Sun', 'SUN'); l.color = srgb(color); l.energy = strength; l.angle = math.radians(angle)
    o = link(bpy.data.objects.new('Sun', l)); o.rotation_euler = Vector(direction).to_track_quat('Z', 'Y').to_euler(); return o

def area(loc, target, size, color, power, shape='DISK'):
    l = bpy.data.lights.new('Area', 'AREA'); l.shape = shape; l.size = size; l.color = srgb(color); l.energy = power
    o = link(bpy.data.objects.new('Area', l)); o.location = loc
    o.rotation_euler = (Vector(loc) - Vector(target)).to_track_quat('Z', 'Y').to_euler(); return o

def point(loc, color, power, r=.2):
    l = bpy.data.lights.new('P', 'POINT'); l.color = srgb(color); l.energy = power; l.shadow_soft_size = r
    o = link(bpy.data.objects.new('P', l)); o.location = loc; return o

# ---------- preview ----------
def camera(loc, target, fov=50, w=960, h=540, shift=(0, 0)):
    c = bpy.data.cameras.new('C'); c.sensor_fit = 'VERTICAL'; c.angle_y = math.radians(fov); c.clip_end = 5000
    c.shift_x, c.shift_y = shift
    o = link(bpy.data.objects.new('C', c)); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    s = bpy.context.scene; s.camera = o; s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100
    return o

def shot(path, samples=None):
    s = bpy.context.scene
    if samples: s.cycles.samples = samples
    s.render.image_settings.file_format = 'PNG'; s.render.filepath = path
    t = time.time(); bpy.ops.render.render(write_still=True); print('RENDER', path, round(time.time() - t, 1), 's', flush=True)

# ---------- bake + export ----------
PARTS = ['static']
def tag(objs, name):
    """Mark objects as a separately movable part that still shares the baked atlas."""
    if name not in PARTS: PARTS.append(name)
    i = PARTS.index(name)
    for o in (objs if isinstance(objs, (list, tuple)) else [objs]):
        a = o.data.attributes.get('part') or o.data.attributes.new('part', 'INT', 'FACE')
        a.data.foreach_set('value', [i] * len(o.data.polygons))
    return objs

def dens(objs, f):
    """Relative texel density: >1 for things seen up close, <1 for big far things."""
    for o in (objs if isinstance(objs, (list, tuple)) else [objs]):
        a = o.data.attributes.get('dens') or o.data.attributes.new('dens', 'FLOAT', 'FACE')
        a.data.foreach_set('value', [f] * len(o.data.polygons))
    return objs

def join(objs, name):
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    objs = [o for o in objs if o.type == 'MESH' and len(o.data.polygons)]
    for o in objs:
        if o.data.users > 1: o.data = o.data.copy()
        if not o.data.attributes.get('part'): tag(o, 'static')
        if not o.data.attributes.get('dens'): dens(o, 1.0)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o

def cull(o, cams, mirror=True, bias=0.02):
    """Drop faces that no camera position (or its mirror image under the floor) can ever face."""
    P = [Vector(c) for c in cams]
    if mirror: P += [Vector((c[0], c[1], -c[2])) for c in cams]
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    kill = []
    for f in bm.faces:
        c = f.calc_center_median(); n = f.normal
        if not any((p - c).normalized().dot(n) > -bias for p in P): kill.append(f)
        elif c.z < .02 and abs(n.z) > .9: kill.append(f)      # bases standing on the floor
    k = len(kill); t = len(bm.faces)
    bmesh.ops.delete(bm, geom=kill, context='FACES'); bm.to_mesh(o.data); bm.free()
    print(f'cull {o.name}: {k}/{t} faces removed', flush=True)

def unwrap(o, angle=66, margin=0.0014, tex=None):
    if tex: margin = 3.2 / tex
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='bake')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    me = o.data
    if me.attributes.get('dens'):
        d = np.empty(len(me.polygons), np.float32); me.attributes['dens'].data.foreach_get('value', d)
        lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt)
        uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['bake'].data.foreach_get('uv', uv)
        me.uv_layers['bake'].data.foreach_set('uv', (uv.reshape(-1, 2) * np.repeat(d, lt)[:, None]).ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=margin, margin_method='FRACTION', shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    me = o.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['bake'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    me.calc_loop_triangles(); tr = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tr); q = uv[tr].reshape(-1, 3, 2)
    ar = np.abs((q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 2, 0] - q[:, 0, 0]) * (q[:, 1, 1] - q[:, 0, 1])).sum() / 2
    print(f'UV {o.name} range {uv.min(0)} {uv.max(0)} coverage {ar:.2f}', flush=True); assert uv.min() > -1e-3 and uv.max() < 1.001, 'uv out of range'

def edges(o):
    """The broken edges are too thin for a light map: let them borrow the light of the face they belong to."""
    me = o.data; a = me.attributes.get('cham')
    if not a: return
    c = np.empty(len(me.polygons), np.int32); a.data.foreach_get('value', c); uv = me.uv_layers['bake'].data; key = lambda v: tuple(round(x, 3) for x in me.vertices[v].co); cap = {}
    for p in me.polygons:
        if c[p.index] == 2:
            for l in p.loop_indices: cap.setdefault(key(me.loops[l].vertex_index), tuple(uv[l].uv))
    n = 0
    for p in me.polygons:
        if c[p.index] != 1: continue
        L = list(p.loop_indices); K = [key(me.loops[l].vertex_index) for l in L]; H = [k for k in K if k in cap]
        if not H: continue
        for l, k in zip(L, K): uv[l].uv = cap[k] if k in cap else cap[min(H, key=lambda h: sum((a - b) ** 2 for a, b in zip(h, k)))]
        n += 1
    print(f'edges {o.name}: {n} of {(c == 1).sum()}', flush=True)

def planar_uv(o, half):
    """UV = position / (2*half) + .5 for floor patches."""
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    uv = o.data.uv_layers.new(name='bake'); me = o.data
    for l in me.loops:
        v = me.vertices[l.vertex_index].co; uv.data[l.index].uv = (v.x / (2 * half[0]) + .5, v.y / (2 * half[1]) + .5)

def bake(o, size, samples, margin=6):
    """Path-traced light that arrives at the surface, without the paint, as a float array [h, w, 3], scene-linear."""
    w, h = size if isinstance(size, tuple) else (size, size)
    if DRY: return np.zeros((16, 16, 3), np.float32)
    img = bpy.data.images.new('bk', w, h, float_buffer=True, alpha=False); img.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials:
        nt = m.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; n.name = 'BK'; nt.nodes.active = n
        for k in nt.nodes: k.select = False
        n.select = True
    s = bpy.context.scene; s.cycles.samples = samples
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    t = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=margin, margin_type='EXTEND', use_clear=True)
    a = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3].copy()
    for m in o.data.materials:
        nt = m.node_tree
        for k in [k for k in nt.nodes if k.name.startswith('BK')]: nt.nodes.remove(k)
    bpy.data.images.remove(img)
    print(f'BAKE {o.name} {w}x{h} {samples}spp {time.time() - t:.1f}s max {a.max():.2f} mean {a.mean():.3f}', flush=True)
    return a

def denoise(a):
    """OpenImageDenoise through the compositor."""
    if DRY: return a
    h, w, _ = a.shape
    s = bpy.data.scenes.new('dn'); s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100
    s.view_settings.view_transform = 'Raw'; s.render.engine = 'BLENDER_WORKBENCH' if False else 'CYCLES'
    im = bpy.data.images.new('dnin', w, h, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
    b = np.ones((h, w, 4), np.float32); b[..., :3] = a; im.pixels.foreach_set(b.ravel()); im.update()
    s.use_nodes = True; nt = s.node_tree; nt.nodes.clear()
    i = nt.nodes.new('CompositorNodeImage'); i.image = im
    d = nt.nodes.new('CompositorNodeDenoise'); d.use_hdr = True; d.prefilter = 'ACCURATE'
    v = nt.nodes.new('CompositorNodeViewer'); c = nt.nodes.new('CompositorNodeComposite')
    nt.links.new(i.outputs[0], d.inputs[0]); nt.links.new(d.outputs[0], c.inputs[0]); nt.links.new(d.outputs[0], v.inputs[0])
    p = f'{OUT}/_dn.exr'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; s.render.filepath = p
    bpy.ops.render.render(write_still=True, scene=s.name)
    r = bpy.data.images.load(p, check_existing=False); r.colorspace_settings.name = 'Non-Color'
    q = np.empty(w * h * 4, np.float32); r.pixels.foreach_get(q); q = q.reshape(h, w, 4)[..., :3].copy()
    bpy.data.images.remove(r); bpy.data.images.remove(im); bpy.data.scenes.remove(s); os.remove(p)
    return q

def save_map(a, name, M, q=88, size=None):
    """Store linear light / M as sRGB-encoded WebP (row 0 = top = v 1)."""
    if DRY: return
    from PIL import Image
    x = np.clip(a / M, 0, 1); x = np.where(x <= .0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-8), 1 / 2.4) - .055)
    x = x[::-1]
    rng = np.random.default_rng(1); x = np.clip(x * 255 + rng.random(x.shape) - .5, 0, 255).round().astype(np.uint8)
    im = Image.fromarray(x)
    if size: im = im.resize(size, Image.LANCZOS)
    p = f'{OUT}/{name}.webp'; im.save(p, quality=q, method=6); print('SAVE', p, os.path.getsize(p) // 1024, 'KB', flush=True)

def albedo(m):
    for n in m.node_tree.nodes:
        if n.type in ('BSDF_DIFFUSE', 'BSDF_PRINCIPLED'): return list((n.inputs.get('Color') or n.inputs.get('Base Color')).default_value)[:3]
        if n.type == 'EMISSION': return list(n.inputs['Color'].default_value)[:3]
    return [0, 0, 0]

def export(o, name, extra=None, col=True):
    """Own tiny binary: u32 header length, JSON header, then int16 positions, uint16 uv, int8 normals, uint16/32 index. Y-up."""
    if DRY: old = open(f'{OUT}/{name}.bin', 'rb').read(); k_ = struct.unpack('<I', old[:4])[0]; oh = json.loads(old[4:4 + k_]); extra = {k: v for k, v in oh.items() if k not in ('v', 'i', 'big', 'lo', 'sc', 'parts', 'col')}; w_ = np.frombuffer(old[4 + k_ + oh['v'] * 8:4 + k_ + oh['v'] * 12], np.uint16)
    me = o.data; me.calc_loop_triangles()
    if DRY: u_ = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['bake'].data.foreach_get('uv', u_); u_ = np.round(np.clip(u_, 0, 1) * 65535).astype(np.int64).reshape(-1, 2); w_ = w_.astype(np.int64).reshape(-1, 2); same = np.isin(u_[:, 0] * 65536 + u_[:, 1], w_[:, 0] * 65536 + w_[:, 1]).mean(); print(f'layout {name}: {same:.4f} of the corners are where the light map expects them', flush=True); bad = u_[~np.isin(u_[:, 0] * 65536 + u_[:, 1], w_[:, 0] * 65536 + w_[:, 1])]; far = max([0] + [int(np.abs(w_ - b).max(1).min()) for b in np.unique(bad, axis=0)[:4000]]); print(f'   largest shift {far} of 65535', flush=True); assert far < 12
    edges(o); nl = len(me.loops)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi)
    uv = np.empty(nl * 2, np.float32); me.uv_layers['bake'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    nr = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3)
    tri = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tri)
    tp = np.empty(len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get('polygon_index', tp)
    pa = np.zeros(len(me.polygons), np.int32)
    if me.attributes.get('part'): me.attributes['part'].data.foreach_get('value', pa)
    tpart = pa[tp]; od = np.argsort(tpart, kind='stable'); tri = tri.reshape(-1, 3)[od].reshape(-1); tpart = tpart[od]
    p = co[vi]; p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); n = np.stack([nr[:, 0], nr[:, 2], -nr[:, 1]], 1)
    lo, hi = p.min(0), p.max(0); sc = np.maximum(hi - lo, 1e-6)
    qp = np.round((p - lo) / sc * 65535).astype(np.uint16); qu = np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16); qn = np.round(n * 127).astype(np.int8)
    mc = np.array([albedo(m) for m in me.materials] or [[1, 1, 1]], np.float32); mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi)
    lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); ml = np.repeat(mi, lt)
    em = np.array([m.get('emit', 0.0) for m in me.materials] or [0], np.float32); cl = np.array([m.get('cls', PAINT) for m in me.materials] or [1], np.int8)
    qc = np.round(np.concatenate([np.sqrt(np.clip(mc[ml], 0, 1)), np.sqrt(np.clip(em[ml, None] / 12, 0, 1))], 1) * 255).astype(np.uint8); qn = np.concatenate([qn, cl[ml, None]], 1)   # colour + glow, normal + surface class
    key = np.concatenate([qp.astype(np.int64), qu.astype(np.int64), qn.astype(np.int64), qc.astype(np.int64)], 1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    # keep a cache friendly order: by first appearance
    order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order))
    idx = rank[inv[tri]]; sel = first[order]
    qp, qu, qn, qc = qp[sel], qu[sel], qn[sel], qc[sel]
    big = len(sel) > 65535
    pos = np.zeros((len(sel), 4), np.uint16); pos[:, :3] = qp
    nor = qn
    ib = idx.astype(np.uint32 if big else np.uint16).tobytes()
    head = dict(v=len(sel), i=len(idx), big=big, lo=[round(float(x), 5) for x in lo], sc=[round(float(x), 5) for x in sc])
    parts = {}
    for k in np.unique(tpart):
        w = np.nonzero(tpart == k)[0]; v = p[tri.reshape(-1, 3)[w].reshape(-1)]
        parts[PARTS[k]] = [int(w[0]) * 3, len(w) * 3, [round(float(x), 3) for x in v.min(0)], [round(float(x), 3) for x in v.max(0)]]
    head['parts'] = parts
    if col: head['col'] = 1
    if extra: head.update(extra)
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * ((4 - (len(h) + 4) % 4) % 4)
    b = struct.pack('<I', len(h)) + h + pos.tobytes() + qu.tobytes() + nor.tobytes() + (qc.tobytes() if col else b'') + ib
    f = f'{OUT}/{name}.bin'; open(f, 'wb').write(b)
    print('EXPORT', f, len(b) // 1024, 'KB', len(sel), 'verts', len(idx) // 3, 'tris', flush=True)

def floor(m, z=0.0, half=1500):
    return mesh_obj('floor', [(-half, -half, z), (half, -half, z), (half, half, z), (-half, half, z)], [(0, 1, 2, 3)], m)

def disc_floor(name, m, half, hole, z=0.0, seg=64):
    """Square floor (centre cx, cy, half sizes) with a round hole (x, y, r)."""
    cx, cy, hx, hy = half; x, y, r = hole
    V, F = [], []
    for i in range(seg):
        a = 2 * math.pi * i / seg; c, s_ = math.cos(a), math.sin(a); V.append((x + r * c, y + r * s_, z))
        t = min((cx + hx - x) / c if c > 1e-9 else (cx - hx - x) / c if c < -1e-9 else 1e9, (cy + hy - y) / s_ if s_ > 1e-9 else (cy - hy - y) / s_ if s_ < -1e-9 else 1e9)
        V.append((x + t * c, y + t * s_, z))
    for i in range(seg): j = (i + 1) % seg; F.append((2 * i, 2 * i + 1, 2 * j + 1, 2 * j))
    # corners
    for qx, qy in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        k = len(V); P = (cx + qx * hx, cy + qy * hy); V.append((*P, z)); a = math.atan2(P[1] - y, P[0] - x) % (2 * math.pi); i = int(a / (2 * math.pi) * seg) % seg; F.append((2 * i + 1, k, 2 * ((i + 1) % seg) + 1))
    return mesh_obj(name, V, F, m)

def bake_scene(name, objs, cams, patch, tex=2048, gtex=(2048, 1024), spp=16, gspp=20, M=None, angle=66, q=90, gq=88, hole=None, states=None, col=True, extra=None):
    """patch = (cx, cy, hx, hy): the piece of floor that receives baked light. states: {suffix: function that sets the lights}."""
    cx, cy, hx, hy = patch
    if hole:
        disc_floor('floor', mat('floorwhite', '#e7e7e7'), (cx, cy, 1500, 1500), hole, -0.012); g = disc_floor('patch', mat('floorwhite2', '#e7e7e7'), patch, hole)
    else:
        floor(mat('floorwhite', '#e7e7e7'), -0.012)
        g = mesh_obj('patch', [(cx - hx, cy - hy, 0), (cx + hx, cy - hy, 0), (cx + hx, cy + hy, 0), (cx - hx, cy + hy, 0)], [(0, 1, 2, 3)], mat('floorwhite2', '#e7e7e7'))
    g.data.uv_layers.new(name='bake')
    for l in g.data.loops:
        v = g.data.vertices[l.vertex_index].co; g.data.uv_layers['bake'].data[l.index].uv = ((v.x - cx) / (2 * hx) + .5, (v.y - cy) / (2 * hy) + .5)
    o = join(objs, name); cull(o, cams); unwrap(o, angle, tex=tex)
    ambs = {}; keep = {}
    for suf, fn in (states or {'': None}).items():
        if fn: fn()
        ga = denoise(bake(g, gtex, gspp, margin=0))
        edge = np.concatenate([ga[:8].reshape(-1, 3), ga[-8:].reshape(-1, 3), ga[:, :8].reshape(-1, 3), ga[:, -8:].reshape(-1, 3)])
        ambs[suf] = [round(float(x), 4) for x in np.median(edge, 0)]
        a = denoise(bake(o, tex, spp)); keep[suf] = (ga, a)
        for k, v in (('_g', ga), ('_l', a)) if not DRY else (): np.save(f'{OUT}/raw_{name}{suf}{k}.npy', v.astype(np.float16))
    if M is None: M = round(float(np.clip(max(np.percentile(v[1].max(-1), 99.95) for v in keep.values()), 1.2, 4.5)), 3)
    for suf, (ga, a) in keep.items(): save_map(ga, name + suf + '_g', M, gq); save_map(a, name + suf + '_l', M, q)
    ex = dict(M=M, patch=[round(x, 3) for x in patch], amb=ambs[list(ambs)[0]])
    if states: ex['ambs'] = ambs
    if extra: ex.update(extra)
    export(o, name, ex, col); return o

# ---------- lettering + props ----------
def text(name, s, size, depth, m, loc=(0, 0, 0), rot=(math.pi / 2, 0, 0), align='CENTER', bevel=0):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth / 2; cu.align_x = align; cu.bevel_depth = bevel; cu.resolution_u = 4
    cu.font = bpy.data.fonts.load(ROOT + '/anek800w.ttf', check_existing=True)
    tmp = link(bpy.data.objects.new(name, cu)); dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg)); bpy.data.objects.remove(tmp)
    o = link(bpy.data.objects.new(name, me)); setmat(o, m); return xf(o, loc, rot)

def rbox(name, size, loc, m, r=.08, seg=3, rot=(0, 0, 0)):
    """Rounded box, base centred on loc."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co.x *= size[0]; v.co.y *= size[1]; v.co.z = (v.co.z + .5) * size[2]
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, min(size) * .49), segments=seg, affect='EDGES', profile=.5)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = link(bpy.data.objects.new(name, me)); setmat(o, m)
    mod = o.modifiers.new('n', 'WEIGHTED_NORMAL'); mod.keep_sharp = True
    dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me2
    return xf(o, loc, rot)

def lathe(name, prof, m, loc=(0, 0, 0), seg=40, rot=(0, 0, 0), scale=(1, 1, 1), caps=True):
    """prof: [(radius, z)] from bottom to top."""
    V, F = [], []
    for r, z in prof:
        for i in range(seg): a = 2 * math.pi * i / seg; V.append((r * math.cos(a), r * math.sin(a), z))
    for j in range(len(prof) - 1):
        for i in range(seg): a, b = j * seg + i, j * seg + (i + 1) % seg; F.append((a, b, b + seg, a + seg))
    if caps: F.append(tuple(range((len(prof) - 1) * seg, len(prof) * seg))); F.append(tuple(range(seg - 1, -1, -1)))
    o = mesh_obj(name, V, F, m)
    for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    return xf(o, loc, rot, scale)

def auto_smooth(o, deg=35):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg)); return o

def curve_prof(prof, k=5):
    """Smooth a lathe profile (Catmull-Rom), so that round things have round outlines."""
    P = [Vector((a, b)) for a, b in prof]; out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for j in range(k): t = j / k; q = .5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); out.append((max(1e-3, q.x), q.y))
    out.append(tuple(P[-1])); return out
