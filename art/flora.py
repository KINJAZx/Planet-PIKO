"""Planet Piko nature kit: foliage atlas, tiling ground and water maps.

Run in a NEW background Blender process:
  blender -b --factory-startup --python-exit-code 1 -P art/flora.py -- [--samples 128] [--only frond,pavers]
Every plant is real geometry rendered by Cycles on the GPU (OptiX, CUDA or Metal).
"""
import bpy as b, math, os, sys
import numpy as np
from math import pi, sin, cos
from pathlib import Path

assert b.app.background
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
def option(name, default):
    return args[args.index(name) + 1] if name in args else default
SAMPLES = int(option("--samples", "128"))
ONLY = set(filter(None, option("--only", "").split(",")))
out = Path(os.environ.get("PIKO_OUT", "art/renders")).resolve() / "nature"
out.mkdir(parents=True, exist_ok=True)

b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
scene.render.engine = "CYCLES"
prefs = b.context.preferences.addons["cycles"].preferences
used = "CPU"
for kind in ("OPTIX", "CUDA", "METAL"):
    try:
        prefs.compute_device_type = kind
    except TypeError:
        continue
    prefs.get_devices()
    found = [d for d in prefs.devices if d.type == kind]
    if found:
        for d in prefs.devices:
            d.use = d.type == kind
        scene.cycles.device = "GPU"
        used = kind + " " + ", ".join(d.name for d in found)
        break
print("Nature kit on", used)
scene.cycles.use_denoising = False
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "Standard"
scene.render.resolution_percentage = 100
world = b.data.worlds.new("dome")
world.use_nodes = True
scene.world = world

rng = np.random.default_rng(20)
R = lambda a=0.0, c=1.0: float(rng.uniform(a, c))
def rgb(h):
    return np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)])
def blend(a, c, t):
    return a + (c - a) * t
def norm(v):
    v = np.asarray(v, float)
    return v / max(1e-9, np.linalg.norm(v))

# ---------------------------------------------------------------- geometry
class Build:
    """Collects quads with a UV and a vertex colour, then makes one mesh."""
    def __init__(self):
        self.v, self.f, self.uv, self.c, self.n = [], [], [], [], 0
    def grid(self, pts, uv, col):
        h, w = pts.shape[:2]
        k = np.arange(h * w).reshape(h, w) + self.n
        self.v.append(pts.reshape(-1, 3)); self.uv.append(uv.reshape(-1, 2)); self.c.append(col.reshape(-1, 3))
        self.f.append(np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4))
        self.n += h * w
    def leaf(self, base, along, up, length, width, tint, tip=None, shape="lance", droop=.25, fold=.25, wave=0., nu=7, nv=12):
        """One bent leaf. along is the growth direction, up faces the light."""
        along, up = norm(along), norm(up)
        side = norm(np.cross(along, up)); up = np.cross(side, along)
        t = np.linspace(0, 1, nv)
        prof = {
            "lance": np.sin(pi * t ** .8) ** .9,
            "oval": np.sin(pi * np.clip(t, 0, 1) ** 1.35) ** .62,
            "blade": (1 - t ** 2.2) * (.55 + .45 * np.minimum(1, t * 5)),
            "heart": np.where(t < .28, np.sqrt(np.clip(t / .28, 0, 1)) , np.cos((t - .28) / .72 * pi / 2) ** .8),
            "petal": np.sin(pi * np.clip(t * .93, 0, 1) ** 1.7) ** .55,
        }[shape]
        s = np.linspace(-1, 1, nu)
        tt, ss = np.meshgrid(t, s, indexing="ij")
        w = (prof * width / 2)[:, None] * s[None]
        back = np.zeros_like(tt)
        if shape == "heart":
            back = -.24 * length * np.clip(1 - tt / .28, 0, 1) * np.abs(ss) ** .7
        z = -droop * length * tt ** 2 + fold * np.abs(w) + wave * width * np.sin(tt * 17 + ss * 2) * np.abs(ss) ** 2
        x = length * (tt - .17 * abs(droop) * tt ** 3) + back
        p = np.asarray(base, float) + x[..., None] * along + w[..., None] * side + z[..., None] * up
        tip = tint if tip is None else tip
        c = blend(tint, tip, tt[..., None] ** 1.6) * (.93 + .1 * np.abs(ss))[..., None]
        self.grid(p, np.stack([ss * .5 + .5, tt], -1), c)
    def tube(self, pts, r0, r1, tint, sides=7):
        pts = np.asarray(pts, float); n = len(pts)
        d = np.gradient(pts, axis=0)
        rows = []
        for i in range(n):
            a = norm(d[i]); u = norm(np.cross(a, [.13, .21, 1])); v = np.cross(a, u)
            r = blend(r0, r1, i / (n - 1)); th = np.linspace(0, 2 * pi, sides)
            rows.append(pts[i] + r * (np.cos(th)[:, None] * u + np.sin(th)[:, None] * v))
        uv = np.zeros((n, sides, 2)); uv[..., 0] = .3
        self.grid(np.array(rows), uv, np.tile(tint, (n, sides, 1)))
    def ball(self, at, r, tint, flat=1., n=9):
        a, e = np.meshgrid(np.linspace(0, 2 * pi, n + 3), np.linspace(-pi / 2, pi / 2, n))
        p = np.stack([np.cos(e) * np.cos(a), np.cos(e) * np.sin(a), np.sin(e) * flat], -1) * r + np.asarray(at, float)
        uv = np.zeros(p.shape[:2] + (2,)); uv[..., 0] = .3
        self.grid(p, uv, np.tile(tint, p.shape[:2] + (1,)))
    def flower(self, at, facing, r, petals, tint, heart, eye, shape="petal", cup=.35, width=.8):
        facing = norm(facing); u = norm(np.cross(facing, [.3, .8, .1])); v = np.cross(facing, u); a0 = R(0, 6)
        for k in range(petals):
            a = a0 + k * 2 * pi / petals
            d = cos(a) * u + sin(a) * v
            self.leaf(np.asarray(at) + d * r * .06, d + facing * cup, facing, r, r * width, heart, tint, shape, droop=cup * .7, fold=.12, nu=7, nv=9)
        self.ball(np.asarray(at) + facing * r * .1, r * .15, eye, 1.)
    def mesh(self, name, mat):
        m = b.data.meshes.new(name)
        v, f = np.concatenate(self.v), np.concatenate(self.f)
        m.from_pydata(v.tolist(), [], f.tolist())
        loops = f.reshape(-1)
        uv = m.uv_layers.new(name="UVMap"); uv.data.foreach_set("uv", np.concatenate(self.uv)[loops].astype(np.float32).ravel())
        col = np.concatenate(self.c); att = m.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        att.data.foreach_set("color", np.concatenate([col, np.ones((len(col), 1))], 1).astype(np.float32).ravel())
        m.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
        m.materials.append(mat)
        o = b.data.objects.new(name, m); scene.collection.objects.link(o)
        return o

