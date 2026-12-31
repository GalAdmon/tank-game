# Renders the three reward pictures (src/reward.js): the thermal camera, the turret and the smoke launcher, each turning
# in to face the player. Blender as a Python module: pip install bpy (5.3). The tank's own model is the reference for
# paint, wear and shapes, and the turret is simply cut out of it.
#   python3 -I render.py <thermal|smoke|spin> <out folder> [tank.glb, not Draco packed] [frame] [samples]
# then pack.py puts the frames into one picture.
import bpy, sys, math, os
from mathutils import Vector as V, noise
what, out = sys.argv[1], sys.argv[2]; tank = sys.argv[3] if len(sys.argv) > 3 else ""
only = int(sys.argv[4]) if len(sys.argv) > 4 else -1; samples = int(sys.argv[5]) if len(sys.argv) > 5 else 48
FRAMES, POW, TURN, EASE = 40, 1.25, math.radians(400), 3.2   # the same curve as in src/reward.js: only the moment of each frame matters there
SIZE = {"thermal": (400, 400), "smoke": (400, 400), "spin": (640, 376)}[what]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = S.collection
pivot = bpy.data.objects.new("pivot", None); C.objects.link(pivot)

def paint(name, base, rough=0.62, metal=0.0, dust=0.55, wear=True):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    n1 = N.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = 5; n1.inputs["Detail"].default_value = 8
    tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["Object"], n1.inputs["Vector"])
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.inputs[6].default_value = (*[c * 0.78 for c in base], 1); mix.inputs[7].default_value = (*[min(1, c * 1.12) for c in base], 1); L.new(n1.outputs["Fac"], mix.inputs[0]); col = mix.outputs[2]
    if wear: # paint gone from the edges, down to dark metal
        g = N.new("ShaderNodeNewGeometry"); bv = N.new("ShaderNodeBevel"); bv.inputs["Radius"].default_value = 0.022; bv.samples = 6
        dot = N.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"; L.new(bv.outputs[0], dot.inputs[0]); L.new(g.outputs["Normal"], dot.inputs[1])
        n2 = N.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 11; n2.inputs["Detail"].default_value = 6; L.new(tc.outputs["Object"], n2.inputs["Vector"])
        e = N.new("ShaderNodeMath"); e.operation = "SUBTRACT"; e.inputs[0].default_value = 1; L.new(dot.outputs["Value"], e.inputs[1])
        r = N.new("ShaderNodeMath"); r.operation = "MULTIPLY"; L.new(e.outputs[0], r.inputs[0]); L.new(n2.outputs["Fac"], r.inputs[1])
        k = N.new("ShaderNodeMapRange"); k.inputs[1].default_value = 0.02; k.inputs[2].default_value = 0.05; L.new(r.outputs[0], k.inputs[0])
        w = N.new("ShaderNodeMix"); w.data_type = "RGBA"; w.inputs[7].default_value = (0.05, 0.047, 0.042, 1); L.new(k.outputs[0], w.inputs[0]); L.new(col, w.inputs[6]); col = w.outputs[2]
    if dust: # poodra on whatever faces up
        g = N.new("ShaderNodeNewGeometry"); sx = N.new("ShaderNodeSeparateXYZ"); L.new(g.outputs["Normal"], sx.inputs[0])
        n3 = N.new("ShaderNodeTexNoise"); n3.inputs["Scale"].default_value = 3.2; n3.inputs["Detail"].default_value = 9; L.new(tc.outputs["Object"], n3.inputs["Vector"])
        a = N.new("ShaderNodeMath"); a.operation = "MULTIPLY_ADD"; a.inputs[1].default_value = 0.75; L.new(sx.outputs["Z"], a.inputs[0]); L.new(n3.outputs["Fac"], a.inputs[2])
        k = N.new("ShaderNodeMapRange"); k.inputs[1].default_value = 0.62; k.inputs[2].default_value = 1.25; k.inputs[4].default_value = dust; L.new(a.outputs[0], k.inputs[0])
        d = N.new("ShaderNodeMix"); d.data_type = "RGBA"; d.inputs[7].default_value = (0.60, 0.49, 0.34, 1); L.new(k.outputs[0], d.inputs[0]); L.new(col, d.inputs[6]); col = d.outputs[2]
    L.new(col, b.inputs["Base Color"]); return m

