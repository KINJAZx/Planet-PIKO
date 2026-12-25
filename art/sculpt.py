"""Modelling helpers for the Planet Piko kit: distance-field sculpting, lathes, tubes, boards, baked occlusion."""
import bpy as b, math, sys
import numpy as np
from math import pi, sin, cos
from mathutils import Vector
try: import openvdb as vdb
except ImportError: import pyopenvdb as vdb
rng = np.random.default_rng(3)
R = lambda a=0., c=1.: float(rng.uniform(a, c))
V = lambda *a: np.array(a, float)
def lin(h): return np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)])
def unit(v): v = np.asarray(v, float); return v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
mix = lambda a, c, t: a + (c - a) * t
step = lambda a, c, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (c - a), 0, 1))

# ---------------------------------------------------------------- materials
SPEC = {  # roughness, metallic, coat, emission
 "FFBC22": (.32, 0, .9, 0), "D7E0E2": (.14, 1, 0, 0), "272437": (.86, 0, 0, 0), "893D22": (.5, 0, .15, 0), "FFF1A2": (.4, 0, 0, 1.2),
 "E02018": (.22, 0, .8, .25), "1B4B55": (.08, .1, 1, 0), "15101C": (.12, 0, 1, 0), "E9B949": (.25, 1, 0, 0), "FFD21E": (.34, 0, .55, 0)}
mats = {}
def mat(name, **kw):
    if name in mats: return mats[name]
    m = b.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes.get("Principled BSDF")
    hexa = kw.get("hex", name if len(name) == 6 else "FFFFFF"); c = tuple(lin(hexa)) + (1,); ro, me, co, em = SPEC.get(name, (kw.get("rough", .62), kw.get("metal", 0), kw.get("coat", 0), kw.get("glow", 0)))
    p.inputs["Base Color"].default_value = c; p.inputs["Roughness"].default_value = ro; p.inputs["Metallic"].default_value = me
    p.inputs["Coat Weight"].default_value = co; p.inputs["Coat Roughness"].default_value = .06
    if em: p.inputs["Emission Color"].default_value = c; p.inputs["Emission Strength"].default_value = em
    if "alpha" in kw: p.inputs["Alpha"].default_value = kw["alpha"]; m.surface_render_method = "BLENDED"
    # Vertex colour multiplies the base in Cycles exactly as COLOR_0 does in the browser.
    t = m.node_tree; a = t.nodes.new("ShaderNodeVertexColor"); a.layer_name = "Col"; x = t.nodes.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"
    x.inputs[0].default_value = 1; x.inputs[6].default_value = c; t.links.new(a.outputs[0], x.inputs[7]); m["tint"] = True; m["base"] = list(c)
    mats[name] = m; m["mix"] = x.name; return m
def wire(on):
    """Connect tint nodes for rendering, disconnect them for a clean glTF base colour factor."""
    for m in mats.values():
        t = m.node_tree; p = t.nodes.get("Principled BSDF"); s = p.inputs["Base Color"]
        for l in list(s.links): t.links.remove(l)
        if on: t.links.new(t.nodes[m["mix"]].outputs[2], s)
        else: s.default_value = tuple(m["base"])
WHITE = "Painted"

# ---------------------------------------------------------------- mesh plumbing
class Kit: root = None
def node(name, pos=(0, 0, 0), parent=None):
    o = b.data.objects.new(name, None); b.context.scene.collection.objects.link(o); o.parent = parent; o.location = pos; return o
def mesh(name, v, f, material, parent=None, tint=None, normals=None, smooth=True, uv=None, pos=(0, 0, 0)):
    m = b.data.meshes.new(name); m.from_pydata(np.asarray(v, float).tolist(), [], [list(map(int, q)) for q in f])
    ms = material if isinstance(material, (list, tuple)) else [material]
    for k in ms: m.materials.append(mat(k))
    m.polygons.foreach_set("use_smooth", np.full(len(m.polygons), smooth))
    a = m.color_attributes.new("Col", "FLOAT_COLOR", "CORNER"); loops = np.empty(len(m.loops), int); m.loops.foreach_get("vertex_index", loops)
    c = np.ones((len(m.vertices), 3)) if tint is None else np.broadcast_to(np.asarray(tint, float), (len(m.vertices), 3))
    a.data.foreach_set("color", np.concatenate([c[loops], np.ones((len(loops), 1))], 1).astype(np.float32).ravel()); m.color_attributes.active_color = a
    u = m.uv_layers.new(name="UVMap")
    if uv is not None: u.data.foreach_set("uv", np.asarray(uv, np.float32)[loops].ravel())
    if normals is not None: m.normals_split_custom_set_from_vertices(np.asarray(normals, float).tolist())
    o = b.data.objects.new(name, m); b.context.scene.collection.objects.link(o); o.parent = parent or Kit.root; o.location = pos; return o

