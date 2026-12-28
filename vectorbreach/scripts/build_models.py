import os
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

OUT_DIR = os.path.abspath("assets/models")
TEX_DIR = os.path.abspath("assets/textures")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_hull_material(
    name="HullMetal",
    tint=(0.06, 0.07, 0.09, 1.0),
    metallic=0.78,
    roughness=0.34,
    use_pbr_maps=False,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = tint
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def make_emissive_material(name, color, strength=3.2, metallic=0.1, roughness=0.18):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def smart_uv(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.select_set(False)


def set_smooth(obj, smooth=True):
    for poly in obj.data.polygons:
        poly.use_smooth = smooth


def create_mesh_object(name, bm, mat=None, smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, smooth)
    smart_uv(obj)
    return obj


def add_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        bev = obj.modifiers.new("Bevel", "BEVEL")
        bev.width = bevel
        bev.segments = 2
        bpy.ops.object.modifier_apply(modifier="Bevel")
    if mat:
        obj.data.materials.append(mat)
    smart_uv(obj)
    return obj


def add_cylinder(name, radius, depth, vertices=16, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, smooth)
    smart_uv(obj)
    return obj


def add_cone(name, r1, r2, depth, vertices=16, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, smooth)
    smart_uv(obj)
    return obj


def add_torus(name, major_r, minor_r, maj_seg=28, min_seg=12, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, smooth=True):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r,
        minor_radius=minor_r,
        major_segments=maj_seg,
        minor_segments=min_seg,
        location=loc,
        rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, smooth)
    smart_uv(obj)
    return obj


def add_uv_sphere(name, radius, segs=24, rings=16, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), mat=None, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=radius, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, smooth)
    smart_uv(obj)
    return obj


def add_icosphere(name, radius, subdiv=2, loc=(0, 0, 0), scale=(1, 1, 1), mat=None, smooth=True):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, smooth)
    smart_uv(obj)
    return obj


def add_blade_spike(name, base_loc, tip_loc, width_x=0.08, width_y=0.14, bend_offset=(0, 0, 0), mat=None):
    """Creates a sharp 4-sided diamond/faceted metallic blade spike from base_loc to tip_loc."""
    bm = bmesh.new()
    p0 = Vector(base_loc)
    p2 = Vector(tip_loc)
    mid = (p0 + p2) * 0.5 + Vector(bend_offset)

    axis = (p2 - p0).normalized()
    up_ref = Vector((1, 0, 0)) if abs(axis.x) < 0.85 else Vector((0, 1, 0))
    side_a = axis.cross(up_ref).normalized()
    side_b = axis.cross(side_a).normalized()

    # Base ring (diamond cross-section)
    r0 = [
        bm.verts.new(p0 + side_a * width_x),
        bm.verts.new(p0 + side_b * width_y),
        bm.verts.new(p0 - side_a * width_x),
        bm.verts.new(p0 - side_b * width_y),
    ]
    # Mid ring (slightly tapered)
    r1 = [
        bm.verts.new(mid + side_a * (width_x * 0.52)),
        bm.verts.new(mid + side_b * (width_y * 0.58)),
        bm.verts.new(mid - side_a * (width_x * 0.52)),
        bm.verts.new(mid - side_b * (width_y * 0.58)),
    ]
    tip = bm.verts.new(p2)

    # Cap base
    bm.faces.new((r0[3], r0[2], r0[1], r0[0]))
    # Sides base -> mid
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    # Sides mid -> tip
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((r1[i], r1[ni], tip))

    return create_mesh_object(name, bm, mat=mat, smooth=False)


