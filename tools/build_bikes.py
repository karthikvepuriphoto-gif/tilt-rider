
import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix, Euler

OUT_DIR = "/workspace/tiltrider/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mat(name, color, metallic=0.0, roughness=0.5, emission=None, em_strength=0.0, alpha=1.0):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and em_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else 'HASHED'
    return m

def create_materials():
    return {
        "paint": make_mat("PaintMat", (0.85, 0.14, 0.18), metallic=0.45, roughness=0.20),
        "accent": make_mat("PaintAccentMat", (0.85, 0.14, 0.18), metallic=0.50, roughness=0.22),
        "chrome": make_mat("ChromeMat", (0.86, 0.89, 0.93), metallic=0.95, roughness=0.12),
        "gold": make_mat("GoldMat", (0.95, 0.74, 0.24), metallic=0.90, roughness=0.18),
        "dark": make_mat("DarkMetalMat", (0.12, 0.13, 0.16), metallic=0.60, roughness=0.42),
        "tyre": make_mat("TyreMat", (0.07, 0.075, 0.085), metallic=0.02, roughness=0.88),
        "seat": make_mat("SeatMat", (0.08, 0.08, 0.10), metallic=0.04, roughness=0.72),
        "glass": make_mat("GlassMat", (0.55, 0.80, 0.98), metallic=0.15, roughness=0.06, alpha=0.48),
        "visor": make_mat("VisorMat", (0.04, 0.06, 0.10), metallic=0.35, roughness=0.05),
        "headlight": make_mat("HeadlightMat", (1.0, 0.97, 0.86), metallic=0.1, roughness=0.1, emission=(1.0, 0.95, 0.78), em_strength=2.5),
        "taillight": make_mat("TaillightMat", (1.0, 0.08, 0.08), metallic=0.1, roughness=0.15, emission=(1.0, 0.06, 0.06), em_strength=2.2),
        "helmet": make_mat("HelmetMat", (0.95, 0.95, 0.97), metallic=0.25, roughness=0.14),
        "jacket": make_mat("JacketMat", (0.08, 0.08, 0.10), metallic=0.06, roughness=0.58),
        "stripe": make_mat("JacketStripeMat", (0.95, 0.95, 0.97), metallic=0.08, roughness=0.45),
        "pants": make_mat("PantsMat", (0.12, 0.16, 0.26), metallic=0.03, roughness=0.76),
        "glove": make_mat("GloveMat", (0.10, 0.10, 0.12), metallic=0.05, roughness=0.70),
    }

def set_smooth(obj):
    if obj.type != 'MESH':
        return
    for p in obj.data.polygons:
        p.use_smooth = True

def add_subsurf(obj, levels=2):
    if levels <= 0:
        return
    m = obj.modifiers.new("Subsurf", 'SUBSURF')
    m.levels = levels
    m.render_levels = levels

def apply_modifiers(obj):
    bpy.context.view_layer.objects.active = obj
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)

def new_empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    if parent:
        e.parent = parent
    return e

def add_mesh_obj(name, bm, mat, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), subsurf=0):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj.location = loc
    obj.rotation_euler = rot
    if parent:
        obj.parent = parent
    if subsurf > 0:
        add_subsurf(obj, subsurf)
        apply_modifiers(obj)
    set_smooth(obj)
    return obj