# ---------------------------------------------------------------- distance fields
def ell(p, c, r): q = (p - V(*c)) / V(*r); k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / V(*r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def rbox(p, c, half, r): q = np.abs(p - V(*c)) - V(*half) + r; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def cone(p, a, c, ra, rc):
    a, c = V(*a), V(*c); d = c - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - mix(ra, rc, t)
def cylx(p, c, r, half): q = p - V(*c); return np.maximum(np.hypot(q[..., 1], q[..., 2]) - r, np.abs(q[..., 0]) - half)
def smin(a, c, k): h = np.maximum(k - np.abs(a - c), 0) / k; return np.minimum(a, c) - h * h * k / 4
def smax(a, c, k): return -smin(-a, -c, k)
def both(p): return np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1)
def gradient(f, p, e=.004): return unit(np.stack([f(p + V(*(e if i == k else 0 for i in range(3)))) - f(p - V(*(e if i == k else 0 for i in range(3)))) for k in range(3)], -1))
def organic(name, f, lo, hi, h, material, paint=None, zones=None, ratio=.5, parent=None, pos=(0, 0, 0), length=None):
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / h).astype(int) + 1
    P = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * h for i in range(3)], indexing="ij"), -1)
    g = vdb.FloatGrid(1.); g.copyFromArray(f(P).astype(np.float32)); g.transform = vdb.createLinearTransform(voxelSize=h); g.transform.postTranslate(tuple(lo))
    pts, tris, quads = g.convertToPolygons(isovalue=0., adaptivity=0.); faces = [tuple(q) for q in quads] + [tuple(q) for q in tris]
    m = b.data.meshes.new("tmp"); m.from_pydata(np.asarray(pts, float).tolist(), [], [list(map(int, q)) for q in faces]); o = b.data.objects.new("tmp", m); b.context.scene.collection.objects.link(o)
    d = o.modifiers.new("d", "DECIMATE"); d.ratio = ratio; e = o.evaluated_get(b.context.evaluated_depsgraph_get()); em = e.to_mesh()
    v = np.empty(len(em.vertices) * 3); em.vertices.foreach_get("co", v); v = v.reshape(-1, 3); fs = [tuple(q.vertices) for q in em.polygons]; e.to_mesh_clear(); b.data.objects.remove(o); b.data.meshes.remove(m)
    for _ in range(2): v = v - gradient(f, v) * f(v)[:, None]
    N = gradient(f, v)
    # Make winding agree with the field.
    q = fs[0]; votes = [np.dot(np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]]), N[q[0]]) for q in fs[:: max(1, len(fs) // 60)]]
    if np.sum(np.sign(votes)) < 0: fs = [q[::-1] for q in fs]
    uv = None if length is None else np.stack([length(v, N), np.zeros(len(v))], -1)
    ob = mesh(name, v, fs, material, parent, None if paint is None else paint(v, N), N, pos=pos, uv=uv)
    if zones is not None:
        mid = np.array([v[list(q)].mean(0) for q in fs]); ob.data.polygons.foreach_set("material_index", zones(mid).astype(int))
    return ob
def hit(f, start, d, far=3.):
    """Walk along a ray until it meets the surface."""
    p = np.asarray(start, float); d = unit(d); t = 0.
    for _ in range(90):
        s = float(f(p[None] + d * t)[0]); t += s * .8
        if abs(s) < 5e-4 or t > far: break
    q = p + d * t; return q, gradient(f, q[None])[0]

# ---------------------------------------------------------------- primitives
def grid(name, P, material, tint=None, close=False, flip=False, **kw):
    h, w = P.shape[:2]; k = np.arange(h * w).reshape(h, w); n = np.roll(k, -1, 1) if close else k[:, 1:]; a = k if close else k[:, :-1]
    f = np.stack([a[:-1], n[:-1], n[1:], a[1:]], -1).reshape(-1, 4); f = f[:, ::-1] if flip else f
    return mesh(name, P.reshape(-1, 3), f, material, tint=None if tint is None else np.broadcast_to(tint, P.shape).reshape(-1, 3), **kw)
def lathe(prof, material, pos=(0, 0, 0), axis="z", n=24, tint=None, wob=None, name="lathe", **kw):
    """Spin (radius, height) pairs. wob(angle, row) scales the radius."""
    prof = np.asarray(prof, float); a = np.arange(n) * 2 * pi / n; r = np.maximum(prof[:, :1], 1e-4) * np.ones((1, n))
    if wob is not None: r = r * wob(a[None], np.arange(len(prof))[:, None])
    P = np.stack([r * np.cos(a), r * np.sin(a), prof[:, 1:] * np.ones((1, n))], -1)
    if axis == "x": P = P[..., [2, 0, 1]]
    if axis == "y": P = P[..., [1, 2, 0]]
    c = None if tint is None else np.asarray(tint, float).reshape(-1, 1, 3) * np.ones((len(prof), n, 1)) if np.ndim(tint) == 2 else tint
    return grid(name, P + V(*pos), material, c, close=True, **kw)
def cyl(pos, r, h, material, axis="z", n=18, r2=None, bev=.012, **kw):
    r2 = r if r2 is None else r2; e = min(bev, h * .3, r * .5)
    return lathe([(0, -h / 2), (r - e, -h / 2), (r, -h / 2 + e), (r2, h / 2 - e), (r2 - e, h / 2), (0, h / 2)], material, pos, axis, n, **kw)
def tube(path, r, material, n=8, closed=False, cap=True, **kw):
    p = np.asarray(path, float); d = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else unit(np.gradient(p, axis=0)); u = np.cross(d[0], [.21, .13, .97]); u = unit(u) if np.linalg.norm(u) > .05 else V(1, 0, 0); rows = []; r = np.broadcast_to(r, len(p)); a = np.arange(n) * 2 * pi / n
    for i in range(len(p)): u = unit(u - d[i] * (u @ d[i])); w = np.cross(d[i], u); rows.append(p[i] + r[i] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w))
    if closed: rows.append(rows[0])
    elif cap: rows = [np.tile(p[0], (n, 1))] + rows + [np.tile(p[-1], (n, 1))]
    return grid(kw.pop("name", "tube"), np.array(rows), material, close=True, **kw)
def ball(pos, r, material, tint=None, n=16, name="ball", **kw):
    r = V(*r) if np.ndim(r) else V(r, r, r); a = np.arange(n) * 2 * pi / n; e = np.linspace(-pi / 2, pi / 2, max(5, n // 2 + 1))[:, None]
    q = np.stack([np.cos(e) * np.cos(a), np.cos(e) * np.sin(a), np.sin(e) * np.ones(n)], -1); P = q * r
    if callable(tint): tint = tint(q)
    return grid(name, P + (0 if "origin" in kw and kw.pop("origin") else V(*pos)), material, tint, close=True, **kw)
def eye(name, pos, r, glints, n=20, **kw):
    """A dark eye with catchlights as a second material. glints are (direction, chord) pairs."""
    a = np.arange(n) * 2 * pi / n; e = np.linspace(-pi / 2, pi / 2, n * 2 // 3)[:, None]; q = np.stack([np.cos(e) * np.cos(a), np.cos(e) * np.sin(a), np.sin(e) * np.ones(n)], -1)
    o = grid(name, q * (V(*r) if np.ndim(r) else r), "15101C", close=True, pos=pos, **kw); o.data.materials.append(mat("Glint", hex="FFFFFF", glow=1.5, rough=.3)); top = np.ones(3) * r
    for d, chord in glints:
        d = unit(V(*d)); u = unit(np.cross(d, [0, 0, 1])); w = np.cross(u, d); k = np.arange(14) * 2 * pi / 14; ring = lambda c: unit(d + c * (np.cos(k)[:, None] * u + np.sin(k)[:, None] * w)) * top * 1.012
        g = grid(name + "glint", np.stack([ring(1e-3), ring(chord * .6), ring(chord)]), "Glint", close=True, parent=o); g["eye"] = True
    return o
def box(pos, size, material, bev=.02, rot=(0, 0, 0), tint=None, seg=1, cuts=None, name="box", **kw):
    """Chamfered box, subdivided on long sides so baked occlusion has somewhere to live."""
    s = V(*size); cuts = cuts or [int(np.clip(x / .75, 0, 5)) for x in s]; e = min(bev, *(s * .45)); ax = []
    for i in range(3): h = s[i] / 2; ax.append(np.concatenate([[-h], np.linspace(-h + e, h - e, cuts[i] + 2), [h]]))
    v, f = [], []; ids = {}
    def vid(p): k = tuple(np.round(p, 5)); ids.setdefault(k, len(ids)); (v.append(p) if ids[k] == len(v) else None); return ids[k]
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3
        for sg in (-1, 1):
            A, B = ax[j], ax[k]
            for m in range(1, len(A) - 2):
                for n in range(1, len(B) - 2):
                    q = []
                    for x, y in ((m, n), (m + 1, n), (m + 1, n + 1), (m, n + 1)): p = np.zeros(3); p[i] = sg * s[i] / 2; p[j] = A[x]; p[k] = B[y]; q.append(vid(p))
                    f.append(q if sg > 0 else q[::-1])
        # Chamfers along axis i.
        for sj in (-1, 1):
            for sk in (-1, 1):
                L = ax[i]
                for m in range(1, len(L) - 2):
                    pt = lambda x, a: (lambda p: vid(p))(np.array([{i: L[x], j: sj * (s[j] / 2 - (e if a else 0)), k: sk * (s[k] / 2 - (0 if a else e))}[q] for q in range(3)]))
                    q = [pt(m, 0), pt(m + 1, 0), pt(m + 1, 1), pt(m, 1)]; f.append(q if sj * sk < 0 else q[::-1])
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                h = s / 2 * V(sx, sy, sz); t = []
                for i in range(3): p = h - V(sx, sy, sz) * e; p[i] = h[i]; t.append(vid(p))
                f.append(t if sx * sy * sz > 0 else t[::-1])
    from mathutils import Euler
    M = np.array(Euler(rot).to_matrix()); ob = mesh(name, np.array(v) @ M.T + V(*pos), f, material, tint=tint, smooth=False, **kw); return ob
def slab(P0, P1, thick, wide, material, **kw):
    """A board between two points."""
    a, c = V(*P0), V(*P1); d = c - a; L = np.linalg.norm(d); d = d / L; e = kw.pop("rot", None); q = Vector(d).to_track_quat("X", "Z").to_euler(); return box((a + c) / 2, (L, wide, thick), material, rot=q, **kw)
def boards(a, c, z0, z1, y, material, n, axis="x", thick=.05, tint=(.8, 1.08), gap=.012, bev=.01, stand=True):
    """A wall of individual boards, each with its own tone and offset."""
    w = (c - a) / n if stand else (z1 - z0) / n
    for i in range(n):
        t = R(*tint) * V(1, R(.95, 1.03), R(.9, 1.04)); o = R(-.008, .008)
        if stand: p, s = [a + w * (i + .5), y + o, (z0 + z1) / 2 + R(-.012, .012)], [w - gap, thick, z1 - z0]
        else: p, s = [(a + c) / 2, y + o, z0 + w * (i + .5)], [c - a, thick, w - gap]
        if axis == "y": p, s = [p[1], p[0], p[2]], [s[1], s[0], s[2]]
        box(p, s, material, bev, tint=t)
def text(words, pos, size, material, rot=(pi / 2, 0, 0), depth=.02, tint=None):
    cu = b.data.curves.new("text", "FONT"); cu.body = words; cu.size = size; cu.extrude = depth; cu.bevel_depth = size * .012; cu.bevel_resolution = 0; cu.resolution_u = 3; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.offset = size * .022
    o = b.data.objects.new("text", cu); b.context.scene.collection.objects.link(o); o.rotation_euler = rot; o.location = pos; b.context.view_layer.update()
    m = b.data.meshes.new_from_object(o.evaluated_get(b.context.evaluated_depsgraph_get())); m.transform(o.matrix_world); v = np.empty(len(m.vertices) * 3); m.vertices.foreach_get("co", v); f = [tuple(q.vertices) for q in m.polygons]; b.data.objects.remove(o)
    return mesh("text", v.reshape(-1, 3), f, material, smooth=False, tint=tint)

# ---------------------------------------------------------------- finishing
def face_out(root):
    """Turn thin shells towards the open side. Occlusion baked from the inside comes out black."""
    from mathutils.bvhtree import BVHTree
    b.context.view_layer.update(); v, f, parts = [], [], []
    for o in root.children_recursive:
        if o.type != "MESH": continue
        k = len(v); M = o.matrix_world; v += [M @ q.co for q in o.data.vertices]; f += [[k + i for i in q.vertices] for q in o.data.polygons]
        if o.name.split(".")[0] not in ("Paint", "Fur", "box", "text") and not any("Glass" in m.name for m in o.data.materials): parts.append(o)
    tree = BVHTree.FromPolygons(v, f); r = np.random.default_rng(1); turned = 0
    for o in parts:
        P = [q for q in o.data.polygons if q.area > 1e-9]; M = o.matrix_world; N = M.to_3x3(); score = 0
        for i in r.integers(0, len(P), 28):
            c = M @ P[i].center; n = (N @ P[i].normal).normalized()
            for side in (1, -1):
                for _ in range(5):
                    d = Vector(r.normal(size=3)).normalized(); d = d if d.dot(n) * side > 0 else -d
                    score += side * (tree.ray_cast(c + n * side * .002, d, .8)[0] is None)
        if score < -14: o.data.flip_normals(); turned += 1
    print("faced out", turned, "of", len(parts), flush=True)
def groom(skin, count, length):
    """Real hair for the portraits. The game grows its own coat in a shader."""
    m = skin.data; m.calc_loop_triangles(); r = np.random.default_rng(2); nv = len(m.vertices); co = np.empty(nv * 3); m.vertices.foreach_get("co", co); co = co.reshape(-1, 3); no = np.empty(nv * 3); m.vertices.foreach_get("normal", no); no = no.reshape(-1, 3)
    T = np.array([t.vertices for t in m.loop_triangles]); L = np.array([t.loops for t in m.loop_triangles]); area = np.array([t.area for t in m.loop_triangles]); k = r.choice(len(T), count, p=area / area.sum()); w = r.dirichlet((1, 1, 1), count)[..., None]
    col = np.empty(len(m.loops) * 4, np.float32); m.color_attributes["Col"].data.foreach_get("color", col); col = col.reshape(-1, 4); uv = np.empty(len(m.loops) * 2, np.float32); m.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
    p = (co[T[k]] * w).sum(1); n = unit((no[T[k]] * w).sum(1)); c = (col[L[k]] * w).sum(1); ln = (uv[L[k]][..., :1] * w).sum(1) * length * r.uniform(.55, 1.1, (count, 1)); keep = ln[:, 0] > length * .08; p, n, c, ln = p[keep], n[keep], c[keep], ln[keep]; q = len(p)
    lean = unit(n + V(0, -.16, -.42) + r.normal(size=(q, 3)) * .16); t = np.linspace(0, 1, 5)[None, :, None]; pts = p[:, None] + ln[:, None] * (n[:, None] * t * (1 - t * .5) + lean[:, None] * t * t * .6)
    h = b.data.hair_curves.new("hair"); h.add_curves([5] * q); h.attributes["position"].data.foreach_set("vector", pts.astype(np.float32).ravel()); rad = h.attributes.get("radius") or h.attributes.new("radius", "FLOAT", "POINT"); rad.data.foreach_set("value", np.tile(np.array([.0016, .0015, .0012, .0008, .0002], np.float32), q))
    a = h.attributes.new("tint", "FLOAT_COLOR", "CURVE"); a.data.foreach_set("color", (np.clip(c * np.array([2.3, 2.1, 1.9, 1]), 0, 1) * np.concatenate([r.uniform(.8, 1.15, (q, 1))] * 3 + [np.ones((q, 1))], 1)).astype(np.float32).ravel())
    k = b.data.materials.new("hair"); k.use_nodes = True; g = k.node_tree; s = g.nodes.new("ShaderNodeAttribute"); s.attribute_name = "tint"; bs = g.nodes.get("Principled BSDF"); bs.inputs["Roughness"].default_value = .55; g.links.new(s.outputs["Color"], bs.inputs["Base Color"])
    h.materials.append(k); o = b.data.objects.new("hair", h); b.context.scene.collection.objects.link(o); o.parent = skin.parent; o.location = skin.location; return o
KEEP = ("Tail", "Eye", "Fur")  # Eye keeps its glints as children, so a blink squashes both
def weld(root, pivots):
    """Join pieces that share a material. With pivots, animated parts keep their own parent."""
    groups = {}; keep = KEEP if pivots else ("Fur",)
    for o in root.children_recursive:
        if o.type != "MESH" or o.name.startswith(keep) or (pivots and o.parent.name.startswith(keep)): continue
        groups.setdefault((o.parent.name if pivots else root.name, tuple(m.name for m in o.data.materials)), []).append(o)
    for (parent, ms), obs in groups.items():
        b.ops.object.select_all(action="DESELECT")
        for o in obs: o.select_set(True)
        b.context.view_layer.objects.active = obs[0]
        if len(obs) > 1: b.ops.object.join()
        obs[0].name = "part-" + parent + "-" + ms[0]  # never starts with a pivot name
def occlude(root, distance=.7, strength=.78, samples=48):
    """Bake ambient occlusion on the GPU and multiply it into the vertex colours."""
    s = b.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = samples; s.render.bake.target = "VERTEX_COLORS"
    if not s.world: s.world = b.data.worlds.new("w")
    s.world.light_settings.distance = distance
    parts = [o for o in root.children_recursive if o.type == "MESH"]; others = [o for o in s.objects if o.type == "MESH" and o not in parts]
    glass = [o for o in parts if any("Glass" in m.name for m in o.data.materials)]
    for o in others + glass: o.hide_render = True
    for o in parts:
        if o in glass: continue
        a = o.data.color_attributes.new("AO", "FLOAT_COLOR", "CORNER"); o.data.color_attributes.active_color = a
        b.ops.object.select_all(action="DESELECT"); o.select_set(True); b.context.view_layer.objects.active = o; b.ops.object.bake(type="AO")
        ao = np.empty(len(a.data) * 4, np.float32); a.data.foreach_get("color", ao); ao = ao.reshape(-1, 4)[:, :1]
        c = o.data.color_attributes["Col"]; k = np.empty(len(c.data) * 4, np.float32); c.data.foreach_get("color", k); k = k.reshape(-1, 4); k[:, :3] *= 1 - strength + strength * np.clip(ao * 1.08, 0, 1) ** 1.15
        c.data.foreach_set("color", k.ravel()); o.data.color_attributes.remove(o.data.color_attributes["AO"]); o.data.color_attributes.active_color = o.data.color_attributes["Col"]
    for o in others + glass: o.hide_render = False
BOOST = 1.6
def scale_tint(root, k):
    """glTF clamps vertex colours at one, so tints travel divided by BOOST. The game multiplies them back."""
    for o in root.children_recursive:
        if o.type != "MESH": continue
        c = o.data.color_attributes["Col"]; q = np.empty(len(c.data) * 4, np.float32); c.data.foreach_get("color", q); q = q.reshape(-1, 4); q[:, :3] *= k; c.data.foreach_set("color", q.ravel())
def export(root, path, pivots=False):
    face_out(root); weld(root, pivots)
    if "--quick" not in sys.argv: occlude(root)  # --quick checks geometry only
    wire(False); b.context.view_layer.update(); b.ops.object.select_all(action="DESELECT")
    for o in [root, *root.children_recursive]: o.select_set(True)
    tris = sum(len(p.vertices) - 2 for o in root.children_recursive if o.type == "MESH" for p in o.data.polygons)
    scale_tint(root, 1 / BOOST)
    b.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True, export_apply=True, export_animations=False, export_yup=True, export_extras=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False)
    wire(True); scale_tint(root, BOOST); print("exported", path.name, tris, "triangles", path.stat().st_size // 1024, "KB", flush=True)
def gpu():
    if "--cpu" in sys.argv: return ["CPU"]  # small fixes without a GPU server
    p = b.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "METAL"):
        try: p.compute_device_type = kind
        except TypeError: continue
        p.get_devices()
        for d in p.devices: d.use = d.type == kind
        if any(d.use for d in p.devices): b.context.scene.cycles.device = "GPU"; return [d.name for d in p.devices if d.use]
    return ["CPU"]