def add_double_scythe_blade(name, points, widths, thicknesses, mat=None):
    """Lofts a sleek faceted double-ended scythe/wing blade along a spine of 3D points.
    points: list of (x, y, z) spine coordinates
    widths: list of blade chord widths (along local Y/forward-back)
    thicknesses: list of blade thicknesses (along local X/outward)
    """
    bm = bmesh.new()
    rings = []
    n = len(points)
    for i in range(n):
        p = Vector(points[i])
        w = widths[i]
        t = thicknesses[i]
        if w <= 0.002 and t <= 0.002:
            rings.append([bm.verts.new(p)])
            continue

        # Tangent along blade
        if i == 0:
            tang = (Vector(points[1]) - p).normalized()
        elif i == n - 1:
            tang = (p - Vector(points[n - 2])).normalized()
        else:
            tang = (Vector(points[i + 1]) - Vector(points[i - 1])).normalized()

        # Local outward X and chord direction
        out = Vector((1, 0, 0)) if p.x >= 0 else Vector((-1, 0, 0))
        chord = tang.cross(out).normalized()
        normal = chord.cross(tang).normalized()

        # Sharp hexagonal / diamond blade profile (razor front & back edges, beveled spine)
        ring = [
            bm.verts.new(p + chord * w),  # sharp leading edge
            bm.verts.new(p + chord * (w * 0.2) + normal * t),  # outer bevel ridge
            bm.verts.new(p - chord * (w * 0.25) + normal * (t * 0.85)),
            bm.verts.new(p - chord * (w * 0.85)),  # sharp trailing edge
            bm.verts.new(p - chord * (w * 0.25) - normal * (t * 0.85)),
            bm.verts.new(p + chord * (w * 0.2) - normal * t),  # inner bevel ridge
        ]
        rings.append(ring)

    for i in range(n - 1):
        ra = rings[i]
        rb = rings[i + 1]
        if len(ra) == 1 and len(rb) > 1:
            tip = ra[0]
            m = len(rb)
            for j in range(m):
                bm.faces.new((tip, rb[j], rb[(j + 1) % m]))
        elif len(ra) > 1 and len(rb) == 1:
            tip = rb[0]
            m = len(ra)
            for j in range(m):
                bm.faces.new((ra[j], tip, ra[(j + 1) % m]))
        elif len(ra) == len(rb) and len(ra) > 1:
            m = len(ra)
            for j in range(m):
                nj = (j + 1) % m
                bm.faces.new((ra[j], rb[j], rb[nj], ra[nj]))

    return create_mesh_object(name, bm, mat=mat, smooth=False)


def add_curved_claw(name, points, radii, mat=None):
    """Lofts a curved armored robotic talon/claw leg along 3D spine points."""
    bm = bmesh.new()
    rings = []
    n = len(points)
    for i in range(n):
        p = Vector(points[i])
        r = radii[i]
        if r <= 0.002:
            rings.append([bm.verts.new(p)])
            continue
        if i == 0:
            tang = (Vector(points[1]) - p).normalized()
        elif i == n - 1:
            tang = (p - Vector(points[n - 2])).normalized()
        else:
            tang = (Vector(points[i + 1]) - Vector(points[i - 1])).normalized()

        ref = Vector((0, 1, 0)) if abs(tang.y) < 0.85 else Vector((1, 0, 0))
        u = tang.cross(ref).normalized()
        v = tang.cross(u).normalized()

        # 6-sided faceted blade/claw cross-section (elongated along v for knife-like claw)
        ring = []
        for k in range(6):
            ang = k * (math.pi / 3.0)
            rx = math.cos(ang) * r * 0.72
            ry = math.sin(ang) * r * 1.25
            ring.append(bm.verts.new(p + u * rx + v * ry))
        rings.append(ring)

    # Cap start if not point
    if len(rings[0]) > 1:
        bm.faces.new(list(reversed(rings[0])))

    for i in range(n - 1):
        ra = rings[i]
        rb = rings[i + 1]
        if len(ra) > 1 and len(rb) == 1:
            tip = rb[0]
            m = len(ra)
            for j in range(m):
                bm.faces.new((ra[j], tip, ra[(j + 1) % m]))
        elif len(ra) == len(rb) and len(ra) > 1:
            m = len(ra)
            for j in range(m):
                nj = (j + 1) % m
                bm.faces.new((ra[j], rb[j], rb[nj], ra[nj]))

    return create_mesh_object(name, bm, mat=mat, smooth=False)


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_lights=False,
        export_cameras=False,
        export_apply=True,
    )
    print("Exported:", path)


