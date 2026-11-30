"""Builds Red Coral's 3D assets in Blender and exports animated GLB files.

Run with Blender:   blender -b -P blender/build_scene.py
or with the bpy module:   python blender/build_scene.py
Outputs: assets/models/coral.glb, assets/models/fish.glb (+ .blend sources).
"""
import bpy, math, random, os
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "models")
FRAMES = 96          # 4 s loop at 24 fps
random.seed(7)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.fps = 24
    s.frame_start, s.frame_end = 0, FRAMES

def material(name, color, rough=0.45, emit=0.0):
    """color is given in sRGB (as picked in a color picker) and converted to linear."""
    color = tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in color)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rough
    if emit:
        p.inputs["Emission Color"].default_value = (*color, 1)
        p.inputs["Emission Strength"].default_value = emit
    return m

def keyframe_wave(obj, axis_amp, phase, cycles=1):
    """Loopable sinusoidal rotation around X/Y with the given amplitudes."""
    base = obj.rotation_euler.copy()
    for f in range(0, FRAMES + 1, 4):
        t = 2 * math.pi * cycles * f / FRAMES + phase
        obj.rotation_euler = (base.x + axis_amp[0] * math.sin(t),
                              base.y + axis_amp[1] * math.cos(t),
                              base.z + axis_amp[2] * math.sin(t))
        obj.keyframe_insert("rotation_euler", frame=f)
    obj.rotation_euler = base

# ---------------------------------------------------------------- coral
def branch(parent, length, radius, depth, mat, tip_mat, phase):
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=radius, radius2=radius * 0.68,
                                    depth=length, location=(0, 0, length / 2))
    ob = bpy.context.active_object
    ob.name = f"branch_d{depth}"
    # move origin to base so rotations pivot at the joint
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    if parent:
        ob.parent = parent
        ob.location = (0, 0, parent["len"] * 0.96)
    ob["len"] = length
    keyframe_wave(ob, (0.05 + 0.025 * depth, 0.05 + 0.025 * depth, 0), phase + depth * 0.6)
    if depth >= 4:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=radius * 1.15,
                                             location=(0, 0, 0))
        tip = bpy.context.active_object
        tip.name = "polyp"
        bpy.ops.object.shade_smooth()
        tip.data.materials.append(tip_mat)
        tip.parent = ob
        tip.location = (0, 0, length)
        return ob
    n = 2 if depth == 0 else random.choice((2, 3))
    for i in range(n):
        c = branch(ob, length * random.uniform(0.68, 0.82), radius * 0.68, depth + 1,
                   mat, tip_mat, phase + i * 1.3)
        ang = 2 * math.pi * i / n + random.uniform(-0.4, 0.4)
        tilt = random.uniform(0.35, 0.7)
        c.rotation_euler = (tilt * math.cos(ang), tilt * math.sin(ang), random.uniform(0, 6.28))
        c.animation_data_clear()
        keyframe_wave(c, (0.05 + 0.03 * depth, 0.05 + 0.03 * depth, 0), phase + i * 1.3 + depth)
    return ob

def build_coral():
    reset()
    coral = material("RedCoral", (0.78, 0.09, 0.08), 0.5)
    tips = material("CoralPolyp", (1.0, 0.93, 0.88), 0.35, emit=0.4)
    rock_m = material("Rock", (0.20, 0.21, 0.24), 0.9)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1.0, location=(0, 0, -0.35))
    rock = bpy.context.active_object
    rock.name = "rock"
    rock.scale = (1.4, 1.1, 0.55)
    for v in rock.data.vertices:
        v.co *= random.uniform(0.85, 1.1)
    bpy.ops.object.shade_smooth()
    rock.data.materials.append(rock_m)
    root = bpy.data.objects.new("RedCoral", None)
    bpy.context.collection.objects.link(root)
    for k, (x, y, s) in enumerate([(0, 0, 1.0), (0.75, 0.3, 0.6), (-0.7, -0.25, 0.7)]):
        trunk = branch(None, 1.0 * s, 0.13 * s, 0, coral, tips, k * 2.1)
        trunk.location = (x, y, 0)
        trunk.parent = root
    rock.parent = root
    export("coral")