# ---------------------------------------------------------------- materials
class Nodes:
    def __init__(self, mat):
        mat.use_nodes = True; self.t = mat.node_tree; self.t.nodes.clear()
    def add(self, kind, **kw):
        n = self.t.nodes.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def link(self, a, c): self.t.links.new(a, c)
    def math(self, op, a, c=None, d=None):
        n = self.add("ShaderNodeMath", operation=op)
        for i, x in enumerate((a, c, d)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: self.link(x, n.inputs[i])
        return n.outputs[0]

def leaf_material(veins=13., rib=.06, name="leaf"):
    m = b.data.materials.new(name); g = Nodes(m)
    uv = g.add("ShaderNodeUVMap"); sep = g.add("ShaderNodeSeparateXYZ"); g.link(uv.outputs[0], sep.inputs[0])
    u, v = sep.outputs[0], sep.outputs[1]
    off = g.math("ABSOLUTE", g.math("SUBTRACT", u, .5))
    mid = g.math("SUBTRACT", 1., g.math("SMOOTH_MIN", 1., g.math("DIVIDE", off, rib), .1))
    wave = g.math("SINE", g.math("MULTIPLY", g.math("SUBTRACT", v, g.math("MULTIPLY", off, .55)), veins * 2 * pi))
    side = g.math("POWER", g.math("MAXIMUM", wave, 0.), 9.)
    line = g.math("MINIMUM", 1., g.math("ADD", g.math("MAXIMUM", mid, 0.), g.math("MULTIPLY", side, .42)))
    col = g.add("ShaderNodeVertexColor", layer_name="Col")
    noise = g.add("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 11; noise.inputs["Detail"].default_value = 5
    hsv = g.add("ShaderNodeHueSaturation"); g.link(col.outputs[0], hsv.inputs["Color"])
    g.link(g.math("ADD", .72, g.math("MULTIPLY", noise.outputs[0], .56)), hsv.inputs["Value"])
    mix = g.add("ShaderNodeMix", data_type="RGBA", blend_type="MIX")
    bright = g.add("ShaderNodeHueSaturation"); bright.inputs["Value"].default_value = 1.75; bright.inputs["Saturation"].default_value = .82
    g.link(hsv.outputs[0], bright.inputs["Color"])
    g.link(g.math("MULTIPLY", line, .62 if rib else 0.), mix.inputs[0]); g.link(hsv.outputs[0], mix.inputs[6]); g.link(bright.outputs[0], mix.inputs[7])
    bump = g.add("ShaderNodeBump"); bump.inputs["Strength"].default_value = .5; bump.inputs["Distance"].default_value = .01
    g.link(g.math("SUBTRACT", 1., line), bump.inputs["Height"])
    d = g.add("ShaderNodeBsdfDiffuse"); t = g.add("ShaderNodeBsdfTranslucent"); s = g.add("ShaderNodeMixShader"); s.inputs[0].default_value = .3
    for x in (d, t): g.link(mix.outputs[2], x.inputs["Color"])
    g.link(bump.outputs[0], d.inputs["Normal"])
    g.link(d.outputs[0], s.inputs[1]); g.link(t.outputs[0], s.inputs[2])
    g.link(s.outputs[0], g.add("ShaderNodeOutputMaterial").inputs[0])
    return m

def normal_material():
    m = b.data.materials.new("normal"); g = Nodes(m)
    geo = g.add("ShaderNodeNewGeometry")
    flip = g.math("SUBTRACT", 1., g.math("MULTIPLY", geo.outputs["Backfacing"], 0.))
    scale = g.add("ShaderNodeVectorMath", operation="SCALE"); g.link(geo.outputs["Normal"], scale.inputs[0]); g.link(flip, scale.inputs["Scale"])
    h = g.add("ShaderNodeVectorMath", operation="MULTIPLY_ADD"); g.link(scale.outputs[0], h.inputs[0])
    h.inputs[1].default_value = (.5,) * 3; h.inputs[2].default_value = (.5,) * 3
    e = g.add("ShaderNodeEmission"); g.link(h.outputs[0], e.inputs[0])
    g.link(e.outputs[0], g.add("ShaderNodeOutputMaterial").inputs[0])
    return m

LEAF = leaf_material(); PLAIN = leaf_material(1, .0001, "plain"); GRASS = leaf_material(0., .1, "blade")
NORMAL = normal_material()

# ---------------------------------------------------------------- rendering
cam_data = b.data.cameras.new("ortho"); cam_data.type = "ORTHO"; cam_data.clip_end = 60
cam = b.data.objects.new("ortho", cam_data); scene.collection.objects.link(cam); scene.camera = cam
sun = b.data.objects.new("sun", b.data.lights.new("sun", "SUN")); scene.collection.objects.link(sun)
sun.data.angle = .9

def read(path):
    im = b.data.images.load(str(path), check_existing=False)
    im.colorspace_settings.name = "Non-Color"
    im.alpha_mode = "CHANNEL_PACKED"
    w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); b.data.images.remove(im)
    return a.reshape(h, w, 4)
def write(path, a):
    if a.shape[2] == 3: a = np.concatenate([a, np.ones(a.shape[:2] + (1,), a.dtype)], 2)
    im = b.data.images.new("out", a.shape[1], a.shape[0], alpha=True)
    im.colorspace_settings.name = "Non-Color"; im.alpha_mode = "CHANNEL_PACKED"
    im.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel())
    im.filepath_raw = str(path); im.file_format = "PNG"; im.save(); b.data.images.remove(im)