# Convention in Blender before glTF Y-up export:
# +X = Right, +Z = Up, -Y = +Z in glTF (facing player), +Y = -Z in glTF (away from player)

def build_spiked_sentinel_variant(
    filename,
    hull_tint=(0.24, 0.27, 0.34, 1.0),
    dark_tint=(0.12, 0.14, 0.19, 1.0),
    edge_tint=(0.34, 0.38, 0.46, 1.0),
    eye_color=(1.0, 0.05, 0.04),
    eye_core_color=(1.0, 0.22, 0.14),
    thruster_color=(0.45, 0.90, 1.0),
    wing_span_scale=1.0,
    wing_sweep_y=0.0,
    spike_scale=1.0,
    leg_tuck_y=0.0,
):
    """Builds the dark metallic spiked sentinel drone matching the uploaded reference image."""
    clear_scene()

    armor = make_hull_material("SentinelArmor", hull_tint, metallic=0.78, roughness=0.34)
    dark_metal = make_hull_material("SentinelDark", dark_tint, metallic=0.72, roughness=0.44)
    blade_steel = make_hull_material("SentinelBlade", edge_tint, metallic=0.86, roughness=0.24)

    eye_glow = make_emissive_material("EyeGlow", eye_color, strength=2.0, metallic=0.05, roughness=0.14)
    eye_core = make_emissive_material("EyeCore", eye_core_color, strength=3.2, metallic=0.0, roughness=0.10)
    port_glow = make_emissive_material("PortGlow", eye_color, strength=1.8, metallic=0.1, roughness=0.20)
    thruster_glow = make_emissive_material("ThrusterGlow", thruster_color, strength=2.6, metallic=0.05, roughness=0.15)

    # ------------------------------------------------------------------
    # 1. MAIN ARMORED CARAPACE & CHASSIS
    # ------------------------------------------------------------------
    # Inner dark mechanical core
    add_uv_sphere("InnerChassis", 0.56, segs=24, rings=16, loc=(0, 0.06, 0.0), scale=(1.02, 1.24, 0.95), mat=dark_metal)

    # Outer layered dome carapace / upper brow hood arching over the central eye
    add_uv_sphere("UpperCarapace", 0.62, segs=24, rings=16, loc=(0, 0.06, 0.12), scale=(0.98, 1.18, 0.86), mat=armor)
    # Sculpted central forehead crest ridge (sweeping over the eye)
    add_box("ForeheadCrest", (0.34, 0.86, 0.22), loc=(0, 0.02, 0.52), rot=(-0.22, 0, 0), bevel=0.045, mat=armor)
    add_box("ForeheadHood", (0.58, 0.42, 0.14), loc=(0, -0.34, 0.36), rot=(-0.48, 0, 0), bevel=0.035, mat=blade_steel)

    # Layered cheek / temple armor plates on left & right
    for s in (-1, 1):
        side = "R" if s > 0 else "L"
        add_box(f"CheekPlate{side}", (0.24, 0.62, 0.44), loc=(s * 0.48, -0.10, 0.06), rot=(0.08, s * 0.28, s * -0.18), bevel=0.04, mat=armor)
        add_box(f"TemplePlate{side}", (0.22, 0.68, 0.24), loc=(s * 0.36, 0.05, 0.38), rot=(-0.18, s * 0.48, s * -0.14), bevel=0.035, mat=armor)
        # Mechanical shoulder cylinder joint
        add_cylinder(f"ShoulderHub{side}", 0.19, 0.28, vertices=16, loc=(s * 0.60, 0.02, 0.10), rot=(0, math.pi / 2, 0), mat=dark_metal)
        add_torus(f"ShoulderCollar{side}", 0.20, 0.045, maj_seg=20, min_seg=8, loc=(s * 0.56, 0.02, 0.10), rot=(0, math.pi / 2, 0), mat=blade_steel)

    # Rear armored housing & 4 thruster pods (visible on upper/lower back flanks)
    add_uv_sphere("RearHull", 0.50, segs=20, rings=14, loc=(0, 0.44, 0.08), scale=(1.08, 0.92, 0.88), mat=dark_metal)
    thruster_positions = [
        (-0.46, 0.58, 0.34, -0.12, 0.24),
        (0.46, 0.58, 0.34, -0.12, -0.24),
        (-0.44, 0.64, -0.02, 0.08, 0.20),
        (0.44, 0.64, -0.02, 0.08, -0.20),
    ]
    for idx, (tx, ty, tz, rx, rz) in enumerate(thruster_positions):
        add_cylinder(f"ThrusterPod{idx}", 0.15, 0.44, vertices=14, loc=(tx, ty, tz), rot=(math.pi / 2 + rx, 0, rz), mat=armor)
        add_torus(f"ThrusterRim{idx}", 0.15, 0.032, maj_seg=16, min_seg=8, loc=(tx, ty + 0.18, tz), rot=(math.pi / 2 + rx, 0, rz), mat=dark_metal)
        add_cylinder(f"ThrusterCore{idx}", 0.11, 0.08, vertices=14, loc=(tx, ty + 0.20, tz), rot=(math.pi / 2 + rx, 0, rz), mat=thruster_glow)

    # ------------------------------------------------------------------
    # 2. GLOWING RED SUNBURST CENTRAL EYE & 5 LOWER SENSOR PORTS
    # ------------------------------------------------------------------
    eye_y = -0.54
    eye_z = 0.02

    # Heavy circular recessed eye bezel & inner housing
    add_torus("EyeOuterBezel", 0.41, 0.072, maj_seg=32, min_seg=12, loc=(0, eye_y + 0.04, eye_z), rot=(math.pi / 2, 0, 0), mat=armor)
    add_torus("EyeInnerBezel", 0.35, 0.042, maj_seg=28, min_seg=10, loc=(0, eye_y - 0.01, eye_z), rot=(math.pi / 2, 0, 0), mat=dark_metal)

    # Convex glowing red sunburst eye dome
    add_uv_sphere("EyeGlowDome", 0.33, segs=28, rings=16, loc=(0, eye_y + 0.03, eye_z), scale=(1.0, 0.48, 1.0), mat=eye_glow)
    # Bright central hot-red pupil core
    add_uv_sphere("EyePupilCore", 0.12, segs=20, rings=12, loc=(0, eye_y - 0.11, eye_z), scale=(1.0, 0.55, 1.0), mat=eye_core)

    # 18 radial dark metallic sunburst iris ribs hugging the glowing red dome
    num_ribs = 18
    for i in range(num_ribs):
        ang = i * (2.0 * math.pi / num_ribs)
        # Midpoint along the curved dome surface from r=0.115 to r=0.335
        r_mid = 0.225
        rx = math.cos(ang) * r_mid
        rz = eye_z + math.sin(ang) * r_mid
        # Depth on the convex dome (ellipsoid scale_y=0.48, radius=0.33 -> dy ≈ -0.158 * sqrt(1 - (r/0.33)^2))
        dy_mid = -0.158 * math.sqrt(max(0.05, 1.0 - (r_mid / 0.34) ** 2))
        rib_y = eye_y + 0.03 + dy_mid - 0.008

        # Build a curved thin dark rib segment
        p_in = (math.cos(ang) * 0.105, eye_y - 0.112, eye_z + math.sin(ang) * 0.105)
        p_out = (math.cos(ang) * 0.335, eye_y + 0.018, eye_z + math.sin(ang) * 0.335)
        bm = bmesh.new()
        v0 = Vector(p_in)
        v1 = Vector(p_out)
        mid_v = Vector((rx, rib_y, rz))
        tang = Vector((-math.sin(ang), 0.0, math.cos(ang)))  # circumferential tangent
        depth_v = Vector((0, 0.024, 0))
        w_in = 0.011
        w_out = 0.020

        ring_in = [
            bm.verts.new(v0 + tang * w_in),
            bm.verts.new(v0 - tang * w_in),
            bm.verts.new(v0 - tang * w_in + depth_v),
            bm.verts.new(v0 + tang * w_in + depth_v),
        ]
        ring_mid = [
            bm.verts.new(mid_v + tang * ((w_in + w_out) * 0.5)),
            bm.verts.new(mid_v - tang * ((w_in + w_out) * 0.5)),
            bm.verts.new(mid_v - tang * ((w_in + w_out) * 0.5) + depth_v),
            bm.verts.new(mid_v + tang * ((w_in + w_out) * 0.5) + depth_v),
        ]
        ring_out = [
            bm.verts.new(v1 + tang * w_out),
            bm.verts.new(v1 - tang * w_out),
            bm.verts.new(v1 - tang * w_out + depth_v),
            bm.verts.new(v1 + tang * w_out + depth_v),
        ]
        for ra, rb in ((ring_in, ring_mid), (ring_mid, ring_out)):
            for k in range(4):
                nk = (k + 1) % 4
                bm.faces.new((ra[k], ra[nk], rb[nk], rb[k]))
        bm.faces.new(ring_in)
        bm.faces.new(list(reversed(ring_out)))
        create_mesh_object(f"EyeIrisRib{i}", bm, mat=dark_metal, smooth=False)

    # 5 Lower Sensor / Micro-Cannon Ports curving underneath the eye bezel
    port_angles_deg = [-70, -34, 0, 34, 70]
    for idx, deg in enumerate(port_angles_deg):
        rad = math.radians(deg)
        pr = 0.445
        px = math.sin(rad) * pr
        pz = eye_z - math.cos(rad) * pr - 0.01
        py = eye_y + 0.02 + abs(math.sin(rad)) * 0.07
        add_cylinder(f"LowerPort{idx}", 0.078, 0.14, vertices=14, loc=(px, py, pz), rot=(math.pi / 2, 0, 0), mat=armor)
        add_torus(f"LowerPortRim{idx}", 0.068, 0.018, maj_seg=14, min_seg=6, loc=(px, py - 0.065, pz), rot=(math.pi / 2, 0, 0), mat=dark_metal)
        add_cylinder(f"LowerPortGlow{idx}", 0.052, 0.03, vertices=12, loc=(px, py - 0.068, pz), rot=(math.pi / 2, 0, 0), mat=port_glow)

    # ------------------------------------------------------------------
    # 3. DORSAL SPIKES / CROWN CREST (TOP SPINE)
    # ------------------------------------------------------------------
    # Central spine spikes (tallest, jagged, swept back)
    dorsal_specs = [
        # (name, base, tip, wx, wy, bend)
        ("DorsalC1", (0.0, -0.02, 0.56), (0.0, 0.18, 0.56 + 0.70 * spike_scale), 0.045, 0.11, (0, -0.02, 0.03)),
        ("DorsalC2", (0.0, 0.18, 0.52), (0.0, 0.44, 0.52 + 0.78 * spike_scale), 0.048, 0.12, (0, -0.02, 0.03)),
        ("DorsalC3", (0.0, 0.36, 0.44), (0.0, 0.66, 0.44 + 0.62 * spike_scale), 0.042, 0.10, (0, -0.02, 0.02)),
    ]
    for s in (-1, 1):
        side = "R" if s > 0 else "L"
        dorsal_specs.extend([
            (f"DorsalF1{side}", (s * 0.14, 0.02, 0.54), (s * 0.24, 0.22, 0.54 + 0.54 * spike_scale), 0.036, 0.085, (s * 0.01, -0.01, 0.02)),
            (f"DorsalF2{side}", (s * 0.18, 0.24, 0.48), (s * 0.34, 0.52, 0.48 + 0.68 * spike_scale), 0.040, 0.095, (s * 0.02, -0.01, 0.02)),
            (f"DorsalF3{side}", (s * 0.30, 0.34, 0.38), (s * 0.52, 0.62, 0.38 + 0.44 * spike_scale), 0.034, 0.080, (s * 0.02, 0, 0.01)),
            (f"DorsalMini{side}", (s * 0.11, -0.14, 0.52), (s * 0.15, -0.02, 0.52 + 0.28 * spike_scale), 0.026, 0.06, (0, 0, 0.01)),
        ])
    for sname, b_loc, t_loc, wx, wy, bend in dorsal_specs:
        add_blade_spike(sname, b_loc, t_loc, width_x=wx, width_y=wy, bend_offset=bend, mat=blade_steel)

    # ------------------------------------------------------------------
    # 4. BLADED SIDE WINGS / SCYTHE FINS (LEFT & RIGHT SYMMETRICAL)
    # ------------------------------------------------------------------
    for s in (-1, 1):
        side = "R" if s > 0 else "L"
        ws = wing_span_scale

        # Mechanical wing pylon arm connecting shoulder to vertical scythe blade
        add_box(f"WingArm{side}", (0.28 * ws, 0.20, 0.20), loc=(s * 0.72 * ws, 0.02 + wing_sweep_y * 0.3, 0.12), rot=(0.05, s * -0.18, s * 0.12), bevel=0.025, mat=dark_metal)
        add_box(f"WingBracket{side}", (0.14, 0.28, 0.34), loc=(s * 0.86 * ws, -0.02 + wing_sweep_y * 0.4, 0.10), rot=(-0.15, s * 0.12, 0), bevel=0.02, mat=armor)

        # Primary tall vertical-diagonal scythe wing blade (sweeping high up-back and low down-forward)
        scythe_pts = [
            (s * 0.76 * ws, 0.26 + wing_sweep_y, 0.88),       # upper razor tip
            (s * 0.86 * ws, 0.10 + wing_sweep_y * 0.7, 0.46), # upper blade body
            (s * 0.90 * ws, -0.02 + wing_sweep_y * 0.4, 0.06),# central mount thick spine
            (s * 0.88 * ws, -0.16 + wing_sweep_y * 0.2, -0.42),# lower blade body
            (s * 0.80 * ws, -0.30, -0.96),                    # lower razor tip
        ]
        scythe_w = [0.0, 0.15, 0.20, 0.14, 0.0]
        scythe_t = [0.0, 0.045, 0.068, 0.042, 0.0]
        add_double_scythe_blade(f"ScytheWing{side}", scythe_pts, scythe_w, scythe_t, mat=blade_steel)

        # Secondary swept outer wing blade flaring outward & downward-backward
        outer_pts = [
            (s * 0.70 * ws, 0.08 + wing_sweep_y * 0.3, 0.08),
            (s * 0.98 * ws, 0.20 + wing_sweep_y * 0.6, -0.12),
            (s * 1.28 * ws, 0.36 + wing_sweep_y * 0.9, -0.38),
            (s * 1.56 * ws, 0.54 + wing_sweep_y * 1.2, -0.68),
        ]
        outer_w = [0.18, 0.22, 0.14, 0.0]
        outer_t = [0.055, 0.052, 0.032, 0.0]
        add_double_scythe_blade(f"OuterWingBlade{side}", outer_pts, outer_w, outer_t, mat=armor)

        # Upper shoulder spur fin jutting outward from the bracket
        add_blade_spike(
            f"WingSpur{side}",
            (s * 0.84 * ws, 0.08 + wing_sweep_y * 0.4, 0.24),
            (s * 1.18 * ws, 0.28 + wing_sweep_y * 0.7, 0.48),
            width_x=0.038,
            width_y=0.075,
            bend_offset=(s * 0.02, 0, 0.02),
            mat=blade_steel,
        )

        # Lower inner wing fin beneath the rear flank
        add_blade_spike(
            f"LowerFlankFin{side}",
            (s * 0.56 * ws, 0.26, -0.18),
            (s * 0.86 * ws, 0.54 + wing_sweep_y * 0.5, -0.82),
            width_x=0.036,
            width_y=0.085,
            bend_offset=(s * 0.02, 0.02, 0),
            mat=dark_metal,
        )

    # ------------------------------------------------------------------
    # 5. LOWER PRONGED / CLAWED LEGS & VENTRAL MANDIBLES
    # ------------------------------------------------------------------
    for s in (-1, 1):
        side = "R" if s > 0 else "L"

        # A) Front/Outer Curved Sickle-Claw Leg
        hip_f = (s * 0.44, -0.24 + leg_tuck_y * 0.4, -0.34)
        add_uv_sphere(f"FrontHip{side}", 0.085, segs=12, rings=8, loc=hip_f, mat=dark_metal)
        front_claw_pts = [
            hip_f,
            (s * 0.52, -0.28 + leg_tuck_y * 0.6, -0.58),
            (s * 0.54, -0.34 + leg_tuck_y * 0.8, -0.84),
            (s * 0.42, -0.36 + leg_tuck_y * 0.9, -1.10),
            (s * 0.28, -0.32 + leg_tuck_y, -1.26),
        ]
        front_claw_r = [0.062, 0.072, 0.068, 0.036, 0.0]
        add_curved_claw(f"FrontClawLeg{side}", front_claw_pts, front_claw_r, mat=blade_steel)
        # Knee guard spike on front claw
        add_blade_spike(
            f"FrontKneeGuard{side}",
            (s * 0.53, -0.31 + leg_tuck_y * 0.6, -0.62),
            (s * 0.64, -0.40 + leg_tuck_y * 0.7, -0.86),
            width_x=0.026,
            width_y=0.045,
            mat=armor,
        )

        # B) Rear/Inner Long Jointed Prong / Needle Leg
        hip_r = (s * 0.34, 0.06 + leg_tuck_y * 0.4, -0.40)
        knee_r = (s * 0.42, 0.02 + leg_tuck_y * 0.7, -0.78)
        shin_r = (s * 0.34, -0.06 + leg_tuck_y * 0.9, -1.06)
        tip_r = (s * 0.24, -0.14 + leg_tuck_y * 1.1, -1.42)

        add_uv_sphere(f"RearHip{side}", 0.09, segs=12, rings=8, loc=hip_r, mat=dark_metal)
        add_curved_claw(f"RearUpperLeg{side}", [hip_r, knee_r], [0.075, 0.088], mat=armor)
        # Chunky knee/shin mechanical cuff
        add_box(f"RearKneeCuff{side}", (0.14, 0.16, 0.22), loc=knee_r, rot=(0.18, s * -0.14, 0), bevel=0.022, mat=dark_metal)
        # Stepped needle prong lower leg
        add_curved_claw(f"RearLowerProng{side}", [knee_r, shin_r, tip_r], [0.072, 0.042, 0.0], mat=blade_steel)

    # Ventral chin mandible / armored keel fangs between the legs
    add_blade_spike("VentralFangC", (0.0, -0.14, -0.46), (0.0, -0.12, -0.90), width_x=0.055, width_y=0.085, mat=dark_metal)
    add_blade_spike("VentralFangL", (-0.12, -0.18, -0.46), (-0.16, -0.16, -0.82), width_x=0.038, width_y=0.062, mat=armor)
    add_blade_spike("VentralFangR", (0.12, -0.18, -0.46), (0.16, -0.16, -0.82), width_x=0.038, width_y=0.062, mat=armor)

    export_glb(filename)