PAINT, DARK, STEEL = paint("paint", (0.30, 0.285, 0.215)), paint("dark", (0.022, 0.022, 0.022), 0.5, 0, 0.18), paint("steel", (0.32, 0.31, 0.29), 0.35, 1, 0.2, False)

def put(o, mat, bevel=0.012):
    o.data.materials.clear(); o.data.materials.append(mat); o.parent = pivot
    if bevel: b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.shade_auto_smooth(angle=0.6) if hasattr(bpy.ops.object, "shade_auto_smooth") else None; o.select_set(False)
    return o
def box(p, s, mat=PAINT, rot=(0, 0, 0), bevel=0.018): bpy.ops.mesh.primitive_cube_add(size=1, location=p, rotation=rot); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return put(o, mat, bevel)
def cyl(p, r, h, mat=PAINT, rot=(0, 0, 0), bevel=0.008, r2=None, n=64): bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r if r2 is None else r2, depth=h, location=p, rotation=rot, vertices=n); return put(bpy.context.object, mat, bevel)
def ring(p, r, inner, h, mat=PAINT, rot=(0, 0, 0), bevel=0.008): # a tube
    o = cyl(p, r, h, mat, rot, 0); bpy.ops.mesh.primitive_cylinder_add(radius=inner, depth=h * 2, location=p, rotation=rot, vertices=64); c = bpy.context.object
    m = o.modifiers.new("hole", "BOOLEAN"); m.object = c; m.operation = "DIFFERENCE"; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="hole"); bpy.data.objects.remove(c)
    b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 2; b.limit_method = "ANGLE"; return o
FRONT = (math.pi / 2, 0, 0) # a cylinder lying along Y; the object looks toward -Y
def bolt(x, y, z, r=0.016, rot=FRONT): cyl((x, y, z), r, 0.02, STEEL, rot, 0.003, n=6)