def shoot(name, w, h, px, dome=.86, key=.75, tilt=(-.45, .3, 0)):
    """Colour with soft occlusion, then tangent-space normals, from the same view."""
    cam.location = (w / 2, h / 2, 20); cam.rotation_euler = (0, 0, 0)
    cam_data.ortho_scale = max(w, h)
    scene.render.resolution_x, scene.render.resolution_y = px
    bg = world.node_tree.nodes.get("Background"); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = dome
    sun.data.energy = key; sun.rotation_euler = tilt
    got = []
    for tag, override, samples, transform in (("color", None, SAMPLES, "Standard"), ("normal", NORMAL, 24, "Raw")):
        scene.view_layers[0].material_override = override
        scene.cycles.samples = samples; scene.view_settings.view_transform = transform
        path = out / (name + "." + tag + ".png"); scene.render.filepath = str(path)
        b.ops.render.render(write_still=True); got.append(read(path)); path.unlink()
    scene.view_layers[0].material_override = None
    print("rendered", name, flush=True)
    return got

def clear():
    for o in list(scene.collection.objects):
        if o.type == "MESH":
            m = o.data; b.data.objects.remove(o); b.data.meshes.remove(m)

def bleed(a, rounds=40):
    """Grow colour into transparent texels so mipmaps have no dark halo."""
    c, k = a[..., :3].copy(), (a[..., 3] > .35).astype(np.float32)
    c *= k[..., None]
    for _ in range(rounds):
        s, t = np.zeros_like(c), np.zeros_like(k)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            s += np.roll(c, (dy, dx), (0, 1)); t += np.roll(k, (dy, dx), (0, 1))
        new = (k == 0) & (t > 0)
        c[new] = s[new] / t[new][:, None]; k[new] = 1
    c[k == 0] = c[k > 0].mean(0)
    return np.concatenate([c, a[..., 3:]], 2)

# ---------------------------------------------------------------- plants
G = {k: rgb(v) for k, v in dict(deep="2F6B1E", mid="4C9128", fresh="7DB936", lime="B4D24A", straw="E2C878", cream="FFF1CF", white="FFFDF4",
     yolk="FFC21F", coral="F4645C", pink="FF8E9C", wine="8E1F35", rust="C8452F", bark="8A5A38", orange="FF9440").items()}
def green(t=None):
    t = R() if t is None else t
    return blend(blend(G["deep"], G["mid"], min(1, t * 2)), G["fresh"], max(0, t * 2 - 1)) * R(.88, 1.12)

