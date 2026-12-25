"""Volumetric cumulus panorama for Planet Piko, path traced on the GPU.

Clouds only, with alpha. The game paints the sky colour behind them, so day and
dusk share one image. The sun sits at the centre of the panorama, 46 degrees up.
  blender -b --factory-startup --python-exit-code 1 -P art/clouds.py -- --width 4096 --samples 96
"""
import bpy as b, math, os, sys
import numpy as np
from math import pi, sin, cos, radians
from pathlib import Path
try: import openvdb as vdb
except ImportError: import pyopenvdb as vdb
assert b.app.background
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
opt = lambda n, d: int(args[args.index(n) + 1]) if n in args else d
W, S = opt("--width", 4096), opt("--samples", 96)
out = Path(os.environ.get("PIKO_OUT", "art/renders")).resolve() / "nature"; out.mkdir(parents=True, exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True); scene = b.context.scene
rng = np.random.default_rng(12)

def noise3(n, slope, seed, low):
    r = np.random.default_rng(seed); k = np.fft.fftfreq(n) * n; kz = np.fft.rfftfreq(n) * n
    f = np.sqrt(k[:, None, None] ** 2 + k[None, :, None] ** 2 + kz[None, None] ** 2)
    a = np.fft.irfftn(np.fft.rfftn(r.normal(size=(n, n, n)).astype(np.float32)) * np.where(f >= low, 1 / np.maximum(f, 1) ** slope, 0), s=(n, n, n)).astype(np.float32)
    return a / a.std()

def cumulus(i, shape=(184, 128, 112)):
    """Puffs grow on puffs above a flat base; fractal noise frays the edges."""
    nx, ny, nz = shape; r = np.random.default_rng(100 + i); h = 2 / nx
    puffs = []
    for _ in range(13):
        x = r.normal(0, .36); puffs.append((np.clip(x, -.66, .66), r.uniform(-.24, .24), r.uniform(.05, .16), r.uniform(.17, .29) * (1.2 - abs(x))))
    peak = r.uniform(-.25, .25)
    for k in range(5): puffs.append((peak + r.normal(0, .15), r.uniform(-.1, .1), .16 + k * .115, .30 - k * .03))
    for level in range(2):
        for x, y, z, q in list(puffs[-46:] if level else puffs):
            for _ in range(5 if level else 6):
                d = r.normal(size=3); d /= np.linalg.norm(d); d[2] = abs(d[2]) * .9 + .05
                puffs.append((x + d[0] * q * .82, y + d[1] * q * .82, z + d[2] * q * .82, q * r.uniform(.34, .56)))
    X = np.linspace(-1, 1, nx, dtype=np.float32)[:, None, None]; Y = (np.arange(ny, dtype=np.float32) * h - ny * h / 2)[None, :, None]; Z = (np.arange(nz, dtype=np.float32) * h - .06)[None, None]
    field = np.full(shape, 9, np.float32)
    for x, y, z, q in puffs:
        lo = [max(0, int((c - q * 1.7 - o) / h)) for c, o in ((x, -1), (y, -ny * h / 2), (z, -.06))]; hi = [min(n, int((c + q * 1.7 - o) / h) + 2) for c, o, n in ((x, -1, nx), (y, -ny * h / 2, ny), (z, -.06, nz))]
        if any(p >= q_ for p, q_ in zip(lo, hi)): continue
        s = tuple(slice(p, q_) for p, q_ in zip(lo, hi))
        d = np.sqrt((X[s[0]] - x) ** 2 + (Y[:, s[1]] - y) ** 2 + (Z[:, :, s[2]] - z) ** 2) - q
        field[s] = np.minimum(field[s], d)
    n = noise3(192, 2.0, 300 + i, 4)[:nx, :ny, :nz] * .020 + noise3(192, 1.1, 400 + i, 22)[:nx, :ny, :nz] * .003
    billow = np.abs(noise3(192, 2.1, 500 + i, 5)[:nx, :ny, :nz]) * .052 + np.abs(noise3(192, 2.0, 600 + i, 13)[:nx, :ny, :nz]) * .017
    base = np.clip((Z + .01 + n * .8) / .05, 0, 1)
    return np.clip(-(field + n - billow + .004) / .014, 0, 1) * base