def build_sentinel_drone():
    # Exact faithful dark metallic spiked sentinel drone from reference image
    build_spiked_sentinel_variant(
        "sentinel_drone.glb",
        hull_tint=(0.11, 0.125, 0.16, 1.0),
        dark_tint=(0.035, 0.040, 0.055, 1.0),
        edge_tint=(0.175, 0.195, 0.245, 1.0),
        eye_color=(0.95, 0.008, 0.008),
        eye_core_color=(1.0, 0.035, 0.015),
        thruster_color=(0.48, 0.90, 1.0),
        wing_span_scale=1.0,
        wing_sweep_y=0.0,
        spike_scale=1.0,
        leg_tuck_y=0.0,
    )


def build_energy_torpedo():
    # Compact high-speed seeker variant of the spiked sentinel drone (wings & legs swept back)
    build_spiked_sentinel_variant(
        "energy_torpedo.glb",
        hull_tint=(0.105, 0.115, 0.15, 1.0),
        dark_tint=(0.032, 0.036, 0.050, 1.0),
        edge_tint=(0.165, 0.180, 0.225, 1.0),
        eye_color=(1.0, 0.04, 0.008),
        eye_core_color=(1.0, 0.14, 0.02),
        thruster_color=(1.0, 0.25, 0.06),
        wing_span_scale=0.88,
        wing_sweep_y=0.22,
        spike_scale=0.92,
        leg_tuck_y=0.28,
    )