def frond(g):  # 4 x 1, the stalk runs along +x
    n = 92
    xs = np.linspace(0, 3.93, 30)
    line = lambda x: np.array([x, .5 + .035 * sin(x * .8), .10 * sin(x * pi / 4)])
    g.tube([line(x) for x in xs], .034, .006, blend(G["lime"], G["bark"], .35))
    for i in range(n):
        t = (i + .5) / n; x = .22 + 3.62 * t
        size = .56 * (sin(pi * (.13 + .80 * t)) ** .55)
        for s in (-1, 1):
            a = blend(1.18, .42, t ** 1.2) + R(-.07, .07)
            old = R() ** 5
            c = blend(green(R(.25, .85)), G["straw"], old * .7)
            g.leaf(line(x + R(-.012, .012)) + [0, 0, R(0, .02)], [cos(a), s * sin(a), R(-.1, .12)], [0, -s * .35, 1], size * R(.9, 1.05), .043, c, blend(c, G["lime"], .55), "lance", R(.05, .24), .5, nu=5)

def cluster(g, seed_tint, count=120, shape="lance", size=(.16, .25), width=.31):  # a dense rounded spray
    c0 = np.array([.5, .47, 0])
    for k in range(7):
        a = -pi / 2 + (k - 3) * .56 + pi
        end = c0 + .24 * np.array([cos(a), sin(a) * .95, .1])
        g.tube([[.5, .04, -.12], (np.array([.5, .04, -.12]) + end) / 2 + [0, .04, 0], end], .012, .004, G["bark"])
    for i in range(count):
        q = (i + .5) / count; r = .365 * sqrt01(q) * R(.86, 1.08); a = i * 2.39996 + R(-.5, .5)
        p = c0 + [r * cos(a), r * sin(a), .24 * (1 - q) - .12 + R(-.07, .07)]
        d = np.array([cos(a) + R(-.8, .8), sin(a) + .3 + R(-.8, .8), .5 * (1 - q) + R(-.25, .3)])
        t = np.clip(.18 + .45 * (1 - q) + R(-.25, .5), 0, 1); tint = blend(green(t), seed_tint, R(0, .35))
        L = R(*size)
        g.leaf(p - norm(d) * L * .42, d, [R(-.3, .3), R(-.1, .5), 1], L, L * width * R(.9, 1.1), tint, blend(tint, G["lime"], .35), shape, R(.1, .5), .3)
def sqrt01(x): return math.sqrt(max(0, x))

def frangipani(g):
    c = np.array([.5, .5, 0])
    for ring, (n, L) in enumerate(((9, .49), (7, .38))):
        for i in range(n):
            a = i * 2 * pi / n + ring * .4 + R(-.1, .1)
            t = green(R(.35, .9))
            g.leaf(c + [.02 * cos(a), .02 * sin(a), ring * .05], [cos(a), sin(a), .12 + ring * .15], [0, 0, 1], L * R(.93, 1), L * .36, t, blend(t, G["lime"], .3), "oval", R(.1, .3), .22)
    for i in range(6):
        a = i * 1.05 + .2; r = .0 if i == 5 else .15
        g.flower(c + [r * cos(a), r * sin(a), .21 + R(0, .04)], [cos(a) * .4, sin(a) * .4, 1], .112, 5, G["white"] * 1.05, blend(G["yolk"], G["white"], .45), G["yolk"] * .9, cup=.22, width=.72)

def hibiscus(g):
    cluster(g, G["deep"], 100, "oval", (.15, .22), .56)
    for x, y, r in ((.34, .62, .16), (.66, .46, .17), (.45, .29, .13), (.71, .73, .105)):
        g.flower([x, y, .27], [R(-.3, .3), R(-.1, .4), 1], r, 5, G["coral"], G["wine"], G["yolk"], cup=.3, width=.98)
        g.tube([[x, y, .27], [x + .02, y + .03, .27 + r * .8]], .007, .005, G["yolk"])

def taro(g):
    for x, y, a, L in ((.5, .55, 1.45, .44), (.32, .42, 2.45, .38), (.68, .40, .75, .39), (.40, .24, 3.0, .28), (.62, .22, .1, .27), (.5, .70, 1.8, .28)):
        z = R(.0, .16); g.tube([[.5, .0, -.1], [(x + .5) / 2, y * .55, z - .02], [x, y, z]], .013, .008, G["lime"])
        t = green(R(.45, .95)); g.leaf([x, y, z], [cos(a), sin(a), .05], [0, .25, 1], L, L * .94, t, blend(t, G["lime"], .3), "heart", .25, .16, .015, nu=13, nv=20)