# ---------------------------------------------------------------- fish
def build_fish():
    reset()
    body_m = material("FishBody", (0.98, 0.42, 0.18), 0.3)
    fin_m = material("FishFin", (1.0, 0.70, 0.45), 0.4)
    school = bpy.data.objects.new("FishSchool", None)
    bpy.context.collection.objects.link(school)
    # school orbits once per loop
    for f in (0, FRAMES):
        school.rotation_euler = (0, 0, -2 * math.pi * f / FRAMES)
        school.keyframe_insert("rotation_euler", frame=f)
    for fc in school.animation_data.action.layers[0].strips[0].channelbag(school.animation_data.action.slots[0]).fcurves if hasattr(school.animation_data.action, "layers") else school.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"
    for i in range(7):
        r = 3.2 + random.uniform(-0.6, 0.6)
        a = i * 0.32
        pivot = bpy.data.objects.new(f"fish_{i}", None)
        bpy.context.collection.objects.link(pivot)
        pivot.parent = school
        pivot.location = (r * math.cos(a), r * math.sin(a), random.uniform(0.6, 2.4))
        pivot.rotation_euler = (0, 0, a - math.pi)   # face along orbit
        pivot.scale = (s := random.uniform(0.7, 1.0), s, s)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.25)
        body = bpy.context.active_object
        body.name = f"fish_body_{i}"
        body.scale = (1.0, 0.42, 0.62)
        bpy.ops.object.shade_smooth()
        body.data.materials.append(body_m)
        body.parent = pivot
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.17, depth=0.26)
        tail = bpy.context.active_object
        tail.name = f"fish_tail_{i}"
        tail.data.materials.append(fin_m)
        tail.parent = body
        tail.location = (0.32, 0, 0)
        tail.rotation_euler = (0, math.pi / 2, 0)
        tail.scale = (1, 0.25, 1)
        keyframe_wave(tail, (0.0, 0.0, 0.0), 0)
        base = tail.rotation_euler.copy()
        tail.animation_data_clear()
        for f in range(0, FRAMES + 1, 2):
            t = 2 * math.pi * 8 * f / FRAMES + i
            tail.rotation_euler = (base.x + 0.5 * math.sin(t), base.y, base.z)
            tail.keyframe_insert("rotation_euler", frame=f)
        # gentle bob of the whole fish
        for f in range(0, FRAMES + 1, 6):
            t = 2 * math.pi * 2 * f / FRAMES + i
            body.location = (0, 0, 0.12 * math.sin(t))
            body.keyframe_insert("location", frame=f)
    export("fish")

# ---------------------------------------------------------------- gems
def build_gems():
    """Polished red coral pieces: cabochon, round bead strand and a teardrop."""
    reset()
    gem = material("PolishedCoral", (0.80, 0.07, 0.08), 0.12)
    gold = material("Gold", (1.0, 0.80, 0.45), 0.25)
    gold.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 1.0
    root = bpy.data.objects.new("Gems", None)
    bpy.context.collection.objects.link(root)
    def spin(ob, turns=1, bob=0.0, phase=0.0):
        for f in range(0, FRAMES + 1, 4):
            ob.rotation_euler = (ob.rotation_euler.x, ob.rotation_euler.y, 2 * math.pi * turns * f / FRAMES)
            ob.keyframe_insert("rotation_euler", frame=f)
            if bob:
                ob.location.z = bob * math.sin(2 * math.pi * f / FRAMES + phase)
                ob.keyframe_insert("location", index=2, frame=f)
    # cabochon set in a gold bezel
    cab = bpy.data.objects.new("Cabochon", None); bpy.context.collection.objects.link(cab); cab.parent = root
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.5)
    c = bpy.context.active_object; c.scale = (1.0, 0.75, 0.45); bpy.ops.object.shade_smooth()
    c.data.materials.append(gem); c.parent = cab; c.rotation_euler = (math.pi / 2, 0, 0)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=0.05, major_segments=64, minor_segments=12)
    b = bpy.context.active_object; b.scale = (1.0, 0.75, 1.0); bpy.ops.object.shade_smooth()
    b.data.materials.append(gold); b.parent = cab; b.rotation_euler = (math.pi / 2, 0, 0)
    spin(cab, 1, 0.08, 0)
    # bead bracelet
    brace = bpy.data.objects.new("Bracelet", None); bpy.context.collection.objects.link(brace); brace.parent = root
    brace.location = (1.7, 0, 0); brace.rotation_euler = (math.radians(65), 0, 0)
    for k in range(18):
        a = 2 * math.pi * k / 18
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.09 if k % 6 else 0.11,
                                             location=(0.6 * math.cos(a), 0.6 * math.sin(a), 0))
        bd = bpy.context.active_object; bpy.ops.object.shade_smooth()
        bd.data.materials.append(gold if k % 6 == 0 else gem); bd.parent = brace
    spin(brace, -1, 0.08, 2)
    # teardrop pendant
    pend = bpy.data.objects.new("Pendant", None); bpy.context.collection.objects.link(pend); pend.parent = root
    pend.location = (-1.7, 0, 0)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.35)
    d = bpy.context.active_object; bpy.ops.object.shade_smooth()
    for v in d.data.vertices:
        if v.co.z > 0:
            v.co.x *= 1 - v.co.z / 0.45; v.co.y *= 1 - v.co.z / 0.45; v.co.z *= 1.9
    d.data.materials.append(gem); d.parent = pend
    bpy.ops.mesh.primitive_torus_add(major_radius=0.09, minor_radius=0.025, location=(0, 0, 0.78))
    lp = bpy.context.active_object; lp.rotation_euler = (math.pi / 2, 0, 0); bpy.ops.object.shade_smooth()
    lp.data.materials.append(gold); lp.parent = pend
    spin(pend, 1, 0.08, 4)
    export("gems")

def export(name):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", f"{name}.blend"))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"{name}.glb"), export_format="GLB",
                              export_animations=True, export_animation_mode="NLA_TRACKS"
                              if False else "ACTIONS", export_merge_animation="ACTION"
                              if False else "NLA_TRACK" if False else "ACTION",
                              export_yup=True)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    build_coral()
    build_fish()
    build_gems()
    print("done")