def glass(name, stops, power, rough=0.04): # a coated lens: its colour changes with the angle it is seen from
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Metallic"].default_value = 0.85; b.inputs["Roughness"].default_value = rough; b.inputs["Coat Weight"].default_value = 1; b.inputs["Coat Roughness"].default_value = 0.02
    lw = N.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = 0.42; r = N.new("ShaderNodeValToRGB"); L.new(lw.outputs["Facing"], r.inputs[0])
    e = r.color_ramp.elements; e[0].position, e[0].color = stops[0][0], (*stops[0][1], 1); e[1].position, e[1].color = stops[-1][0], (*stops[-1][1], 1)
    for p, c in stops[1:-1]: x = e.new(p); x.color = (*c, 1)
    L.new(r.outputs[0], b.inputs["Base Color"]); L.new(r.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = power; return m

def dome(p, r, bulge, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=64, ring_count=32, location=p); o = bpy.context.object; o.scale = (r, bulge, r); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return put(o, mat, 0)

if what == "thermal":
    # a pan-and-tilt sight head: armoured box, the big germanium eye of the thermal camera, the small day camera beside it
    GE = glass("germanium", [(0.0, (1.0, 0.36, 0.03)), (0.12, (0.95, 0.13, 0.03)), (0.27, (0.50, 0.02, 0.22)), (0.5, (0.07, 0.02, 0.36)), (1.0, (0.02, 0.05, 0.12))], 0.35)
    DAY = glass("day", [(0.0, (0.02, 0.10, 0.07)), (0.5, (0.03, 0.12, 0.16)), (1.0, (0.02, 0.02, 0.05))], 0.05)
    box((0, 0, 0.12), (1.36, 1.02, 0.86), bevel=0.05)
    box((0, -0.03, 0.575), (1.46, 1.16, 0.06), bevel=0.02); box((0, -0.62, 0.56), (1.46, 0.16, 0.05), rot=(0.22, 0, 0)) # roof plate and its visor
    box((0, -0.515, 0.12), (1.22, 0.05, 0.74), bevel=0.02)
    x, z = 0.21, 0.13 # the thermal eye
    ring((x, -0.60, z), 0.365, 0.300, 0.20, PAINT, FRONT, 0.012); ring((x, -0.665, z), 0.315, 0.262, 0.10, DARK, FRONT); dome((x, -0.60, z), 0.27, 0.075, GE); cyl((x, -0.56, z), 0.31, 0.06, DARK, FRONT)
    for i in range(8): a = i / 8 * math.tau + 0.39; bolt(x + math.cos(a) * 0.335, -0.702, z + math.sin(a) * 0.335, 0.015)
    x, z = -0.385, 0.29 # the day camera
    ring((x, -0.575, z), 0.150, 0.112, 0.12, PAINT, FRONT); ring((x, -0.59, z), 0.118, 0.095, 0.10, DARK, FRONT); dome((x, -0.575, z), 0.10, 0.03, DAY); cyl((x, -0.55, z), 0.11, 0.03, DARK, FRONT)
    ring((x, -0.565, -0.06), 0.085, 0.058, 0.08, DARK, FRONT); dome((x, -0.565, -0.06), 0.062, 0.02, DAY); cyl((x, -0.545, -0.06), 0.07, 0.02, DARK, FRONT) # laser range finder
    for sx in (-0.56, 0.56):
        for sz in (-0.20, 0.44): bolt(sx, -0.545, sz)
    for s in (-1, 1): # the arms it tilts in, cooling fins, a lifting eye
        box((s * 0.79, 0.04, -0.16), (0.13, 0.52, 0.86), bevel=0.035); cyl((s * 0.79, 0.0, 0.12), 0.20, 0.20, PAINT, (0, math.pi / 2, 0), 0.02); cyl((s * 0.90, 0.0, 0.12), 0.10, 0.03, DARK, (0, math.pi / 2, 0))
        for i in range(6): a = i / 6 * math.tau; bolt(s * 0.895, math.cos(a) * 0.15, 0.12 + math.sin(a) * 0.15, 0.016, (0, math.pi / 2, 0))
        bpy.ops.mesh.primitive_torus_add(major_radius=0.055, minor_radius=0.014, location=(s * 0.55, 0.32, 0.64), rotation=(math.pi / 2, 0, 0)); put(bpy.context.object, STEEL, 0)
    for i in range(9): box((-0.48 + i * 0.12, 0.555, 0.12), (0.035, 0.10, 0.66), bevel=0.008)
    box((0, 0.04, -0.60), (1.70, 0.56, 0.11), bevel=0.03); cyl((0, 0.04, -0.72), 0.52, 0.16, PAINT, bevel=0.02); cyl((0, 0.04, -0.83), 0.64, 0.08, PAINT, bevel=0.02)
    for i in range(12): a = i / 12 * math.tau; bolt(math.cos(a) * 0.58, 0.04 + math.sin(a) * 0.58, -0.785, 0.022, (0, 0, 0))
    cu = bpy.data.curves.new("cable", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 0.032; sp = cu.splines.new("BEZIER"); sp.bezier_points.add(2)
    for q, p in zip(sp.bezier_points, [(-0.45, 0.60, -0.10), (-0.62, 0.72, -0.42), (-0.36, 0.42, -0.72)]): q.co = p; q.handle_left_type = q.handle_right_type = "AUTO"
    o = bpy.data.objects.new("cable", cu); cu.materials.append(DARK); C.objects.link(o); o.parent = pivot
    cam, look, lens = (0, -5.6, 1.75), (0, 0, -0.10), 78; rest = math.radians(-27)
elif what == "smoke":
    # the launcher on each side of the Merkava's turret: two rows of three tubes, a little apart, in a welded cradle
    RED = paint("cap", (0.26, 0.02, 0.012), 0.45, 0, 0.12); EDGE = paint("rim", (0.36, 0.34, 0.27), 0.5, 0.2, 0.3)
    T = (math.pi / 2 - 0.62, 0, 0); d = V((0, -math.cos(0.62), math.sin(0.62))) # pointing up and forward
    for row in range(2):
        for i in range(3):
            x = (i - 1) * 0.50 + (0.10 if row else -0.10); base = V((x, 0.10 + row * 0.30, -0.30 + row * 0.42)); fan = (i - 1) * 0.10; t = (T[0], 0, fan); q = V((d.x + math.sin(fan) * math.cos(0.62), d.y, d.z)).normalized()
            ring(base + q * 0.20, 0.205, 0.165, 0.92, PAINT, t, 0.008); ring(base + q * 0.63, 0.222, 0.165, 0.07, EDGE, t, 0.01); ring(base - q * 0.08, 0.222, 0.165, 0.06, PAINT, t, 0.01)
            cyl(base + q * 0.42, 0.158, 0.40, DARK, t); cyl(base + q * 0.60, 0.135, 0.06, RED, t, 0.02); cyl(base + q * 0.64, 0.05, 0.03, STEEL, t, 0.006); cyl(base - q * 0.28, 0.15, 0.06, DARK, t)
    box((0, 0.24, -0.42), (1.86, 0.62, 0.09), bevel=0.02, rot=(0.30, 0, 0)); box((0, 0.52, -0.05), (1.80, 0.08, 0.74), bevel=0.02, rot=(-0.55, 0, 0))
    for s in (-1, 1):
        box((s * 0.93, 0.26, -0.10), (0.06, 0.66, 0.62), bevel=0.02, rot=(0.30, 0, 0))
        for y, z in ((0.05, -0.2), (0.45, -0.1), (0.1, 0.08), (0.4, 0.16)): bolt(s * 0.965, y, z, 0.026, (0, math.pi / 2, 0))
    box((0, 0.26, -0.55), (1.2, 0.5, 0.16), bevel=0.03); cyl((0, 0.26, -0.68), 0.42, 0.10, PAINT, bevel=0.02)
    for i in range(8): a = i / 8 * math.tau; bolt(math.cos(a) * 0.36, 0.26 + math.sin(a) * 0.36, -0.62, 0.02, (0, 0, 0))
    cam, look, lens = (0, -5.8, 1.7), (0, 0, 0.0), 74; rest = math.radians(-28)
else:
    # the turret of the game's own tank, turning on its ring
    bpy.ops.import_scene.gltf(filepath=tank); centre = V((0, 0.9, 1.75)); pivot.location = centre; bpy.context.view_layer.update()
    for o in list(bpy.data.objects):
        if o.type != "MESH": continue
        lo = min((o.matrix_world @ V(c)).z for c in o.bound_box)
        if o.name == "Object_20": # holds pieces of both: only what stands above the ring is turret
            import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b, geom=[f for f in b.faces if min((o.matrix_world @ v.co).z for v in f.verts) < 1.72], context="FACES"); b.to_mesh(o.data); b.free()
        elif (lo < 1.7 and o.name not in ("barrel",)) or o.name == "Object_44": bpy.data.objects.remove(o); continue
        w = o.matrix_world.copy(); o.parent = pivot; o.matrix_parent_inverse = pivot.matrix_world.inverted(); o.matrix_world = w
    cam, look, lens = (0, -13.5, 9.0), (0, 0.55, 1.75), 52; rest = math.radians(-38)

S.render.engine = "CYCLES"; S.cycles.samples = samples; S.cycles.use_denoising = True; S.render.film_transparent = True; S.cycles.max_bounces = 5
S.render.resolution_x, S.render.resolution_y = SIZE; S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGBA"; S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = -0.55
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; W.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.6, 0.66, 1); W.node_tree.nodes["Background"].inputs[1].default_value = 0.35
k = 1 if what != "spin" else 3.6; mid = V(look)
def lamp(p, e, size, col): # soft boxes round the object; sizes grow with it
    l = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA")); l.data.energy = e * k * k; l.data.size = size * k; l.data.color = col; l.location = mid + V(p) * k; l.rotation_euler = (-V(p)).to_track_quat("-Z", "Y").to_euler(); C.objects.link(l)
lamp((-2.4, -2.8, 3.2), 330, 1.6, (1, 0.93, 0.82)); lamp((3.2, -1.8, 0.8), 80, 2.2, (0.75, 0.85, 1)); lamp((2.2, 2.8, 2.2), 210, 1.0, (0.55, 1, 0.68)); lamp((-2.8, 2.4, 1.0), 120, 1.0, (0.6, 1, 0.72)) # sun side, sky side, and the green of the sight from behind
c = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); C.objects.link(c); S.camera = c; c.data.lens = lens; c.location = cam; c.rotation_euler = (V(look) - V(cam)).to_track_quat("-Z", "Y").to_euler()

os.makedirs(out, exist_ok=True)
for i in range(FRAMES):
    if only >= 0 and i != only: continue
    t = (i / (FRAMES - 1)) ** POW; left = (1 - t) ** EASE
    pivot.rotation_euler = (0, 0, rest + TURN * left)
    S.render.filepath = f"{out}/{i:02d}.png"; bpy.ops.render.render(write_still=True)