def blades(g, n, height, tint, tip, spread=.36, width=.017, lean=.55):
    for i in range(n):
        x = .5 + spread * (R() + R() - 1); a = pi / 2 - (x - .5) * 1.5 + R(-lean, lean) * .6; h = height * R(.55, 1.)
        d = np.array([cos(a), sin(a), R(-.2, .2)]); dr = R(.05, .5) * (1 if R() < .5 else -1)
        side = norm([d[1], -d[0], 0]) * (1 if d[0] > 0 else -1)
        t = blend(tint, G["straw"], R() ** 4 * .8) * R(.8, 1.15)
        t0 = blend(t, G["deep"], .5)
        g.leaf([.5 + (x - .5) * .7, .0, R(-.1, .1)], d, side * -abs(dr) * -1 + [0, 0, 1.2], h, width * R(.8, 1.3), t0, blend(t, tip, R(.2, .9)), "blade", abs(dr), .3, nu=3, nv=14)

def pampas(g):
    blades(g, 150, .72, green(.7), G["straw"], .42, .013, .9)
    for i in range(7):
        x = .5 + (i - 3) * .09; a = pi / 2 - (x - .5) * 1.25; h = R(.62, .8)
        pts = [np.array([.5 + (x - .5) * .5, 0, .05]) + s * h * np.array([cos(a), sin(a), .04]) + [np.sign(x - .5 + .01) * .08 * s ** 3, 0, 0] for s in np.linspace(0, 1, 9)]
        g.tube(pts, .005, .003, G["straw"])
        for k in range(150):
            s = R(.0, 1); p = blend(pts[5], pts[-1], s); up = norm(pts[-1] - pts[5]); q = R(-1, 1)
            g.leaf(p, up * 1.1 + [q * .75, 0, R(-.4, .5)], [0, 0, 1], .085 * sin(pi * (.12 + .8 * s)) + .02, .007, blend(G["straw"], G["cream"], R(.2, .8)), G["cream"], "blade", .3, .2, nu=3, nv=5)

def daisies(g):
    blades(g, 120, .5, green(.6), G["lime"], .45, .02, .8)
    for i in range(17):
        x, h = .08 + .84 * (i + R(.1, .9)) / 17, R(.34, .83)
        g.tube([[.5 + (x - .5) * .75, 0, 0], [x - .01, h * .6, .04], [x, h, .08]], .005, .004, G["mid"])
        g.flower([x, h, .14 + R(0, .05)], [R(-.4, .4), R(.0, .6), 1], R(.052, .072), 11, G["white"], G["cream"], G["yolk"], "lance", .1, .36)

def wildflowers(g):
    blades(g, 130, .56, green(.75), G["lime"], .45, .018, .8)
    for i in range(15):
        x, h = .08 + .84 * (i + R(.1, .9)) / 15, R(.36, .84)
        g.tube([[.5 + (x - .5) * .75, 0, 0], [x - .01, h * .6, .04], [x, h, .08]], .005, .004, G["mid"])
        tint = (G["yolk"], G["coral"], G["pink"], G["orange"])[i % 4]
        g.flower([x, h, .14 + R(0, .05)], [R(-.4, .4), R(.0, .6), 1], R(.058, .078), 6, tint, tint * .7, G["yolk"] * .7, "petal", .3, .7)

def cordyline(g):
    for i in range(38):
        q = i / 38; a = pi / 2 + (R() - .5) * 2.9 * (1 - .5 * q); L = blend(.52, .84, q) * R(.9, 1)
        t = blend(G["wine"], G["rust"], R(.0, .7)) * R(.5, .95)
        g.leaf([.5, .02, .22 * (1 - q) - .1], [cos(a), sin(a), .1], [0, .2, 1], L * (1 - .28 * abs(cos(a))) if abs(cos(a)) < .9 else .46, .072, t, blend(t, G["coral"], .45), "lance", .22, .35)

def fern(g):
    for k in range(13):
        a = pi / 2 + (k - 6) * .235 + R(-.05, .05); L = .84 * (1 - .32 * abs(cos(a))); z = .18 - .02 * abs(k - 6) + R(-.04, .04)
        d, s = np.array([cos(a), sin(a), 0]), np.array([sin(a), -cos(a), 0]); sg = 1 if cos(a) > 0 else -1; t0 = green(R(.3, .95))
        at = lambda t: np.array([.5, .02, z]) + d * L * t + s * sg * .12 * L * t ** 2 + [0, 0, .08 * sin(pi * t)]
        g.tube([at(t) for t in np.linspace(0, 1, 12)], .005, .002, G["lime"], 5)
        for i in range(26):
            t = .1 + .89 * i / 26; ll = .15 * sin(pi * (.16 + .8 * t)) ** .8
            for q in (-1, 1): g.leaf(at(t), d * .55 + s * q, [0, 0, 1], ll, .031, t0, blend(t0, G["lime"], .5), "lance", .3, .3, nu=3, nv=7)