def loft_profile(name, sections, mat, parent=None, subsurf=1, cap_ends=True):
    """
    sections: list of (y, z_center, half_w, half_h, top_round, bot_round)
    Creates a smooth sculpted lofted shell along Blender +Y (bike forward) with clean UVs.
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    n_seg = 16 if subsurf >= 2 else 12
    ys = [s[0] for s in sections]
    y_min, y_max = min(ys), max(ys)
    y_span = max(0.01, y_max - y_min)
    max_hw = max(s[2] for s in sections) or 0.25
    for (y, zc, hw, hh, tr, br) in sections:
        ring = []
        for k in range(n_seg):
            a = (k / n_seg) * math.pi * 2.0
            ca, sa = math.cos(a), math.sin(a)
            rx = ca * hw
            rz = sa * hh * (tr if sa >= 0 else br)
            v = bm.verts.new((rx, y, zc + rz))
            ring.append(v)
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    if cap_ends:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            # U runs across X (0.5 = bike centerline so stripes sit dead center!), V runs along Y
            u = 0.5 + (co.x / (max_hw * 2.1))
            v = (co.y - y_min) / y_span
            loop[uv_layer].uv = (u, v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add_mesh_obj(name, bm, mat, parent=parent, subsurf=subsurf)

def make_tube(name, pts, radius, mat, parent=None, segs=10, r_end=None):
    """Creates a smooth tube following a 3D polyline pts."""
    bm = bmesh.new()
    rings = []
    n = len(pts)
    for idx, p in enumerate(pts):
        p = Vector(p)
        if idx == 0:
            t = (Vector(pts[1]) - p).normalized()
        elif idx == n - 1:
            t = (p - Vector(pts[n - 2])).normalized()
        else:
            t = (Vector(pts[idx + 1]) - Vector(pts[idx - 1])).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        u = t.cross(up).normalized()
        v = t.cross(u).normalized()
        rad = radius if r_end is None else radius + (r_end - radius) * (idx / max(1, n - 1))
        ring = []
        for k in range(segs):
            a = (k / segs) * math.pi * 2.0
            pos = p + (u * math.cos(a) + v * math.sin(a)) * rad
            ring.append(bm.verts.new(pos))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(segs):
            kn = (k + 1) % segs
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add_mesh_obj(name, bm, mat, parent=parent)

def make_box(name, size, loc, rot, mat, parent=None, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    return add_mesh_obj(name, bm, mat, parent=parent, loc=loc, rot=rot)

def make_cyl(name, r1, r2, depth, segs, loc, rot, mat, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    return add_mesh_obj(name, bm, mat, parent=parent, loc=loc, rot=rot)

def make_capsule(name, radius, length, loc, rot, mat, parent=None, segs=12):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=8, radius=radius)
    half = max(0.01, (length - 2 * radius) * 0.5)
    for v in bm.verts:
        if v.co.z > 0:
            v.co.z += half
        else:
            v.co.z -= half
    return add_mesh_obj(name, bm, mat, parent=parent, loc=loc, rot=rot)

def make_wheel(name, wr, width, mats, parent, loc, detail=True, is_rear=False, knobby=False):
    grp = new_empty(name, loc=loc, parent=parent)
    n_maj = 36 if detail else 14
    n_min = 16 if detail else 7
    tube_r = width * 0.50
    maj_r = wr - tube_r

    # Sculpted tire torus around X axis (wheel rolls around local X)
    bm = bmesh.new()
    rings = []
    for i in range(n_maj):
        a = (i / n_maj) * math.pi * 2.0
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(n_min):
            b = (j / n_min) * math.pi * 2.0
            cb, sb = math.cos(b), math.sin(b)
            # slightly squarer sidewall + rounded crown
            r_local = maj_r + cb * tube_r
            x_local = sb * (width * 0.52)
            # subtle tread bump on outer crown
            tread = 0.0
            if detail and cb > 0.35:
                tread = (0.012 if knobby else 0.005) * (1.0 if ((i + (j % 2)) % 2 == 0) else -0.3)
            v = bm.verts.new((x_local, ca * (r_local + tread), sa * (r_local + tread)))
            ring.append(v)
        rings.append(ring)
    for i in range(n_maj):
        r0, r1 = rings[i], rings[(i + 1) % n_maj]
        for j in range(n_min):
            jn = (j + 1) % n_min
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add_mesh_obj(name + "_Tyre", bm, mats["tyre"], parent=grp)

    # Alloy wheel rim barrel
    rim_r = maj_r - tube_r * 0.15
    make_cyl(name + "_Rim", rim_r, rim_r, width * 0.62, 20 if detail else 10, (0, 0, 0), (0, math.pi / 2, 0), mats["dark"], parent=grp)
    # Chrome rim lip rings
    for sx in (-1, 1):
        make_cyl(name + f"_Lip{sx}", rim_r * 1.03, rim_r * 1.03, 0.016, 20 if detail else 10, (sx * width * 0.30, 0, 0), (0, math.pi / 2, 0), mats["chrome"], parent=grp)

    # 5-spoke split alloy spokes
    n_spokes = 5 if detail else 3
    for k in range(n_spokes):
        ang = (k / n_spokes) * math.pi * 2.0
        for s_off in ((-0.08, 0.08) if detail else (0.0,)):
            a2 = ang + s_off
            cy, cz = math.cos(a2) * rim_r * 0.50, math.sin(a2) * rim_r * 0.50
            make_box(name + f"_Spoke_{k}", (0.022, rim_r * 0.88, 0.028), (0, cy, cz), (a2, 0, 0), mats["chrome"], parent=grp)

    # Central hub + axle nut
    make_cyl(name + "_Hub", rim_r * 0.28, rim_r * 0.28, width * 0.78, 12, (0, 0, 0), (0, math.pi / 2, 0), mats["chrome"], parent=grp)

    # Brake disc rotor(s) + caliper
    disc_sides = (-1, 1) if (detail and not is_rear) else (1,)
    for sx in disc_sides:
        make_cyl(name + f"_Disc_{sx}", rim_r * 0.74, rim_r * 0.74, 0.012, 18 if detail else 10, (sx * (width * 0.38), 0, 0), (0, math.pi / 2, 0), mats["chrome"], parent=grp)
    if is_rear:
        # Rear toothed sprocket on left side (-X)
        make_cyl(name + "_Sprocket", rim_r * 0.52, rim_r * 0.52, 0.014, 16 if detail else 8, (-width * 0.42, 0, 0), (0, math.pi / 2, 0), mats["gold"], parent=grp)

    return grp

def build_rider(parent, mats, seat_z, bar_y, bar_z, tuck, detail=True):
    """
    Models an athletic kid-friendly stylized-realistic motorcycle rider.
    Keeps exact hinged leg hierarchy (LegL_Hip -> Thigh -> Knee -> Shin -> Boot)
    so Tilt Rider's kick animation works without changing a single line of physics!
    """
    rider = new_empty("RiderRoot", (0, 0, 0), parent=parent)
    torso = new_empty("RiderTorso", (0, -0.20, seat_z + 0.05), parent=rider)
    # In Blender +Y forward, leaning forward is rotating around -X (pitch forward toward +Y)
    torso.rotation_euler = (-tuck, 0, 0)

    sub = 1 if detail else 0
    # Sculpted leather racing jacket torso (wider shoulders, tapered waist, racing back hump)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14 if detail else 8, v_segments=10 if detail else 6, radius=1.0)
    for v in bm.verts:
        # z from -1..1 -> 0..0.58
        zn = (v.co.z + 1.0) * 0.5
        w = 0.17 + 0.08 * math.sin(zn * math.pi * 0.85)
        d = 0.12 + 0.03 * math.sin(zn * math.pi)
        v.co.x *= w
        v.co.y *= d
        v.co.z = zn * 0.56
    add_mesh_obj("TorsoMesh", bm, mats["jacket"], parent=torso, subsurf=sub)

    # White chest/back racing stripe band
    make_box("JacketStripe", (0.41, 0.25, 0.07), (0, 0.0, 0.36), (0, 0, 0), mats["stripe"], parent=torso, bevel=0.02)
    # Aero racing speed hump on upper back (-Y in Blender is back)
    make_capsule("AeroHump", 0.075, 0.24, (0, -0.11, 0.42), (0.25, 0, 0), mats["stripe"], parent=torso, segs=10 if detail else 6)
    # Shoulder armor caps
    for sx in (-1, 1):
        make_capsule(f"Shoulder_{sx}", 0.075, 0.16, (sx * 0.21, 0.01, 0.47), (0, math.pi / 2, 0), mats["jacket"], parent=torso, segs=10 if detail else 6)

    # Neck collar
    make_cyl("Neck", 0.065, 0.075, 0.09, 10, (0, 0.01, 0.58), (0, 0, 0), mats["dark"], parent=torso)

    # Full-face sculpted racing helmet (+Y is front face)
    bm_h = bmesh.new()
    bmesh.ops.create_uvsphere(bm_h, u_segments=16 if detail else 10, v_segments=12 if detail else 8, radius=1.0)
    for v in bm_h.verts:
        # slightly elongated front chin bar (+Y) and aerodynamic rear spoiler (-Y)
        v.co.x *= 0.175
        v.co.y *= 0.215 if v.co.y > 0 else 0.205
        v.co.z *= 0.185
        if v.co.y > 0.10 and v.co.z < -0.02:
            v.co.y += 0.035  # chin guard
        if v.co.y < -0.10 and v.co.z > 0.02:
            v.co.y -= 0.03   # rear aero tail
    add_mesh_obj("HelmetShell", bm_h, mats["helmet"], parent=torso, loc=(0, 0.03, 0.74), subsurf=sub)

    # Curved dark reflective visor
    bm_v = bmesh.new()
    bmesh.ops.create_uvsphere(bm_v, u_segments=14 if detail else 8, v_segments=8 if detail else 6, radius=1.0)
    for v in bm_v.verts:
        v.co.x *= 0.168
        v.co.y *= 0.135
        v.co.z *= 0.068
    add_mesh_obj("HelmetVisor", bm_v, mats["visor"], parent=torso, loc=(0, 0.115, 0.745))
    # Helmet top aero fin
    make_box("HelmetFin", (0.036, 0.24, 0.035), (0, -0.01, 0.925), (-0.12, 0, 0), mats["accent"], parent=torso, bevel=0.01)

    # Arms from shoulders to handlebar grips
    for sx in (-1, 1):
        sh = Vector((sx * 0.22, -0.20 + 0.50 * math.sin(tuck), seat_z + 0.05 + 0.50 * math.cos(tuck)))
        hd = Vector((sx * 0.28, bar_y, bar_z))
        elbow = sh.lerp(hd, 0.48) + Vector((sx * 0.06, -0.03, -0.07))
        make_tube(f"Arm_{sx}", [sh, elbow, hd], 0.056, mats["jacket"], parent=rider, segs=10 if detail else 6, r_end=0.044)
        make_capsule(f"Glove_{sx}", 0.052, 0.12, hd, (0, math.pi / 2, 0), mats["glove"], parent=rider, segs=8 if detail else 6)

    # Hinged legs (exact pivot names for runtime kick animation!)
    for sx, side_tag in ((-1, "L"), (1, "R")):
        hip = new_empty(f"Leg{side_tag}_Hip", (sx * 0.17, -0.16, seat_z + 0.04), parent=rider)
        thigh = new_empty(f"Leg{side_tag}_Thigh", (0, 0, 0), parent=hip)
        # In Blender local -Z is down (maps to Three.js local -Y!)
        make_capsule(f"ThighMesh_{side_tag}", 0.078, 0.42, (0, 0, -0.20), (0, 0, 0), mats["pants"], parent=thigh, segs=10 if detail else 6)
        knee = new_empty(f"Leg{side_tag}_Knee", (0, 0, -0.40), parent=thigh)
        make_capsule(f"KneePad_{side_tag}", 0.056, 0.11, (0, 0.035, 0), (0, 0, 0), mats["dark"], parent=knee, segs=8 if detail else 6)
        shin = new_empty(f"Leg{side_tag}_Shin", (0, 0, 0), parent=knee)
        make_capsule(f"ShinMesh_{side_tag}", 0.062, 0.38, (0, 0, -0.18), (0, 0, 0), mats["pants"], parent=shin, segs=10 if detail else 6)
        boot = new_empty(f"Leg{side_tag}_Boot", (0, 0, -0.38), parent=shin)
        make_box(f"BootMesh_{side_tag}", (0.12, 0.28, 0.11), (0, 0.05, -0.02), (0, 0, 0), mats["dark"], parent=boot, bevel=0.025)

    return rider

def bake_fast_ao_vertex_colors(root_objects):
    """
    Computes clean vertical + cavity ambient occlusion into a sRGB vertex color
    attribute 'Col' so Three.js automatically multiplies AO onto live shop paints!
    """
    for obj in root_objects:
        if obj.type != 'MESH':
            continue
        mesh = obj.data
        if not mesh.color_attributes:
            mesh.color_attributes.new(name="Col", type='BYTE_COLOR', domain='CORNER')
        col_attr = mesh.color_attributes.active_color
        mw = obj.matrix_world
        # Compute per-vertex AO factor from world height + normal facing + inward proximity
        v_ao = {}
        for v in mesh.vertices:
            wp = mw @ v.co
            wn = (mw.to_3x3() @ v.normal).normalized()
            # Ground bounce occlusion + subtle top-down directional ambient
            h_fac = min(1.0, max(0.0, wp.z / 0.85))
            up_fac = wn.z * 0.5 + 0.5
            # Darken underbelly/inner engine cavity slightly, keep upper paint bright and clean
            inner = max(0.0, 1.0 - abs(wp.x) * 2.2) * (1.0 - h_fac) * 0.22
            ao = 0.68 + 0.22 * up_fac + 0.14 * h_fac - inner
            ao = min(1.0, max(0.55, ao))
            v_ao[v.index] = ao
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                a = v_ao[vi]
                col_attr.data[li].color = (a, a, a, 1.0)

def build_sport_bike(style="sport", detail=True):
    clear_scene()
    mats = create_materials()
    root = new_empty("BikeRoot", (0, 0, 0))
    body = new_empty("BikeBody", (0, 0, 0), parent=root)

    sub = 2 if detail else 0
    if style == "cruiser":
        wr, wb, fw, rw = 0.34, 1.66, 0.15, 0.20
        seat_z, bar_y, bar_z, tuck = wr + 0.48, 0.36, wr + 0.96, 0.12
    elif style == "street":
        wr, wb, fw, rw = 0.35, 1.44, 0.14, 0.17
        seat_z, bar_y, bar_z, tuck = wr + 0.60, 0.46, wr + 0.88, 0.26
    else:
        wr, wb, fw, rw = 0.32, 1.48, 0.14, 0.19
        seat_z, bar_y, bar_z, tuck = wr + 0.64, 0.48, wr + 0.66, 0.64

    # Wheels (Front at +wb/2, Rear at -wb/2)
    make_wheel("WheelFront", wr, fw, mats, root, (0, wb * 0.5, wr), detail=detail, is_rear=False, knobby=(style == "street"))
    make_wheel("WheelRear", wr, rw, mats, root, (0, -wb * 0.5, wr), detail=detail, is_rear=True, knobby=(style == "street"))

    # Upside-down front forks + triple clamps + front brake calipers
    fork_top = Vector((0, wb * 0.5 - 0.22, wr + 0.66))
    fork_bot = Vector((0, wb * 0.5, wr))
    for sx in (-1, 1):
        p_top = fork_top + Vector((sx * 0.115, 0, 0))
        p_mid = fork_top.lerp(fork_bot, 0.48) + Vector((sx * 0.115, 0, 0))
        p_bot = fork_bot + Vector((sx * 0.115, 0, 0))
        make_tube(f"ForkUpper_{sx}", [p_top, p_mid], 0.032, mats["gold"] if style == "sport" else mats["chrome"], parent=body, segs=10 if detail else 6)
        make_tube(f"ForkLower_{sx}", [p_mid, p_bot], 0.023, mats["chrome"], parent=body, segs=10 if detail else 6)
        # Brake caliper at front disc
        make_box(f"CaliperF_{sx}", (0.045, 0.09, 0.07), (sx * 0.09, wb * 0.5 - 0.13, wr + 0.06), (0.3, 0, 0), mats["gold"], parent=body, bevel=0.01)
    # Triple clamp & steering head
    make_box("TripleClamp", (0.28, 0.09, 0.035), (0, fork_top.y, fork_top.z), (0.32, 0, 0), mats["dark"], parent=body, bevel=0.008)

    # Engine block, cylinder fins, radiator, trellis frame
    make_box("EngineBlock", (0.28, 0.46, 0.30), (0, 0.02, wr + 0.18), (0, 0, 0), mats["dark"], parent=body, bevel=0.03)
    make_cyl("ClutchCover", 0.11, 0.10, 0.32, 12, (0, 0.0, wr + 0.13), (0, math.pi / 2, 0), mats["chrome"], parent=body)
    make_box("Radiator", (0.28, 0.05, 0.24), (0, 0.36, wr + 0.20), (-0.28, 0, 0), mats["dark"], parent=body, bevel=0.01)

    # Rear swingarm + rear mono-shock + chain & front sprocket
    for sx in (-1, 1):
        make_tube(f"Swingarm_{sx}", [(sx * 0.12, -0.14, wr + 0.06), (sx * 0.13, -wb * 0.5, wr)], 0.032, mats["dark"], parent=body, segs=8 if detail else 6)
    make_tube("RearShock", [(0, -0.22, wr + 0.09), (0, -0.08, wr + 0.36)], 0.034, mats["gold"], parent=body, segs=8 if detail else 6)
    # Chain runs on left side (-X) from engine front sprocket to rear wheel sprocket
    make_tube("ChainTop", [(-0.11, -0.10, wr + 0.11), (-0.10, -wb * 0.5, wr + 0.11)], 0.012, mats["dark"], parent=body, segs=6)
    make_tube("ChainBot", [(-0.11, -0.10, wr - 0.04), (-0.10, -wb * 0.5, wr - 0.09)], 0.012, mats["dark"], parent=body, segs=6)

    # Swept exhaust headers + angled muffler canister
    if style == "cruiser":
        for sx in (-1, 1):
            make_tube(f"Exhaust_{sx}", [(sx * 0.14, 0.20, wr + 0.12), (sx * 0.20, -0.05, wr - 0.02), (sx * 0.21, -wb * 0.52, wr - 0.01)], 0.038, mats["chrome"], parent=body, segs=10 if detail else 6, r_end=0.048)
    else:
        for sx in (1, -1) if detail else (1,):
            make_tube(f"ExhaustHeader_{sx}", [(sx * 0.12, 0.22, wr + 0.10), (sx * 0.16, -0.10, wr - 0.04), (sx * 0.18, -0.34, wr + 0.06)], 0.026, mats["chrome"], parent=body, segs=8 if detail else 6)
            make_tube(f"ExhaustCan_{sx}", [(sx * 0.18, -0.34, wr + 0.06), (sx * 0.20, -wb * 0.5 - 0.08, wr + 0.22)], 0.048, mats["chrome"], parent=body, segs=10 if detail else 6, r_end=0.054)
            make_tube(f"ExhaustTip_{sx}", [(sx * 0.20, -wb * 0.5 - 0.08, wr + 0.22), (sx * 0.20, -wb * 0.5 - 0.14, wr + 0.25)], 0.042, mats["dark"], parent=body, segs=8 if detail else 6, r_end=0.034)

    # Style-specific sculpted bodywork (lofted & subdivided!)
    if style == "sport":
        # Sculpted aerodynamic nose cowl + full side fairings
        loft_profile("NoseFairing", [
            (0.92, wr + 0.48, 0.06, 0.07, 1.0, 0.9),
            (0.76, wr + 0.52, 0.20, 0.17, 1.1, 0.9),
            (0.54, wr + 0.50, 0.25, 0.24, 1.1, 1.0),
            (0.24, wr + 0.42, 0.24, 0.24, 1.0, 1.0),
            (-0.08, wr + 0.30, 0.20, 0.16, 0.9, 0.9),
        ], mats["paint"], parent=body, subsurf=sub)
        # Sculpted teardrop fuel tank
        loft_profile("FuelTank", [
            (0.46, wr + 0.56, 0.14, 0.08, 1.1, 0.7),
            (0.28, wr + 0.64, 0.22, 0.14, 1.15, 0.75),
            (0.06, wr + 0.64, 0.21, 0.14, 1.1, 0.75),
            (-0.14, wr + 0.56, 0.15, 0.09, 1.0, 0.8),
        ], mats["paint"], parent=body, subsurf=sub)
        # Upswept sharp racing tail cowl
        loft_profile("TailCowl", [
            (-0.24, wr + 0.56, 0.16, 0.08, 1.0, 0.9),
            (-0.48, wr + 0.62, 0.17, 0.09, 1.1, 0.85),
            (-0.76, wr + 0.69, 0.12, 0.07, 1.1, 0.8),
            (-0.92, wr + 0.73, 0.05, 0.035, 1.0, 0.8),
        ], mats["paint"], parent=body, subsurf=sub)
        # Lower aero belly pan
        make_box("BellyPan", (0.30, 0.70, 0.14), (0, 0.08, wr - 0.02), (0.06, 0, 0), mats["dark"], parent=body, bevel=0.04)
        # Front fender hugging tire
        loft_profile("FrontFender", [
            (wb * 0.5 + 0.24, wr + 0.28, 0.08, 0.03, 1.1, 0.6),
            (wb * 0.5 + 0.04, wr + 0.36, 0.095, 0.035, 1.1, 0.6),
            (wb * 0.5 - 0.20, wr + 0.30, 0.085, 0.03, 1.1, 0.6),
        ], mats["accent"], parent=body, subsurf=1 if detail else 0)
        # Curved bubble tinted windscreen
        loft_profile("Windscreen", [
            (0.84, wr + 0.58, 0.11, 0.03, 1.2, 0.5),
            (0.64, wr + 0.74, 0.17, 0.05, 1.3, 0.5),
            (0.46, wr + 0.82, 0.15, 0.03, 1.2, 0.5),
        ], mats["glass"], parent=body, subsurf=1 if detail else 0)
        # Side mirrors on stalks
        for sx in (-1, 1):
            make_tube(f"MirrorStalk_{sx}", [(sx * 0.18, 0.64, wr + 0.72), (sx * 0.34, 0.66, wr + 0.82)], 0.012, mats["dark"], parent=body, segs=6)
            make_box(f"MirrorHead_{sx}", (0.11, 0.05, 0.065), (sx * 0.36, 0.66, wr + 0.83), (0, 0, -sx * 0.25), mats["dark"], parent=body, bevel=0.015)
        # Twin recessed LED headlights + LED taillight bar
        for sx in (-0.11, 0.11):
            make_box(f"Headlight_{sx}", (0.09, 0.05, 0.045), (sx, 0.90, wr + 0.50), (-0.2, 0, sx * 0.4), mats["headlight"], parent=body, bevel=0.01)
        make_box("Taillight", (0.15, 0.04, 0.045), (0, -0.91, wr + 0.72), (0.2, 0, 0), mats["taillight"], parent=body, bevel=0.01)

    elif style == "cruiser":
        # Sculpted teardrop cruiser tank
        loft_profile("FuelTank", [
            (0.48, wr + 0.52, 0.16, 0.10, 1.2, 0.7),
            (0.24, wr + 0.60, 0.26, 0.16, 1.2, 0.7),
            (-0.04, wr + 0.54, 0.20, 0.12, 1.1, 0.7),
            (-0.22, wr + 0.46, 0.13, 0.07, 1.0, 0.8),
        ], mats["paint"], parent=body, subsurf=sub)
        # Curved rear fender + front fender
        loft_profile("RearFender", [
            (-0.46, wr + 0.42, 0.14, 0.05, 1.2, 0.6),
            (-0.74, wr + 0.46, 0.16, 0.06, 1.2, 0.6),
            (-1.02, wr + 0.34, 0.15, 0.05, 1.1, 0.6),
        ], mats["paint"], parent=body, subsurf=1 if detail else 0)
        loft_profile("FrontFender", [
            (wb * 0.5 + 0.26, wr + 0.28, 0.09, 0.04, 1.1, 0.6),
            (wb * 0.5, wr + 0.38, 0.10, 0.045, 1.1, 0.6),
            (wb * 0.5 - 0.24, wr + 0.32, 0.09, 0.04, 1.1, 0.6),
        ], mats["accent"], parent=body, subsurf=1 if detail else 0)
        # Classic round chrome headlight + taillight
        make_cyl("HeadlightBucket", 0.11, 0.08, 0.14, 14, (0, 0.76, wr + 0.64), (math.pi / 2, 0, 0), mats["chrome"], parent=body)
        make_cyl("HeadlightLens", 0.095, 0.095, 0.03, 14, (0, 0.83, wr + 0.64), (math.pi / 2, 0, 0), mats["headlight"], parent=body)
        make_box("Taillight", (0.14, 0.05, 0.06), (0, -0.98, wr + 0.42), (0.3, 0, 0), mats["taillight"], parent=body, bevel=0.01)

    else:  # street / dirt
        # Compact dirt/street tank + side shrouds
        loft_profile("FuelTank", [
            (0.42, wr + 0.56, 0.15, 0.09, 1.1, 0.8),
            (0.18, wr + 0.62, 0.19, 0.12, 1.1, 0.8),
            (-0.10, wr + 0.56, 0.14, 0.08, 1.0, 0.8),
        ], mats["paint"], parent=body, subsurf=sub)
        # High motocross front & rear fenders
        make_box("HighFrontFender", (0.20, 0.54, 0.04), (0, wb * 0.5 - 0.04, wr + 0.54), (-0.18, 0, 0), mats["paint"], parent=body, bevel=0.015)
        make_box("HighRearFender", (0.18, 0.56, 0.04), (0, -wb * 0.5 + 0.02, wr + 0.56), (0.22, 0, 0), mats["paint"], parent=body, bevel=0.015)
        # Front number plate + LED headlight
        make_box("NumberPlate", (0.24, 0.06, 0.28), (0, 0.66, wr + 0.72), (0.28, 0, 0), mats["accent"], parent=body, bevel=0.018)
        make_box("Headlight", (0.16, 0.05, 0.09), (0, 0.70, wr + 0.72), (0.28, 0, 0), mats["headlight"], parent=body, bevel=0.01)
        make_box("Taillight", (0.14, 0.04, 0.05), (0, -wb * 0.5 - 0.22, wr + 0.62), (0.2, 0, 0), mats["taillight"], parent=body, bevel=0.01)

    # Contoured saddle seat
    loft_profile("Seat", [
        (-0.04, seat_z - 0.03, 0.12, 0.045, 1.0, 0.8),
        (-0.24, seat_z - 0.04, 0.15, 0.055, 1.0, 0.8),
        (-0.46, seat_z - 0.01, 0.14, 0.05, 1.1, 0.8),
    ], mats["seat"], parent=body, subsurf=1 if detail else 0)

    # Handlebars + grips
    make_tube("Handlebars", [(-0.34, bar_y, bar_z), (-0.12, fork_top.y, fork_top.z + 0.03), (0.12, fork_top.y, fork_top.z + 0.03), (0.34, bar_y, bar_z)], 0.018, mats["chrome"] if style == "cruiser" else mats["dark"], parent=body, segs=8 if detail else 6)
    for sx in (-1, 1):
        make_cyl(f"Grip_{sx}", 0.024, 0.024, 0.13, 8, (sx * 0.29, bar_y, bar_z), (0, math.pi / 2, 0), mats["glove"], parent=body)

    # Sculpted Rider with hinged legs
    build_rider(root, mats, seat_z, bar_y, bar_z, tuck, detail=detail)

    # Update transforms and bake smooth AO into vertex colors
    bpy.context.view_layer.update()
    all_objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    bake_fast_ao_vertex_colors(all_objs)

    # Count total triangles
    tris = 0
    for o in all_objs:
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    return tris

def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_apply=True,
        export_yup=True,
    )
    return path, os.path.getsize(path)

jobs = [
    ("sport", True, "bike_sport.glb"),
    ("cruiser", True, "bike_cruiser.glb"),
    ("street", True, "bike_street.glb"),
    ("sport", False, "bike_ai_lod.glb"),
]
for style, detail, fname in jobs:
    tris = build_sport_bike(style=style, detail=detail)
    p, sz = export_glb(fname)
    print(f"EXPORTED {fname}: {tris} tris, {sz/1024:.1f} KB")