mat = b.data.materials.new("cloud"); mat.use_nodes = True; t = mat.node_tree; t.nodes.clear()
info = t.nodes.new("ShaderNodeAttribute"); info.attribute_name = "density"
mul = t.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = 9
sc = t.nodes.new("ShaderNodeVolumeScatter"); sc.inputs["Color"].default_value = (.995, .996, 1, 1); sc.inputs["Anisotropy"].default_value = .3
o = t.nodes.new("ShaderNodeOutputMaterial"); t.links.new(info.outputs["Fac"], mul.inputs[0]); t.links.new(mul.outputs[0], sc.inputs["Density"]); t.links.new(sc.outputs[0], o.inputs["Volume"])
kinds = []
for i in range(5):
    g = vdb.FloatGrid(); g.copyFromArray(cumulus(i), tolerance=.004); g.name = "density"; g.gridClass = vdb.GridClass.FOG_VOLUME
    g.transform = vdb.createLinearTransform(voxelSize=2 / 184); g.transform.postTranslate((-1, -128 / 184, -.06))
    p = str(out / f"cloud{i}.vdb"); vdb.write(p, grids=[g]); v = b.data.volumes.new(f"cloud{i}"); v.filepath = p; v.materials.append(mat); kinds.append(v)
print("clouds sculpted", flush=True)
def place(az, el, dist, size, tall=1.):
    ob = b.data.objects.new("c", kinds[int(rng.integers(5))]); scene.collection.objects.link(ob); a = radians(az)
    ob.location = (sin(a) * cos(radians(el)) * dist, cos(a) * cos(radians(el)) * dist, sin(radians(el)) * dist)
    ob.scale = (size, size, size * tall); ob.rotation_euler = (0, 0, -a + rng.uniform(-.35, .35) + (pi if rng.random() < .5 else 0))
# Banks stand on the planet's horizon, which dips well below eye level.
az = -180
while az < 180:
    big = rng.random() < .55; place(az, rng.uniform(-27, -21), rng.uniform(46, 60), rng.uniform(17, 25) if big else rng.uniform(9, 14), rng.uniform(.9, 1.2) if big else .85); az += rng.uniform(17, 27) if big else rng.uniform(10, 17)
for _ in range(18): place(rng.uniform(-180, 180), rng.uniform(-30, -22), rng.uniform(62, 84), rng.uniform(16, 25), .9)
for _ in range(16): place(rng.uniform(-180, 180), rng.uniform(4, 34), rng.uniform(70, 95), rng.uniform(8, 16), .6)
cd = b.data.cameras.new("pano"); cd.type = "PANO"; cd.clip_end = 500
try: cd.panorama_type = "EQUIRECTANGULAR"
except AttributeError: cd.cycles.panorama_type = "EQUIRECTANGULAR"
cam = b.data.objects.new("pano", cd); cam.rotation_euler = (pi / 2, 0, 0); scene.collection.objects.link(cam); scene.camera = cam
sun = b.data.objects.new("sun", b.data.lights.new("sun", "SUN")); sun.data.energy = 17; sun.data.color = (1, .93, .82); sun.data.angle = .03
sun.rotation_euler = (radians(90 - 46), 0, pi); scene.collection.objects.link(sun)
from mathutils import Vector
sun.rotation_euler = Vector((0, -cos(radians(46)), -sin(radians(46)))).to_track_quat("-Z", "Y").to_euler()
w = b.data.worlds.new("w"); scene.world = w; w.use_nodes = True; n = w.node_tree; bg = n.nodes.get("Background") or n.nodes.new("ShaderNodeBackground")
bg.inputs[0].default_value = (.46, .66, 1, 1); bg.inputs[1].default_value = 1.0
scene.render.engine = "CYCLES"; pr = b.context.preferences.addons["cycles"].preferences
for kind in ("OPTIX", "METAL"):
    try: pr.compute_device_type = kind
    except TypeError: continue
    pr.get_devices()
    for d in pr.devices: d.use = d.type == kind
    if any(d.use for d in pr.devices): scene.cycles.device = "GPU"; print("Clouds on", [d.name for d in pr.devices if d.use], flush=True); break
c = scene.cycles; c.samples = S; c.use_denoising = True; c.volume_bounces = 9; c.max_bounces = 10; c.use_adaptive_sampling = True; c.adaptive_threshold = .03
if hasattr(c, "volume_step_rate"): c.volume_step_rate = 1.
scene.render.film_transparent = True; scene.render.resolution_x = W; scene.render.resolution_y = W // 2; scene.render.resolution_percentage = 100
# Only the band that can be seen: 40 degrees below to 50 above eye level.
scene.render.use_border = True; scene.render.use_crop_to_border = True; scene.render.border_min_x = 0; scene.render.border_max_x = 1; scene.render.border_min_y = 50 / 180; scene.render.border_max_y = 140 / 180
scene.view_settings.view_transform = "Standard"; scene.view_settings.exposure = -2.3
scene.render.image_settings.file_format = "PNG"; scene.render.image_settings.color_mode = "RGBA"; scene.render.filepath = str(out / "clouds.png")
b.ops.render.render(write_still=True); print("clouds saved", flush=True)