CELLS = [("frond", frond, 0, 0, 4, LEAF),
 ("leafA", lambda g: cluster(g, G["fresh"]), 0, 1, 1, LEAF), ("leafB", lambda g: cluster(g, G["mid"], 150, "oval", (.12, .19), .5), 1, 1, 1, LEAF),
 ("frangipani", frangipani, 2, 1, 1, LEAF), ("hibiscus", hibiscus, 3, 1, 1, LEAF),
 ("taro", taro, 0, 2, 1, LEAF), ("pampas", pampas, 1, 2, 1, GRASS), ("daisies", daisies, 2, 2, 1, GRASS), ("cordyline", cordyline, 3, 2, 1, LEAF),
 ("grassA", lambda g: blades(g, 95, .95, green(.62), G["lime"], .45, .030, .5), 0, 3, 1, GRASS), ("grassB", lambda g: blades(g, 120, .97, green(.8), G["straw"], .46, .022, .8), 1, 3, 1, GRASS),
 ("fern", fern, 2, 3, 1, LEAF), ("wildflowers", wildflowers, 3, 3, 1, GRASS)]
want = lambda name: name in ONLY or (not ONLY and "--assemble" not in args)

CELL = 512
cells = out / "cells"; cells.mkdir(exist_ok=True)
for name, make, cx, cy, wide, mat in CELLS:
    if not want(name): continue
    rng = np.random.default_rng(sum(map(ord, name)))
    g = Build(); make(g); g.mesh(name, mat)
    col, nor = shoot(name, wide, 1, (CELL * wide * 2, CELL * 2)); clear()
    small = lambda a: a.reshape(CELL, 2, CELL * wide, 2, 4).mean((1, 3))
    flat = lambda a: small(np.concatenate([a[..., :3] * a[..., 3:], a[..., 3:]], 2))
    c, n = flat(col), flat(nor); al = c[..., 3:].copy()
    # Keep a clear gutter so neighbouring cells never leak at low mips.
    al[:, :3] = 0; al[:, -3:] = 0; al[-3:] = 0
    np.savez(cells / (name + ".npz"), color=bleed(np.concatenate([c[..., :3] / np.maximum(c[..., 3:], 1e-3), al], 2)),
             normal=bleed(np.concatenate([n[..., :3] / np.maximum(n[..., 3:], 1e-3), al], 2)))
if "--assemble" in args:
    atlas = np.zeros((4 * CELL, 4 * CELL, 4), np.float32); normals = atlas.copy()
    for name, make, cx, cy, wide, mat in CELLS:
        y = (3 - cy) * CELL; part = np.load(cells / (name + ".npz")); spot = (slice(y, y + CELL), slice(cx * CELL, (cx + wide) * CELL))
        atlas[spot] = part["color"]; normals[spot] = part["normal"]
    normals[..., 3] = 1
    write(out / "foliage.png", atlas); write(out / "foliage-normal.png", normals)

# ---------------------------------------------------------------- tiling ground, rendered
def soil(size, tint, dark, z=-.05, res=160, rough=.05):
    g = Build(); s = np.linspace(-.3, size + .3, res); x, y = np.meshgrid(s, s)
    h = sum(np.sin(2 * pi * (x * i + y * j) / size + ph) / (abs(i) + abs(j)) for i, j, ph in ((3, 2, .3), (-5, 4, 2), (7, -3, 1), (9, 8, 4), (2, -11, 5)))
    g.grid(np.stack([x, y, z + rough * .3 * h], -1), np.full(x.shape + (2,), .3), blend(tint, dark, (h * .25 + .5)[..., None].clip(0, 1)))
    return g.mesh("soil", PLAIN)
def wrapped(x, y, size, pad): return [(x + i * size, y + j * size) for i in (-1, 0, 1) for j in (-1, 0, 1) if -pad < x + i * size < size + pad and -pad < y + j * size < size + pad]

def tile(name, px, size, **kw):
    col, nor = shoot(name, size, size, (px * 2, px * 2), **kw); clear()
    half = lambda a: a.reshape(px, 2, px, 2, 4).mean((1, 3))
    write(out / (name + ".png"), half(col)[..., :3]); write(out / (name + "-normal.png"), half(nor)[..., :3])

if want("turf"):
    rng = np.random.default_rng(5); soil(2, G["mid"] * .55, G["deep"] * .5)
    g = Build()
    for i in range(13000):
        x, y, a, L, p = R(0, 2), R(0, 2), R(0, 2 * pi), R(.07, .16), R(.45, 1.3)
        t = blend(green(R(.35, 1)), G["straw"], R() ** 7); tip = blend(t, G["lime"], R(.1, .7)); w = R(.008, .015); dr = R(.1, .5)
        for X, Y in wrapped(x, y, 2, .17): g.leaf([X, Y, -.03], [cos(a), sin(a), p], [-cos(a) * p, -sin(a) * p, 1], L, w, t * .7, tip, "blade", dr, .3, nu=3, nv=5)
    for i in range(130):
        x, y, z, a0, r, t = R(0, 2), R(0, 2), R(.06, .11), R(0, 6), R(.022, .036), green(R(.5, 1))
        for X, Y in wrapped(x, y, 2, .08):
            for k in range(3): a = a0 + k * 2.09; g.leaf([X, Y, z], [cos(a), sin(a), .1], [0, 0, 1], r, r * .95, t, blend(t, G["lime"], .4), "petal", .1, .1, nu=5, nv=6)
    g.mesh("turf", GRASS); tile("turf", 1024, 2)