def build_stealth_fighter():
    # Elite heavy spiked sentinel drone variant (wider swept blades, taller crown)
    build_spiked_sentinel_variant(
        "stealth_fighter.glb",
        hull_tint=(0.085, 0.095, 0.135, 1.0),
        dark_tint=(0.028, 0.032, 0.046, 1.0),
        edge_tint=(0.155, 0.175, 0.235, 1.0),
        eye_color=(0.98, 0.006, 0.03),
        eye_core_color=(1.0, 0.04, 0.08),
        thruster_color=(0.72, 0.30, 1.0),
        wing_span_scale=1.18,
        wing_sweep_y=0.14,
        spike_scale=1.18,
        leg_tuck_y=0.08,
    )


def build_player_blaster():
    # Barrel pointing +Y in Blender -> -Z in glTF (pointing forward downrange from player!)
    clear_scene()
    hull = make_hull_material("BlasterHull", (0.16, 0.2, 0.28, 1.0), 0.82, 0.34, use_pbr_maps=False)
    dark = make_hull_material("BlasterDark", (0.08, 0.1, 0.14, 1.0), 0.78, 0.44, use_pbr_maps=False)
    neon_cyan = make_emissive_material("BlasterCyan", (0.05, 0.95, 1.0), 3.2)
    neon_pink = make_emissive_material("BlasterPink", (1.0, 0.12, 0.62), 2.8)

    add_box("Receiver", (0.2, 0.72, 0.22), loc=(0, 0, 0), bevel=0.02, mat=hull)
    add_box("Shroud", (0.15, 0.58, 0.08), loc=(0, 0.08, 0.14), bevel=0.01, mat=dark)
    add_box("RailTop", (0.08, 0.68, 0.065), loc=(0, 0.56, 0.085), bevel=0.01, mat=hull)
    add_box("RailBot", (0.09, 0.62, 0.065), loc=(0, 0.52, -0.065), bevel=0.01, mat=hull)
    add_cylinder("PlasmaCore", 0.036, 0.65, vertices=12, loc=(0, 0.52, 0.01), rot=(math.pi / 2, 0, 0), mat=neon_cyan)
    add_torus("MuzzleRing", 0.07, 0.015, loc=(0, 0.88, 0.01), rot=(math.pi / 2, 0, 0), mat=neon_cyan)
    for i in range(3):
        y = 0.18 - i * 0.14
        add_box(f"VentL{i}", (0.02, 0.06, 0.09), loc=(-0.11, y, 0.02), bevel=0.004, mat=neon_pink)
        add_box(f"VentR{i}", (0.02, 0.06, 0.09), loc=(0.11, y, 0.02), bevel=0.004, mat=neon_pink)

    export_glb("player_blaster.glb")