if want("pavers"):
    # 5 x 5 world units: 14 staggered courses, chamfered hand-cut stones.
    rng = np.random.default_rng(9); soil(5, rgb("A98C5C"), rgb("5E7A34"), -.055, 220, .02)
    g = Build(); rows, h = 14, 5 / 14; P = [rgb(c) for c in ("E3B78E", "D9A77C", "CF9B74", "E8C39C", "D3A587", "C99270", "DEB391")]
    for r in range(rows):
        n = 8; cuts = np.cumsum([0] + [R(.8, 1.2) for _ in range(n)]); cuts = cuts / cuts[-1] * 5 + (r % 2) * .32
        for k in range(n):
            x0, x1 = cuts[k] + .017, cuts[k + 1] - .017; y0, y1 = r * h + .017, (r + 1) * h - .017; lift = R(-.012, .012); tilt = (R(-.02, .02), R(-.03, .03)); tint = P[int(R(0, len(P)))] * R(.88, 1.08); phase = (R(0, 9), R(0, 9))
            nx, ny = 26, 16; u, v = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(-1, 1, ny))
            u, v = np.sign(u) * (1 - (1 - np.abs(u)) ** 1.5), np.sign(v) * (1 - (1 - np.abs(v)) ** 1.5)
            wob = .009 * (np.sin(v * 3 + phase[0]) * (np.abs(u) > .9) + np.sin(u * 5 + phase[1]) * (np.abs(v) > .9))
            hx, hy = (x1 - x0) / 2, (y1 - y0) / 2; corner = np.clip((np.abs(u) * hx - hx + .06) / .06, 0, 1) * np.clip((np.abs(v) * hy - hy + .06) / .06, 0, 1)
            X, Y = u * (hx + wob - corner * .018), v * (hy + wob - corner * .018)
            edge = np.minimum((1 - np.abs(u)) * hx, (1 - np.abs(v)) * hy); bev = np.clip(edge / .034, 0, 1); bev = 1 - (1 - bev) ** 2
            bump = .006 * np.sin(u * 4 + phase[0]) * np.sin(v * 3 + phase[1]) + .003 * np.sin(u * 13 + phase[1]) * np.sin(v * 9 + phase[0])
            z = -.075 + .085 * bev + lift + bump + u * tilt[0] * hx + v * tilt[1] * hy
            col = tint * (1 + .11 * np.sin(u * 3.1 + phase[1]) * np.cos(v * 2.7 + phase[0]))[..., None] * (.8 + .2 * bev)[..., None]
            for X0 in ((x0 + x1) / 2 - 5, (x0 + x1) / 2, (x0 + x1) / 2 + 5):
                if X0 + hx > -.1 and X0 - hx < 5.1: g.grid(np.stack([X + X0, Y + (y0 + y1) / 2, z], -1), np.full(u.shape + (2,), .3), col)
    for i in range(1500):
        r = int(R(0, rows)); x, y, a, t, L = R(0, 5), r * h + R(-.014, .014), R(0, 6.3), green(R(.5, 1)), R(.03, .085)
        if sin(x * 2.5 + r * 1.7) + sin(x * 1.256 * 3 + r) < .5: continue
        for X, Y in wrapped(x, y, 5, .1): g.leaf([X, Y, -.05], [cos(a), sin(a), .9], [-cos(a), -sin(a), 1], L, .012, t, blend(t, G["lime"], .5), "blade", .4, .3, nu=3, nv=5)
    m = leaf_material(1, .0001, "stone"); g.mesh("pavers", m); tile("pavers", 1024, 5, key=1.1, tilt=(-.6, .45, 0))

# ---------------------------------------------------------------- tiling maps, spectral
def field(n, slope, seed, stretch=(1, 1), low=1, high=1e9):
    """Periodic fractal noise with an exact seam. Mean 0, deviation 1."""
    r = np.random.default_rng(seed); fy, fx = np.meshgrid(np.fft.fftfreq(n) * n * stretch[1], np.fft.fftfreq(n) * n * stretch[0], indexing="ij")
    f = np.hypot(fx, fy); amp = np.where((f >= low) & (f <= high), 1 / np.maximum(f, 1) ** slope, 0)
    a = np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * amp).real
    return (a - a.mean()) / a.std()
def normals_of(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-dx, -dy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
def cavity(h, radius=6):
    k = np.fft.fftfreq(h.shape[0]) * h.shape[0]; g = np.exp(-(k[:, None] ** 2 + k[None] ** 2) / (2 * (h.shape[0] / (2 * pi * radius)) ** 2))
    return h - np.fft.ifft2(np.fft.fft2(h) * g).real
def ramp(t, stops):
    t = np.clip(t, 0, 1); pos = [s[0] for s in stops]; cols = np.array([[int(s[1][i:i + 2], 16) / 255 for i in (0, 2, 4)] for s in stops])
    return np.stack([np.interp(t, pos, cols[:, i]) for i in range(3)], -1)
if want("maps"):
    N = 512
    ripple = np.sin(2 * pi * (np.arange(N)[:, None] * 9 / N) + 1.3 * field(N, 2, 3)); h = .5 * ripple + .6 * field(N, 1.2, 4) + .35 * field(N, .2, 5, low=40)
    write(out / "sand.png", ramp(.5 + .13 * cavity(h, 9) + .05 * field(N, 1.6, 6, low=4), [(0, "C79A61"), (.45, "E9C98F"), (1, "FBE9BF")])); write(out / "sand-normal.png", normals_of(h, .35))
    big = field(N, 1.7, 11); crack = -np.exp(-np.abs(field(N, 1.5, 12)) * 14) - .7 * np.exp(-np.abs(field(N, 1.4, 13, low=5)) * 12); h = big + 1.1 * crack + .28 * field(N, .6, 14, low=20)
    write(out / "rock.png", ramp(.56 + .13 * cavity(h, 34) + .05 * field(N, 1.5, 15, low=3) + .05 * field(N, .3, 9, low=60), [(0, "4A423D"), (.4, "8B7F75"), (.7, "ADA095"), (1, "D9CCBB")])); write(out / "rock-normal.png", normals_of(h, 1.4))
    y, x = np.mgrid[0:N, 0:N] / N
    grain = np.sin(2 * pi * (x * 13 + .55 * field(N, 2, 21, (1, 7)))) ; h = .5 * grain + .8 * field(N, .9, 22, (1, 22)) - 1.6 * np.exp(-np.abs(field(N, 1.1, 23, (1, 16))) * 18)
    write(out / "wood.png", ramp(.52 + .13 * h + .06 * field(N, 1.5, 24), [(0, "6B4B36"), (.35, "A87C58"), (.65, "CDA27A"), (1, "EBCBA4")])); write(out / "wood-normal.png", normals_of(h, .9))
    plate = np.sin(2 * pi * (y * 11 + .35 * np.abs(((x * 6 + .5) % 1) - .5) + .12 * field(N, 1.8, 31))); h = .75 * plate + .55 * field(N, .9, 32, (1, 9)) + .3 * field(N, .8, 33)
    write(out / "bark.png", ramp(.5 + .17 * cavity(h, 12) + .06 * field(N, 1.5, 34), [(0, "5A4230"), (.45, "A17F5F"), (1, "DDC29B")])); write(out / "bark-normal.png", normals_of(h, 1.1))
    # Water: directional wave spectrum, then photons refracted through it for the caustic web.
    r = np.random.default_rng(41); k = np.fft.fftfreq(N) * N; ky, kx = np.meshgrid(k, k, indexing="ij"); f = np.hypot(kx, ky); direction = .35 + .65 * (np.maximum(0, kx * .82 + ky * .57) / np.maximum(f, 1)) ** 2
    amp = np.where((f >= 3) & (f < 90), np.maximum(f, 1) ** -2.15, 0) * direction; h = np.fft.ifft2(np.fft.fft2(r.normal(size=(N, N))) * amp).real; h /= h.std()
    write(out / "water-normal.png", normals_of(h, 1.5))
    s = np.where((f >= 3) & (f < 15), np.maximum(f, 1) ** -1.6, 0); w = np.fft.ifft2(np.fft.fft2(r.normal(size=(N, N))) * s).real; w /= w.std()
    web = np.zeros((N, N)); up = 6; coords = (np.arange(N * up) + .5) / up
    gx, gy = (np.roll(w, -1, 1) - np.roll(w, 1, 1)) / 2, (np.roll(w, -1, 0) - np.roll(w, 1, 0)) / 2
    def sample(a, yy, xx):
        yi, xi = np.floor(yy).astype(int), np.floor(xx).astype(int); fy_, fx_ = yy - yi, xx - xi; at = lambda j, i: a[(yi + j) % N, (xi + i) % N]
        return (at(0, 0) * (1 - fx_) + at(0, 1) * fx_) * (1 - fy_) + (at(1, 0) * (1 - fx_) + at(1, 1) * fx_) * fy_
    curve = np.abs(cavity(w, 3)).mean()
    for row in np.array_split(coords, 24):
        yy, xx = np.meshgrid(row, coords, indexing="ij"); depth = 105
        X, Y = xx + depth * sample(gx, yy, xx), yy + depth * sample(gy, yy, xx)
        web += np.histogram2d((Y % N).ravel(), (X % N).ravel(), bins=N, range=[[0, N], [0, N]])[0]
    web /= web.mean(); g_ = np.exp(-(kx ** 2 + ky ** 2) / (2 * 120 ** 2)); web = np.fft.ifft2(np.fft.fft2(web) * g_).real
    write(out / "caustic.png", np.repeat(np.clip((web / np.percentile(web, 99.6))[..., None], 0, 1) ** .75, 3, 2))
print("Nature kit saved to", out)