def build_shield_projector():
    # Gauntlet pointing +Y in Blender -> -Z in glTF (pointing forward from player!)
    clear_scene()
    hull = make_hull_material("GauntletHull", (0.16, 0.2, 0.28, 1.0), 0.84, 0.34, use_pbr_maps=False)
    neon_cyan = make_emissive_material("GauntletCyan", (0.08, 0.95, 1.0), 3.2)

    add_box("Bracer", (0.22, 0.56, 0.16), loc=(0, 0, 0), bevel=0.025, mat=hull)
    add_cylinder("EmitterDish", 0.2, 0.06, vertices=6, loc=(0, 0.3, 0.02), rot=(math.pi / 2, 0, 0), mat=hull)
    add_torus("EmitterRing", 0.17, 0.022, loc=(0, 0.34, 0.02), rot=(math.pi / 2, 0, 0), mat=neon_cyan)
    add_icosphere("EmitterCore", 0.07, subdiv=1, loc=(0, 0.34, 0.02), scale=(1, 0.5, 1), mat=neon_cyan)

    export_glb("shield_projector.glb")


if __name__ == "__main__":
    build_sentinel_drone()
    build_energy_torpedo()
    build_stealth_fighter()
    build_player_blaster()
    build_shield_projector()
    print("Re-exported Y-up / Z-forward .glb models.")
