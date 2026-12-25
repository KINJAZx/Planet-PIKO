"""Planet Piko models. Run in a NEW background Blender process:
  blender -b --factory-startup --python-exit-code 1 -P art/atelier.py -- --only car [--render]
Names used by the game: Roadster, Steer*, Rolling*, Piko, Fur, Eye*, Tail*, material FFBC22 for the paint.
"""
import bpy as b, os, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sculpt import *
assert b.app.background
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = args[args.index("--only") + 1].split(",") if "--only" in args else ["car", "garage", "market", "arcade", "carousel", "tower", "toys"]
out = Path(os.environ.get("PIKO_OUT", "art/renders")).resolve(); out.mkdir(exist_ok=True, parents=True)
b.ops.wm.read_factory_settings(use_empty=True); scene = b.context.scene; scene.render.engine = "CYCLES"; print("Atelier on", gpu(), flush=True)
gold, cream, red, mint, dark, denim, chrome, tire, leather, wood, light, brass, duckY = "FFBC22", "FFF0CC", "E03936", "43BDAD", "292039", "2C5F8A", "D7E0E2", "272437", "893D22", "BD7142", "FFF1A2", "E9B949", "FFD21E"
mat("Glass", hex="BFE6EA", alpha=.16, rough=.04); mat(WHITE, hex="FFFFFF", rough=.62)
def begin(name): Kit.root = node(name); return Kit.root
arcs = lambda c, r, a0, a1, n, plane="xz": [V(*c) + r * (V(cos(a), 0, sin(a)) if plane == "xz" else V(cos(a), sin(a), 0) if plane == "xy" else V(0, cos(a), sin(a))) for a in np.linspace(a0, a1, n)]

# ================================================================ car
def tyre(parent, side, spare=False):
    n = 30 if spare else 60; k0 = .5 if spare else 1; prof = V((.175, -.105), (.215, -.135), (.262, -.140), (.297, -.122), (.311, -.088), (.314, -.03), (.314, .03), (.311, .088), (.297, .122), (.262, .140), (.215, .135), (.175, .105))
    tread = lambda a, i: 1 - .030 * ((np.floor(a / (2 * pi) * n + (i % 2) * .5) % 2 == 0) & (i >= 4) & (i <= 7))
    lathe(prof, tire, axis="x", n=n, parent=parent, wob=tread)
    for s in ((side,) if not spare else (-1, 1)):
        P = lambda *q: [(r, h * s) for r, h in q]; fl = s < 0
        lathe(P((.262, .1405), (.255, .1455), (.222, .1445), (.212, .137)), cream, axis="x", n=int(36 * k0), parent=parent, flip=fl)
        lathe(P((.214, .134), (.204, .152), (.188, .150), (.178, .118), (.150, .108), (.112, .112)), chrome, axis="x", n=int(36 * k0), parent=parent, flip=fl)
        lathe(P((.150, .110), (.142, .120), (.112, .122), (.100, .116)), mint, axis="x", n=int(36 * k0), parent=parent, flip=fl)
        lathe(P((.106, .112), (.092, .146), (.060, .168), (.024, .176), (0, .177)), chrome, axis="x", n=int(28 * k0), parent=parent, flip=fl)
        for k in range(0 if spare else 10): a = k * pi / 5; ball((.128 * s, .166 * cos(a), .166 * sin(a)), .0125, dark, n=6, parent=parent)
def build_car():
    root = begin("Roadster")
    def hull(p):
        q = both(p); y = p[..., 1]
        d = rbox(q, (0, 0, .555), (.60, 1.18, .225), .2); d = smin(d, ell(q, (0, -.70, .64), (.61, .60, .335)), .16); d = smin(d, ell(q, (0, .74, .62), (.555, .60, .30)), .16)
        d = smin(d, rbox(q, (0, .36, .83), (.52, .16, .10), .08), .16); d = smin(d, rbox(q, (0, -.05, .80), (.625, .60, .10), .09), .10)
        d = smin(d, ell(q, (.655, -.83, .53), (.205, .515, .375)), .055); d = smin(d, ell(q, (.645, .84, .50), (.205, .50, .345)), .055)
        return smin(d, rbox(q, (.655, 0, .315), (.10, .55, .045), .04), .06)
    cockpit = lambda p: rbox(p, (0, -.075, 1.02), (.475, .435, .44), .13)
    def body(p):
        q = both(p); d = smax(hull(p), -cockpit(p), .045); d = smax(d, -cylx(q, (.80, -.84, .316), .352, .27), .025); d = smax(d, -cylx(q, (.80, .84, .316), .352, .27), .025); return smax(d, .235 - p[..., 2], .03)
    organic("Paint", body, (-.95, -1.42, .15), (.95, 1.42, 1.1), .0235, [gold, leather, dark], ratio=.30,
            zones=lambda p: np.where(cockpit(p) < .012, 1, np.where((np.minimum(cylx(both(p), (.80, -.84, .316), .352, .27), cylx(both(p), (.80, .84, .316), .352, .27)) < .004) | (p[:, 2] < .25), 2, 0)))
    on = lambda s, d: hit(body, s, d)
    def trace(starts, d, r, m, lift=.0, **kw): pts = []; [pts.append(q + n * lift) for q, n in (on(s, d) for s in starts)]; tube(pts, r, m, n=kw.pop("n", 6), **kw)
    for s in (-1, 1):
        trace([(s * 1.5, y, .565) for y in np.linspace(-.30, .30, 16)], (-s, 0, 0), .014, chrome, .006)
        # Rolled lips hide the seam between paint and wheel wells.
        for y in (-.84, .84): trace([(s * 1.5, y + .360 * cos(a), .316 + .360 * sin(a)) for a in np.linspace(-.04, pi + .04, 32)], (-s, 0, 0), .0165, gold, -.003, n=7)
        for y in (-.40, .37): trace([(s * 1.5, y + .03 * (z - .6), z) for z in np.linspace(.40, .84, 12)], (-s, 0, 0), .0055, dark, -.001, n=5)
        q, n = on((s * 1.5, -.26, .72), (-s, 0, 0)); tube([q + n * .0, q + n * .035, q + n * .035 + V(0, .13, 0), q + V(0, .13, 0)], .013, chrome)
        # Fender piping, lamps, mirrors.
        for y, r, tag in ((1.6, .118, "Lamp"), (-1.7, .086, "Tail")):
            x, z = s * (.585 if y > 0 else .60), .60 if y > 0 else .585; d = V(0, -np.sign(y), 0); q, n = on((x, y, z), d); g = np.sign(y); f = g < 0
            lathe([(r * 1.02, -.07 * g), (r * 1.22, -.005 * g), (r * 1.2, .022 * g), (r * 1.02, .034 * g), (r * .98, .012 * g)], chrome, q, "y", 28, flip=not f)
            lathe([(r * 1.0, .010 * g), (r * .92, .034 * g), (r * .66, .052 * g), (r * .3, .062 * g), (0, .064 * g)], light if y > 0 else "E02018", q, "y", 24, name=tag + str(s), flip=not f)
        tube([(s * .66, .43, .86), (s * .72, .44, .98), (s * .755, .43, 1.075)], [.014, .011, .011], chrome); lathe([(0, .055), (.05, .045), (.082, .012), (.088, -.012), (.08, -.022)], chrome, (s * .765, .425, 1.115), "y", 24); lathe([(.079, -.020), (0, -.019)], "1B4B55", (s * .765, .425, 1.115), "y", 24)
        cyl((s * .30, -1.36, .245), .042, .26, chrome, "y", 14) if s > 0 else None; cyl((s * .30, -1.492, .245), .031, .006, dark, "y", 14) if s > 0 else None
    rim = [(sx * .335 + .152 * cos(a), -.075 + sy * .295 + .152 * sin(a), 2) for sx, sy, a0 in ((1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi), (1, -1, 1.5 * pi)) for a in np.linspace(a0, a0 + pi / 2, 7)]; trace(rim, (0, 0, -1), .016, leather, .002, n=8, closed=True)
    # Bumpers wrap around the corners.
    for g in (-1, 1):
        w = [(x, g * (1.335 - .40 * max(0, abs(x) - .40) ** 1.7 * 1.4), .335) for x in np.linspace(-.80, .80, 23)]; tube(w, [.034 if i in (0, 22) else .06 for i in range(23)], cream, n=12)
        for s in (-1, 1): organic("over", lambda p, s=s: smin(cone(p, (s * .325, g * 1.385, .27), (s * .325, g * 1.385, .43), .042, .036), ell(p, (s * .325, g * 1.34, .335), (.05, .06, .07)), .03), (s * .325 - .12, g * 1.36 - .13, .18), (s * .325 + .12, g * 1.36 + .13, .52), .016, cream, ratio=.5)
        box((0, g * 1.391, .347), (.50, .022, .185), dark, .008); [box((0, g * 1.396, .347 + k * .0885), (.50, .026, .008), chrome, .003) for k in (-1, 1)]
    # Grille.
    front = [on((x, 1.7, z), (0, -1, 0))[0] for x, z in [(.30 * cos(a), .56 + .135 * sin(a)) for a in np.linspace(0, 2 * pi, 36, endpoint=False)]]; tube(front, .018, chrome, closed=True)
    for x in np.linspace(-.24, .24, 11):
        h = .13 * math.sqrt(1 - (x / .30) ** 2); q = [on((x, 1.7, z), (0, -1, 0))[0] + V(0, .006, 0) for z in (.56 - h, .56, .56 + h)]; tube(q, .0095, chrome, n=5)
    P = np.array([[on((.285 * r * cos(a), 1.7, .56 + .127 * r * sin(a)), (0, -1, 0))[0] + V(0, .003, 0) for a in np.linspace(0, 2 * pi, 24, endpoint=False)] for r in (.02, .55, 1)]); grid("grille", P, dark, close=True, flip=True)
    trace([(0, y, 2) for y in np.linspace(.62, 1.16, 12)], (0, 0, -1), .012, chrome, .006); q, n = on((0, 1.13, 2), (0, 0, -1)); ball(q + V(0, 0, .035), (.022, .05, .03), chrome)
    for s in (-1, 1): trace([(s * (.40 - .10 * t * t), .56 + .62 * t, 2) for t in np.linspace(.16, 1, 12)], (0, 0, -1), .0048, dark, -.001, n=5)
    trace([(x, -.60 - .60 * math.sqrt(max(0, 1 - (x / .44) ** 2)) * 1., 2) for x in np.linspace(-.439, .439, 26)], (0, 0, -1), .0048, dark, -.001, n=5)
    # Interior: rolled leather bench, dash, wheel, glass.
    def bench(p):
        x = p[..., 0]; pleat = .013 * np.abs(np.sin(x * 16.5)); d = rbox(p, (0, -.435 + 0, .92), (.475, .095, .235), .085) + pleat; return smin(d, rbox(p, (0, -.22, .72), (.46, .24, .085), .07) + pleat, .05)
    organic("seat", bench, (-.55, -.62, .58), (.55, .1, 1.2), .0215, leather, ratio=.45, paint=lambda v, n: np.ones((len(v), 3)) * V(1.35, 1.2, 1.1))
    tube([(x, -.437, 1.155 - .5 * max(0, abs(x) - .36) ** 1.5) for x in np.linspace(-.44, .44, 15)], .017, "C98A55")
    tube([(x, .325 + .02 * cos(x * 3), .905) for x in np.linspace(-.455, .455, 13)], .036, leather, n=10); box((0, .335, .82), (.90, .05, .15), wood, .02)
    for x in (-.25, -.09, .23): lathe([(.058, -.01), (.058, -.03), (.048, -.032), (.046, -.022)], chrome, (x, .313, .835), "y", 20, flip=True); lathe([(.048, -.024), (0, -.025)], cream, (x, .313, .835), "y", 20, flip=True); box((x + .012, .285, .845), (.006, .004, .04), red, .001, rot=(0, .7, 0))
    c, tilt = V(-.0, .235, 1.0), -.62; ring = lambda r, k: [c + V(r * cos(a), -r * sin(a) * sin(tilt) * -1 * .55 * -1, r * sin(a) * .86) for a in np.linspace(0, 2 * pi, k, endpoint=False)]
    tube(ring(.168, 28), .0165, wood, closed=True, n=8); [tube([c, ring(.165, 3)[k]], .010, chrome, n=6) for k in range(3)]; ball(c, .032, brass); tube([c, c + V(0, .13, -.12)], .018, dark)
    top = [(x, .50 - .10 * (x / .5) ** 2, 1.175 - .05 * (abs(x) / .5) ** 4) for x in np.linspace(-.50, .50, 15)]; foot = [on((x * 1.06, .56 - .13 * (x / .5) ** 2, 2), (0, 0, -1))[0] for x in np.linspace(-.50, .50, 15)]
    tube([foot[0], *top, foot[-1]], .0155, chrome, n=8); tube(foot, .012, chrome, n=6); tube([foot[7], top[7]], .009, chrome, n=6); grid("glass", np.array([foot, top]), "Glass")
    # Luggage on a chrome rack.
    zz = .895
    for y in (-.70, -1.185): tube([(x, y, zz) for x in np.linspace(-.47, .47, 5)], .0135, chrome)
    for x in np.linspace(-.40, .40, 6): tube([(x, -.69, zz), (x, -1.19, zz)], .010, chrome, n=6)
    rail = [(-.49, -.70, zz + .02), (-.49, -.70, zz + .10), (-.49, -1.13, zz + .10), (-.42, -1.225, zz + .10), (.42, -1.225, zz + .10), (.49, -1.13, zz + .10), (.49, -.70, zz + .10), (.49, -.70, zz + .02)]; tube(rail, .0145, chrome)
    for x, y in ((-.40, -.72), (.40, -.72), (-.36, -1.16), (.36, -1.16)): q, _ = on((x, y, 2), (0, 0, -1)); tube([q, (x, y, zz)], .012, chrome, n=6); cyl(q + V(0, 0, .004), .026, .014, chrome, n=12)
    organic("case", lambda p: rbox(p, (0, -.945, 1.035), (.425, .225, .125), .055) + .004 * (np.abs(p[..., 2] - 1.055) < .010), (-.5, -1.25, .86), (.5, -.65, 1.22), .019, mint, ratio=.4, paint=lambda v, n: (np.ones((len(v), 1)) * V(.92, .92, .92)) * (1 + .05 * np.sin(v[:, :1] * 31) * np.sin(v[:, 2:] * 27)))
    tube([(x, y, 1.055) for x, y in ((-.426, -.76), (-.426, -1.13), (-.385, -1.172), (.385, -1.172), (.426, -1.13), (.426, -.76), (.385, -.718), (-.385, -.718))], .0085, brass, closed=True, n=6)
    for s in (-1, 1):
        x = s * .255; loop = [(x, -.715, .915), (x, -.713, 1.10), (x, -.745, 1.163), (x, -.80, 1.167), (x, -1.09, 1.167), (x, -1.145, 1.163), (x, -1.177, 1.10), (x, -1.175, .915)]
        for q0, q1 in zip(loop, loop[1:]): slab(q0, q1, .014, .068, leather, bev=.004)
        box((x, -1.187, 1.06), (.088, .012, .070), brass, .004); box((x, -1.194, 1.06), (.054, .010, .038), leather, .003); box((x, -1.199, 1.06), (.008, .008, .06), brass, .002)
        for cx in (-.40, .40):
            for z in (.925, 1.145): ball((cx * 1.0, -.735 if s > 0 else -1.155, z), (.042, .034, .030), leather, n=10)
    tube([(-.095, -1.175, 1.0), (-.085, -1.212, .985), (.085, -1.212, .985), (.095, -1.175, 1.0)], .0145, leather); [box((x, -1.175, 1.005), (.04, .014, .05), brass, .004) for x in (-.095, .095)]
    for x, z, t in ((-.12, 1.095, "F4D35E"), (.06, 1.105, "F4745C")): lathe([(0, .0), (.036, .0), (.038, .004)], t, (x, -1.172, z), "y", 14, flip=True)
    for i in (-1, 1):
        for j in (-1, 1): p = node(f"Steer{i}{j}", (i * .676, j * .84, .316), root); w = node(f"Rolling{i}{j}", parent=p); tyre(w, i)
    # ------------------------------------------------ Piko
    fur, stripe, pale, pink = lin("F08A32"), lin("B4481A"), lin("FFE9CC"), lin("F59A8C"); L = lambda c: V(*c)
    def torso(p):
        q = both(p); d = smin(ell(p, (0, -.02, .93), (.265, .215, .27)), ell(p, (0, -.01, 1.12), (.215, .165, .14)), .1)
        arm = np.minimum(cone(q, (.225, .0, 1.105), (.325, .11, .99), .088, .078), cone(q, (.325, .11, .99), (.205, .225, 1.015), .078, .064)); return smin(d, arm, .055)
    def clothes(v, n):
        x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; arm = (x > .235) | ((y > .13) & (z > .96) & (x > .12)); back = y < 0
        strap = back & (np.abs(x - .02 - (z - .985) * .72) < .032) | (~back & (np.abs(x - .115) < .032)); bib = (z < .985 + .05 * back) | (~back & (z < 1.05) & (x < .15)); c = np.where(((bib | strap) & ~arm)[:, None], lin("2F6596"), lin("FFF0D2"))
        cuff = arm & (y > .185); seam = (np.abs(z - (.968 + .05 * back)) < .008) & ~arm; return np.where(cuff[:, None], lin("E8CFA0"), np.where(seam[:, None], lin("D9A54E"), c))
    organic("torso", torso, (-.5, -.30, .62), (.5, .40, 1.30), .0185, WHITE, clothes, ratio=.55)
    for s in (-1, 1):
        organic("paw", lambda p, s=s: smin(ell(p, (s * .172, .262, 1.035), (.068, .062, .060)), np.minimum(ell(p, (s * .155, .315, 1.025), (.026, .03, .026)), np.minimum(ell(p, (s * .190, .315, 1.045), (.026, .03, .026)), ell(p, (s * .130, .295, 1.05), (.024, .03, .024)))), .02), (s * .16 - .13, .15, .92), (s * .16 + .13, .39, 1.16), .013, WHITE, lambda v, n: np.where(v[:, 1:2] > .285, L(pale), L(fur)), ratio=.5); ball((s * .115, .150, 1.075), (.02, .012, .02), brass, n=10)
    tube([V(.075 * cos(a), -.005 + .0 + .165 * sin(a) * 1.0, 1.225) * V(2.1, 1, 1) for a in np.linspace(0, 2 * pi, 22, endpoint=False)], .040, red, closed=True, n=10)
    head = node("Piko", (0, .02, 1.44), root)
    def ears(p):
        l = both(p) * V(1, 1.55, 1); return cone(l, (.225, -.02, .20), (.318, -.03, .465), .140, .022) * .72
    scoop = lambda p: cone(both(p) * V(1, 1.3, 1), (.236, .110, .20), (.310, .066, .412), .092, .012) * .8
    def skull(p):
        q = both(p); d = ell(p, (0, 0, .0), (.405, .335, .345)); d = smin(d, ell(q, (.225, .085, -.115), (.185, .20, .165)), .11); d = smin(d, ell(q, (.075, .295, -.095), (.108, .085, .080)), .045); d = smin(d, ell(p, (0, .235, -.185), (.10, .085, .055)), .05)
        d = smin(d, ears(p), .07); d = smax(d, -scoop(p), .03); return smax(d, -ell(q, (.172, .400, .045), (.090, .085, .105)), .035)
    def tabby(v, n):
        x, y, z = v.T; ax = np.abs(x); c = np.ones((len(v), 3)) * fur * (.93 + .1 * np.sin(x * 13) * np.sin(z * 17 + y * 11))[:, None]
        crown = step(.0, .16, z) * (.5 + .5 * np.cos(ax * 40)) ** 1.5 * (ax < .27) * step(-.38, -.1, z + .4 - .4 * (y > .2)); nape = (y < .05) * (.5 + .5 * np.cos((z + .32 * ax) * 36)) ** 2.2 * step(.13, .20, ax) * step(.24, .12, z); spine = (y < 0) * step(.055, .02, ax)
        cheek = (y > -.05) * (.5 + .5 * np.cos((z - .5 * ax) * 42)) ** 2.4 * step(.27, .34, ax) * step(.16, .05, z); c = mix(c, stripe, np.clip(np.maximum.reduce([crown, nape, cheek, spine]) * .86, 0, 1)[:, None])
        muz = np.maximum(step(.16, .10, np.hypot((ax - .06) * .8, (z + .115) * 1.15)) * (y > .1), step(-.13, -.21, z) * (y > .02)); brow = step(.055, .03, np.abs(np.hypot(ax - .175, z - .14) - .02)) * (y > .2) * .55; c = mix(c, pale, np.clip(np.maximum(muz, brow), 0, 1)[:, None])
        inner = (scoop(v) < .014) & (y > -.02); return np.where(inner[:, None], pink, c)
    bald = lambda v, n: np.clip(1 - .75 * step(.15, .08, np.hypot((np.abs(v[:, 0]) - .05) * .8, v[:, 2] + .08)) * (v[:, 1] > .2) - step(.125, .085, np.linalg.norm(both(v) - V(.172, .30, .04), axis=1)) - (scoop(v) < .02), .06, 1)
    organic("Fur", skull, (-.56, -.42, -.36), (.56, .46, .56), .0195, WHITE, tabby, ratio=.40, parent=head, length=bald)
    for s in (-1, 1):
        eye(f"Eye{s}", (s * .172, .292, .040), (.066, .050, .086), (((.32, .75, .62), .30), ((-.4, .8, -.45), .15)), 28, parent=head)
        for k in (-1, 0, 1): tube([(s * .15, .345, -.105 + k * .02), (s * .29, .345, -.095 + k * .045), (s * .43, .27, -.095 + k * .085)], [.0042, .0034, .001], cream, n=4, parent=head)
        tube([(s * (.046 - .046 * cos(t)), .393 - .020 * t / pi, -.098 - .036 * sin(t)) for t in np.linspace(0, pi * .92, 11)], .0055, "5A2418", n=6, parent=head)
    organic("nose", lambda p: smin(ell(p, (0, .378, -.055), (.036, .026, .020)), ell(p, (0, .384, -.074), (.016, .018, .018)), .02), (-.08, .32, -.13), (.08, .43, -.01), .009, "D9574F", ratio=.6, parent=head)
    # Goggles pushed up on the forehead, strap all the way round.
    tilt = lambda a: V(cos(a), sin(a), .165 + .10 * sin(a)); cen = V(0, 0, .165)
    skin = lambda p: smin(ell(p, (0, 0, .0), (.405, .335, .345)), ell(both(p), (.225, .085, -.115), (.185, .20, .165)), .11); loop = []
    for a in np.linspace(0, 2 * pi, 40, endpoint=False): d = unit(V(cos(a), sin(a), .30 * sin(a))); t = [hit(skin, cen + V(0, 0, k) + d * .9, -d)[0] + d * .036 for k in (-.036, -.030, .030, .036)]; loop.append([t[0] - d * .014, t[1], t[2], t[3] - d * .014])
    grid("strap", np.array(loop + [loop[0]]), leather, parent=head, flip=True); q = np.array(loop[30][1:3]).mean(0); box(q + V(0, -.004, 0), (.085, .016, .088), brass, .005, rot=(-.28, 0, 0), parent=head); box(q + V(0, -.010, 0), (.050, .012, .050), leather, .004, rot=(-.28, 0, 0), parent=head)
    for s in (-1, 1):
        c, d = V(s * .125, .315, .255), unit(V(s * .10, .86, .50)); M = np.array(Vector(d).to_track_quat("Z", "Y").to_matrix())
        def turn(prof, m, n=28, **kw): o = lathe(prof, m, n=n, parent=head, **kw); v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", v); o.data.vertices.foreach_set("co", (v.reshape(-1, 3) @ M.T + c).ravel())
        turn([(.098, -.075), (.108, -.03), (.108, .012), (.098, .022)], leather); turn([(.104, .008), (.110, .022), (.104, .040), (.090, .044), (.082, .032)], chrome); turn([(.086, .030), (.066, .042), (.034, .049), (0, .051)], "1B4B55")
    tube([(-.03, .345, .262), (0, .352, .268), (.03, .345, .262)], .017, chrome, parent=head)
    export(root, out / "car.glb", True); return root

# ================================================================ shared scenery
def duck_field(p, s=1.):
    p = p / s; q = both(p); d = ell(p, (0, .10, .0), (.40, .54, .335)); d = smin(d, cone(p, (0, .42, .06), (0, .70, .30), .20, .04), .16); d = smin(d, ell(p, (0, -.17, .52), (.315, .325, .305)), .10)
    d = smin(d, ell(q, (.385, .13, .03), (.085, .31, .185)), .035); d = smin(d, cone(q, (.41, .33, .06), (.43, .50, .15), .07, .02), .05); return d * s
def duck(pos, s, h=.034, ratio=.45, yaw=0.):
    """Rubber duck facing -y."""
    g = node("duck", pos, Kit.root); g.rotation_euler = (0, 0, yaw)
    organic("duck", lambda p: smax(duck_field(p, s), (-.315 * s) - p[..., 2], .03 * s), (-.62 * s, -.62 * s, -.40 * s), (.62 * s, .84 * s, .92 * s), h * s, duckY, ratio=ratio, parent=g)
    def beak(p): p = p / s; up = ell(p, (0, -.52, .505), (.150, .185, .050)); lo = ell(p, (0, -.475, .455), (.115, .135, .038)); return smin(smin(up, lo, .015), ell(p, (0, -.45, .545), (.085, .09, .055)), .05) * s
    organic("beak", beak, (-.25 * s, -.75 * s, .36 * s), (.25 * s, -.28 * s, .66 * s), .020 * s, "F2701D", ratio=.5, parent=g)
    for k in (-1, 1): c, n = hit(lambda p: duck_field(p, s), V(k * .8, -1.2, .95) * s, V(-k * .62, .96, -.30)); eye(f"Eye{k}", c - n * .012 * s, .052 * s, (((.2, -.8, .6), .36),), 14, parent=g)
    return g
def corrugated(x0, x1, y0, z0, y1, z1, material, waves=26, sag=.0, rust=.35):
    n, m = waves * 4 + 1, 9; u, t = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m)); nrm = unit(V(0, -(z1 - z0), y1 - y0) * np.sign(y1 - y0)); lift = .026 * np.sin(u * waves * 2 * pi) + sag * np.sin(t * pi)
    P = np.stack([mix(x0, x1, u), mix(y0, y1, t), mix(z0, z1, t)], -1) + lift[..., None] * nrm; worn = np.clip(np.sin(u * 23 + 3 * np.sin(t * 5)) * np.sin(t * 7 + u * 9) * 1.6 - .75, 0, 1)[..., None] * rust; c = mix(V(1, 1, 1) * (.86 + .14 * np.sin(np.floor(u * 7) * 2.3)[..., None]), V(1.7, .52, .28), worn)
    up = (y1 > y0); grid("roof", P, material, c, flip=not up); grid("roofU", P - nrm * .018, material, c * .6, flip=up)
def awning(x0, x1, y0, z0, y1, z1, n, colours, drop=.20):
    for i in range(n):
        a, c = mix(x0, x1, i / n), mix(x0, x1, (i + 1) / n); u, t = np.meshgrid(np.linspace(0, 1, 7), np.linspace(0, 1, 7)); P = np.stack([mix(a, c, u), mix(y0, y1, t), mix(z0, z1, t) - .05 * np.sin(t * pi) + .012 * np.sin(u * pi)], -1)
        v = np.stack([mix(a, c, u), np.full_like(u, y1) + .01 * t, z1 - drop * t * (.55 + .45 * np.sin(u * pi) ** .6)], -1); Q = np.concatenate([P, v[1:]]); m = colours[i % len(colours)]; grid("cloth", Q, m, flip=True); grid("clothU", Q + V(0, .012, -.012), m, V(.62, .6, .62))
def bulbs(path, every, r=.045, m=light, sag=0):
    p = np.asarray(path, float); seg = np.linalg.norm(np.diff(p, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
    for d in np.arange(every / 2, s[-1], every): q = [np.interp(d, s, p[:, k]) for k in range(3)]; ball((q[0], q[1], q[2] - r * 1.5), (r, r, r * 1.25), m, n=8); cyl((q[0], q[1], q[2] - r * .3), r * .5, r, dark, n=7)
def lamp(x, y, z, drop=.3): tube([(x, y, z), (x, y, z - drop)], .010, dark, n=5); lathe([(.03, 0), (.05, -.03), (.15, -.11), (.155, -.12), (.14, -.112), (.04, -.03)], "2E8B84", (x, y, z - drop + .02), n=18, flip=True); ball((x, y, z - drop - .10), .062, light, n=12)
def gable(w, y, zlow, zhigh, material, n, tint=(.8, 1.05), half=1.42):
    for i in range(n):
        y0, y1 = mix(-half, half, i / n), mix(-half, half, (i + 1) / n); m = (y0 + y1) / 2; h = (zhigh - .05 - zlow) * (1 - (abs(m) + (y1 - y0) / 2) / half); 
        if h > .05: box((w, m + y, zlow + h / 2), (.05, y1 - y0 - .012, h), material, .008, tint=V(1, 1, 1) * R(*tint))
def jar(x, y, z, c, r=.07, h=.17): lathe([(0, 0), (r, 0), (r, h * .72), (r * .72, h * .86), (r * .72, h)], c, (x, y, z), n=12); cyl((x, y, z + h * 1.02), r * .78, h * .14, dark, n=12)
def wrench(x, z, L, a, y=1.12):
    d = V(cos(a), 0, sin(a)); c = V(x, y, z); slab(c - d * L * .36, c + d * L * .36, .016, .035 * L / .4, chrome, bev=.004); tube([c + d * L * .44 + .042 * V(cos(k), 0, sin(k)) for k in np.linspace(a + .75, a + 2 * pi - .75, 12)], .014, chrome, n=5); tube([c - d * L * .42 + .036 * V(cos(k), 0, sin(k)) for k in np.linspace(0, 2 * pi, 12, endpoint=False)], .013, chrome, closed=True, n=5)
def crate(x, y, z, s=.42, h=.30, yaw=0.):
    from mathutils import Euler; M = np.array(Euler((0, 0, yaw)).to_matrix()); P = lambda q: M @ V(*q) + V(x, y, z)
    for k in range(3):
        for g in (-1, 1): box(P((0, g * s * .48, h * (k + .5) / 3)), (s, .022, h / 3 - .016), wood, .004, rot=(0, 0, yaw), tint=V(1, 1, 1) * R(.85, 1.2)); box(P((g * s * .48, 0, h * (k + .5) / 3)), (.022, s * .92, h / 3 - .016), wood, .004, rot=(0, 0, yaw), tint=V(1, 1, 1) * R(.85, 1.2))
    box(P((0, 0, .02)), (s * .94, s * .92, .03), wood, .004, rot=(0, 0, yaw)); return P
def shell(w, paint, trim, floor=.12):
    """Deck, framed posts and open front shared by both shops."""
    for i in range(9): box((0, -1.36 + i * .335, floor / 2 - .02), (w + .3, .322, floor), wood, .012, tint=V(1, 1, 1) * R(.95, 1.3))
    for x in (-w / 2 + .02, 0, w / 2 - .02):
        for y in (-1.38, 1.22):
            if x == 0 and y < 0: continue
            box((x, y, 1.27), (.17, .17, 2.40), paint, .022, tint=V(1, 1, 1) * R(.9, 1.06)); box((x, y, .20), (.23, .23, .16), trim, .02); 
            if y < 0: slab((x - np.sign(x) * .05, y, 1.92), (x - np.sign(x) * .44, y, 2.34), .08, .08, paint)
    for y in (-1.38, 1.22): box((0, y, 2.37), (w + .34, .16, .17), wood, .02, tint=V(1.15, 1.1, 1.05))
    for s in (-1, 1): box((s * (w / 2 - .02), -.08, 2.38), (.15, 2.70, .16), wood, .02)
    boards(-w / 2 + .05, w / 2 - .05, .1, 2.38, 1.20, wood, 15, tint=(.62, .95))
def counter(w, paint, y=-1.12):
    boards(-w / 2 + .14, w / 2 - .14, .12, .86, y, paint, 13, tint=(.84, 1.08)); box((0, y - .04, .90), (w - .08, .50, .075), wood, .02, tint=V(1.3, 1.22, 1.15)); box((0, y - .035, .18), (w - .2, .06, .1), wood, .01)

def build_garage():
    root = begin("garage"); w = 4.7; shell(w, mint, wood); s = -1
    boards(-1.05, 1.18, .12, 2.36, -w / 2 + .06, wood, 9, axis="y", tint=(.7, 1.05)); boards(-.10, 1.18, .12, 2.36, w / 2 - .06, wood, 5, axis="y", tint=(.7, 1.05))
    for g in (-1, 1): gable(g * (w / 2 - .02), 0, 2.50, 3.16, cream, 11, (.82, 1.02))
    corrugated(-2.62, 2.62, -1.62, 2.44, .03, 3.20, "247E7C"); corrugated(-2.62, 2.62, 1.62, 2.44, -.03, 3.20, "247E7C"); tube([(x, 0, 3.225) for x in np.linspace(-2.64, 2.64, 7)], .062, mint, n=9)
    for g in (-1, 1):
        for q in (-1, 1): slab((g * 2.60, q * 1.66, 2.41), (g * 2.60, 0, 3.19), .11, .05, wood, tint=V(1.3, 1.2, 1.1))
    awning(-2.42, 2.42, -1.44, 2.30, -2.02, 1.99, 11, [red, cream]); [tube([(x, -1.42, 1.72), (x, -1.99, 1.99)], .018, dark, n=6) for x in (-2.2, 2.2)]
    # Work bench, pegboard, shelves, cabinet.
    box((-.35, .82, .92), (2.9, .62, .09), wood, .02, tint=V(1.35, 1.25, 1.15)); [box((x, y, .5), (.11, .11, .8), wood, .012) for x in (-1.7, -.35, 1.0) for y in (.58, 1.05)]; box((-.35, .85, .36), (2.75, .5, .05), wood, .01)
    box((-.35, 1.155, 1.62), (2.75, .03, .92), "C99A6B", .008); [wrench(-1.52 + i * .26, 1.62 + .02 * (i % 2), .34 + .055 * (i % 4), pi / 2 + .04 * (i % 3)) for i in range(6)]
    for i, x in enumerate((.20, .42, .64)): box((x, 1.11, 1.72), (.075, .05, .30), (red, "E9A52B", mint)[i], .012); cyl((x, 1.11, 1.46), .014, .24, chrome, n=8)
    tube([(.93 + .16 * cos(a), 1.12, 1.68 + .16 * sin(a)) for a in np.linspace(0, 2 * pi, 18, endpoint=False)], .012, dark, closed=True, n=5); tube([(.93 + .13 * cos(a), 1.10, 1.68 + .13 * sin(a)) for a in np.linspace(0, 2 * pi, 18, endpoint=False)], .012, "E9A52B", closed=True, n=5)
    for i, (x, c) in enumerate(((-1.5, "C94F3D"), (-1.28, "E8C46A"), (-1.07, mint), (.55, "5E7FA3"), (.76, "D98A3D"), (.95, "C94F3D"))): jar(x, .86, .965, c, .072 + .01 * (i % 2), .17 + .03 * (i % 3))
    box((-.45, .70, 1.03), (.30, .17, .12), "5C6670", .03); box((-.45, .70, 1.13), (.16, .24, .10), "5C6670", .02); cyl((-.45, .50, 1.06), .018, .30, chrome, "y", 8)
    crate(-1.35, .84, .39, .44, .28); crate(.1, .84, .39, .5, .26, .1)
    for k in range(5): box((1.72, .72, .28 + k * .19), (.80, .56, .175), red, .02); tube([(1.52, .43, .30 + k * .19), (1.52, .405, .30 + k * .19), (1.92, .405, .30 + k * .19), (1.92, .43, .30 + k * .19)], .010, chrome, n=6)
    box((1.72, .72, 1.22), (.86, .62, .05), "8F1F22", .012); [cyl((x, y, .14), .05, .07, dark, "x", 12) for x in (1.42, 2.02) for y in (.5, .95)]; jar(1.55, .7, 1.245, "7FB8C9"); box((1.86, .72, 1.31), (.28, .20, .13), mint, .02)
    for x, y, c in ((-2.02, .72, "3F7E8C"), (-1.98, .18, "C9582E")):
        lathe([(0, .10), (.235, .10), (.245, .13), (.235, .16), (.232, .37), (.247, .39), (.232, .41), (.232, .63), (.247, .65), (.232, .67), (.235, .84), (.245, .87), (.225, .88), (.215, .86), (0, .86)], c, (x, y, 0), n=26)
    [lamp(x, -.35, 2.42, .30) for x in (-1.35, 0, 1.35)]
    for k, (x, y, z, r) in enumerate(((2.42, -1.93, .155, 0), (2.38, -1.90, .435, 0), (2.44, -1.95, .715, 0))):
        g = node("tyre", (x, y, z), root); g.rotation_euler = (0, pi / 2, k * .7); g.scale = (1, 1.42, 1.42); tyre(g, 1, True)
    g = node("tyre", (1.78, -1.80, .43), root); g.rotation_euler = (0, -.22, 1.35); g.scale = (1, 1.35, 1.35); tyre(g, 1, True)
    box((0, -1.74, 2.68), (2.65, .07, .42), cream, .02); box((0, -1.71, 2.68), (2.78, .05, .55), wood, .02, tint=V(1.2, 1.1, 1)); text("BENGKEL BEBEK", (0, -1.79, 2.675), .285, "22537A"); [slab((x, -1.70, 2.80), (x, -1.20, 2.74), .06, .06, dark) for x in (-1.1, 1.1)]
    [box((0, y, 3.27 + 0 * y), (1.75, .15, .07), wood, .01, tint=V(1.2, 1.1, 1)) for y in (-.50, -.17, .17, .50)]; [box((x, 0, 3.17), (.12, 1.25, .16), wood, .012) for x in (-.62, .62)]
    d = duck((-.05, .02, 3.79), 1.52, yaw=-.62)
    export(root, out / "garage.glb"); return root

def cassette(c, w, body, lab, yaw=0.):
    x, y, z = c; h, d = w * .635, w * .125; organic("tape", lambda p: smax(rbox(p, c, (w / 2, d / 2, h / 2), .05 * w), -rbox(p, (x, y - d / 2, z + .04 * w), (w * .20, .03 * w, w * .075), .02 * w), .01), (x - w * .55, y - d, z - h * .6), (x + w * .55, y + d, z + h * .6), w / 74, body, ratio=.18)
    F = y - d / 2 - .012; box((x, F, z + .035 * w), (w * .86, .024, h * .66), cream, .01); [box((x, F - .014, z + .035 * w + (k - 1) * h * .115 - h * .15), (w * .86, .012, h * .075), lab[k], .003) for k in range(3)]; box((x, F - .016, z + .055 * w), (w * .50, .02, h * .27), dark, .02)
    for s in (-1, 1):
        r = w * .088; q = (x + s * w * .152, F - .03, z + .055 * w); lathe([(r * 1.5, .0), (r * 1.5, -.01), (r * 1.05, -.012)], "6B4632", q, "y", 26); lathe([(r, .0), (r, -.03), (r * .55, -.032), (r * .5, -.005)], cream, q, "y", 26)
        for k in range(6): a = k * pi / 3; box((q[0] + r * .45 * cos(a), q[1] - .02, q[2] + r * .45 * sin(a)), (r * .32, .028, r * .16), cream, .004, rot=(0, -a, 0))
    box((x, F, z - h * .405), (w * .52, .03, h * .13), "3A3044", .012); [cyl((x + a * w * .455, y - d / 2 - .004, z + e * h * .43), w * .016, .02, chrome, "y", 10) for a in (-1, 1) for e in (-1, 1)]
def build_market():
    root = begin("market"); w = 4.7; pk = "F48785"; shell(w, pk, cream); counter(w, pk)
    boards(-1.05, 1.18, .12, 2.36, -w / 2 + .06, cream, 9, axis="y", tint=(.82, 1.0)); boards(-1.05, 1.18, .12, 2.36, w / 2 - .06, cream, 9, axis="y", tint=(.82, 1.0)); [gable(g * (w / 2 - .02), 0, 2.50, 3.16, pk, 11) for g in (-1, 1)]
    corrugated(-2.62, 2.62, -1.62, 2.44, .03, 3.20, "C8443F", rust=.12); corrugated(-2.62, 2.62, 1.62, 2.44, -.03, 3.20, "C8443F", rust=.12); tube([(x, 0, 3.225) for x in np.linspace(-2.64, 2.64, 7)], .062, cream, n=9)
    awning(-2.42, 2.42, -1.44, 2.30, -2.06, 1.97, 11, [cream, "2FA598"])
    tones = ["E8503E", "F3B72F", "2FA598", "2D6FA3", "F7E3B4", "8C5AA8", "F08A5D", "3B3350"]
    for k, z in enumerate((1.10, 1.44, 1.78, 2.10)):
        box((0, 1.0, z - .02), (4.3, .28, .035), wood, .006, tint=V(1.4, 1.3, 1.2)); x = -2.05
        while x < 2.02:
            if R() < .10: x += .16; continue
            t = R(.04, .055) if k % 2 else R(.17, .20); h = .20 if k % 2 else .125; box((x + t / 2, .95, z + h / 2), (t - .006, .15, h), tones[int(R(0, 8))], .004, tint=V(1, 1, 1) * R(.85, 1.1), cuts=[0, 0, 0]); (box((x + t / 2, .872, z + h * .55), (t * .72, .006, h * .45), cream, .001, cuts=[0, 0, 0]) if not k % 2 else None); x += t
    # Boombox and record crates on the counter.
    box((-1.35, -1.12, 1.17), (.98, .27, .44), "3B4A63", .045); box((-1.35, -1.262, 1.19), (.30, .02, .17), dark, .008); box((-1.35, -1.268, 1.325), (.86, .02, .055), cream, .006); tube([(-1.76, -1.12, 1.38), (-1.74, -1.12, 1.52), (-.96, -1.12, 1.52), (-.94, -1.12, 1.38)], .020, chrome)
    for s in (-1, 1): q = (-1.35 + s * .315, -1.26, 1.16); lathe([(.135, .0), (.135, -.022), (.112, -.026), (.095, -.004), (.045, .012), (.04, -.012), (0, -.022)], chrome, q, "y", 26); lathe([(.112, -.012), (.045, .004)], dark, q, "y", 26)
    [cyl((-1.55 + k * .10, -1.12, 1.405), .02, .03, (red, "E9A52B", mint, cream, cream)[k], n=10) for k in range(5)]
    for x, yaw in ((.15, .08), (1.62, -.12)):
        P = crate(x, -1.10, .945, .46, .23, yaw)
        for i in range(9): box(P(((i - 4) * .046, 0, .22)), (.026, .34, .26), tones[(i * 3 + int(x * 5)) % 8], .003, rot=(0, .06 * R(-1, 1), yaw), cuts=[0, 0, 0])
    for i in range(4): box((.88 + .008 * R(-1, 1), -1.12, .955 + i * .036), (.22, .14, .032), tones[(i * 5) % 8], .004, rot=(0, 0, R(-.2, .2)))
    [lamp(x, -.45, 2.42, .28) for x in (-1.45, 0, 1.45)]; bulbs([(-2.42, -2.09, 1.84 - .0), (0, -2.09, 1.84), (2.42, -2.09, 1.84)], .44, .040)
    box((0, -.02, 3.30), (3.2, .5, .10), wood, .015); [box((x, .05, 3.25), (.12, .9, .16), wood, .01) for x in (-1.2, 1.2)]; cassette((0, -.05, 4.27), 2.90, "3A3048", ["E8503E", "F3B72F", "2FA598"])
    [slab((s * 1.0, .75, 3.0), (s * 1.0, .12, 4.3), .07, .07, dark) for s in (-1, 1)]; box((0, -1.74, 2.68), (2.45, .07, .42), "FFD65A", .02); box((0, -1.71, 2.68), (2.58, .05, .55), "C8443F", .02); text("PASAR KASET", (0, -1.79, 2.675), .30, "8C2F39"); [slab((x, -1.70, 2.80), (x, -1.20, 2.74), .06, .06, dark) for x in (-1.0, 1.0)]
    crate(-2.05, -1.86, 0, .5, .36, .3); crate(2.1, -1.80, 0, .46, .34, -.2); [box((-2.05 + R(-.14, .14), -1.86 + R(-.1, .1), .34), (.19, .12, .035), tones[k], .005, rot=(R(-.4, .4), R(-.4, .4), R(0, 3))) for k in range(6)]
    export(root, out / "market.glb"); return root

def star(c, r, m, depth=.05, y=True):
    P = [V(c[0] + (r if k % 2 == 0 else r * .47) * sin(k * pi / 5), 0, c[2] + (r if k % 2 == 0 else r * .47) * cos(k * pi / 5)) for k in range(10)]; F = [V(c[0], c[1] - depth, c[2])] + [p + V(0, c[1], 0) for p in P]; B = [V(c[0], c[1] + depth, c[2])] + F[1:]
    mesh("star", F, [(0, 1 + k, 1 + (k + 1) % 10) for k in range(10)], m, smooth=False); mesh("star", B, [(0, 1 + (k + 1) % 10, 1 + k) for k in range(10)], m, smooth=False)
def build_arcade():
    root = begin("arcade"); rd, w = "C4213C", 3.12
    organic("base", lambda p: smax(rbox(p, (0, 0, .47), (1.56, 1.27, .455), .13), -rbox(p, (.55, -1.27, .30), (.42, .10, .20), .05), .02), (-1.7, -1.42, -.05), (1.7, 1.42, 1.0), .046, rd, ratio=.35)
    box((0, 0, .055), (3.24, 2.66, .11), dark, .03); box((0, .02, .985), (2.86, 2.32, .17), "F7A8B8", .01); organic("crown", lambda p: rbox(p, (0, 0, 3.56), (1.645, 1.37, .315), .15), (-1.8, -1.5, 3.1), (1.8, 1.5, 4.0), .046, rd, ratio=.35)
    box((0, 1.20, 2.05), (2.94, .07, 2.36), "295774", .015); [star((R(-1.25, 1.25), 1.155, R(1.35, 3.1)), R(.05, .13), ("FFE08A", "7FD3CF", "F7A8B8")[k % 3], .008) for k in range(15)]
    for i in (-1, 1):
        for j in (-1, 1): tube([(i * 1.475, j * 1.185, z) for z in (.88, 1.5, 2.4, 3.30)], .062, chrome, n=14); lathe([(.10, .0), (.10, .05), (.07, .075)], brass, (i * 1.475, j * 1.185, .92), n=16)
        P = np.array([[(i * 1.485, y, z) for y in (-1.13, 1.13)] for z in (.95, 3.26)]); grid("glass", P, "Glass", flip=i < 0)
        for k in range(10): ball((i * 1.475, -1.262, 1.06 + k * .235), (.040, .034, .040), light, n=10); 
        star((i * 1.0, -1.285, .60), .15, "FFD65A", .03); box((i * 1.572, 0, .47), (.012, 1.7, .10), "FFD65A", .004); box((i * 1.572, 0, .62), (.012, 1.7, .05), cream, .003)
    # Control desk, coin slot, prize hatch.
    organic("desk", lambda p: smax(rbox(p, (0, -1.36, .575), (1.09, .305, .115), .075), p[..., 2] - .702 , .02), (-1.25, -1.76, .40), (1.25, -.98, .78), .034, mint, ratio=.4); tube([(-1.05, -1.655, .655), (1.05, -1.655, .655)], .020, chrome); [star((x, -1.672, .56), .055, cream, .012) for x in (-.8, -.4, 0, .4, .8)]
    lathe([(.17, 0), (.17, .02), (.12, .035)], chrome, (-.65, -1.42, .695), n=24); lathe([(.23, 0), (.23, .022), (.18, .03)], chrome, (.61, -1.42, .695), n=26)
    box((.55, -1.20, .30), (.80, .02, .36), dark, .008); box((.55, -1.268, .325), (.70, .02, .26), "Glass", .01); tube([(.15, -1.285, .13), (.15, -1.285, .47), (.95, -1.285, .47), (.95, -1.285, .13)], .020, chrome, closed=True)
    box((-.62, -1.28, .30), (.34, .03, .34), chrome, .012); box((-.68, -1.30, .36), (.028, .02, .11), dark, .004); cyl((-.55, -1.30, .36), .032, .02, red, "y", 14); box((-.62, -1.30, .21), (.17, .02, .07), dark, .006)
    box((0, -1.385, 3.52), (2.92, .105, .43), "FFD244", .035, cuts=[30, 0, 5]); text("P I K O", (0, -1.442, 3.515), .34, "B5322C", depth=.018); m = [(x, z) for x in np.linspace(-1.40, 1.40, 13) for z in (3.325, 3.715)] + [(x, 3.52) for x in (-1.41, 1.41)]; [ball((x, -1.45, z), (.034, .028, .034), light, n=8) for x, z in m]
    # Ball pit rim around the prizes, and a rail for the claw.
    for k in range(120):
        a = R(0, 2 * pi); x, y = 1.36 * np.clip(1.35 * cos(a), -1, 1), 1.07 * np.clip(1.35 * sin(a), -1, 1); ball((x * R(.90, 1), y * R(.90, 1), 1.085 + R(0, .05)), .058, ("F3B72F", "E8503E", "2FA598", "F7E3B4", "5A9BD4")[k % 5], n=8)
    for y in (-.95, .95): box((0, y, 3.17), (2.8, .06, .06), chrome, .01)
    star((0, 0, 4.42), .52, "FFD65A", .13); tube([(.62 * sin(a), 0, 4.42 + .62 * cos(a)) for a in np.linspace(0, 2 * pi, 44, endpoint=False)], .022, red, closed=True, n=7); lathe([(.30, 3.86), (.26, 3.93), (.10, 3.97), (.08, 4.08), (.0, 4.09)], chrome, n=22); [ball((.62 * sin(a), -.02, 4.42 + .62 * cos(a)), .045, light, n=8) for a in np.arange(0, 2 * pi, 2 * pi / 10) if abs(a - pi) > .3]
    export(root, out / "arcade.glb"); return root

def build_carousel():
    root = begin("carousel"); n = 48; stripe = lambda a, i: 1.
    lathe([(0, .0), (2.10, .0), (2.12, .03), (2.12, .10), (2.06, .12), (1.98, .12)], cream, n=n); lathe([(1.98, .11), (2.00, .14), (2.00, .27), (1.95, .295), (0, .295)], "D9674E", n=n); tube([(2.005 * cos(a), 2.005 * sin(a), .205) for a in np.linspace(0, 2 * pi, 64, endpoint=False)], .026, brass, closed=True)
    [ball((2.01 * cos(a), 2.01 * sin(a), .16 - .0), .03, light, n=8) for a in np.arange(0, 2 * pi, pi / 14)]
    for k in range(24): a0, a1 = k * pi / 12, (k + 1) * pi / 12 - .012; r, t = np.meshgrid(np.linspace(.42, 1.93, 5), np.linspace(a0, a1, 4)); grid("deck", np.stack([r * np.cos(t), r * np.sin(t), np.full_like(r, .302)], -1), wood, V(1, 1, 1) * R(1.0, 1.5), flip=True)
    lathe([(.46, .29), (.46, .40), (.40, .46), (.30, .50), (.26, .62), (.24, 1.5), (.26, 2.3), (.34, 2.42), (.46, 2.52), (.50, 2.62)], cream, n=28, wob=lambda a, i: 1 + .035 * np.cos(a * 14) * ((i >= 4) & (i <= 6))); [tube([(r * cos(a), r * sin(a), z) for a in np.linspace(0, 2 * pi, 28, endpoint=False)], .03, brass, closed=True) for r, z in ((.31, .52), (.275, 1.45), (.33, 2.40))]
    seat = ["2FA598", "E8503E", "2D6FA3", "F08A5D", "F3B72F", "8C5AA8"]
    for i in range(6):
        a = i * pi / 3; x, y = 1.48 * sin(a), -1.48 * cos(a); out_ = V(sin(a), -cos(a), 0); side = V(cos(a), sin(a), 0); tw = np.linspace(.29, 2.62, 40); tube([V(x, y, z) for z in tw], [.030 + .006 * sin(z * 34) for z in tw], brass, n=9)
        loc = lambda p: np.stack([(p - V(x, y, 0)) @ side, (p - V(x, y, 0)) @ out_, p[..., 2]], -1); lo, hi = (x - .58, y - .58, .42), (x + .58, y + .58, 1.62)
        if i == 4:
            organic("moon", lambda p: (lambda q: smax(np.maximum(np.hypot(q[..., 0] * 0 + q[..., 1], q[..., 2] - 1.0) - .46, 0) * 0 + smax(np.hypot(q[..., 1] + .02, q[..., 2] - .98) - .46, -(np.hypot(q[..., 1] + .20, q[..., 2] - 1.08) - .37), .05), np.abs(q[..., 0]) - .24, .11))(loc(p)[..., [1, 0, 2]]), lo, hi, .026, "FFD21E", ratio=.4); c = V(x, y, 0); star(tuple(c + out_ * .30 + V(0, 0, 1.52)), .10, light, .03)
        else:
            organic("seat", lambda p: (lambda q: smax(ell(q, (0, 0, .80), (.37, .35, .32)), -np.minimum(ell(q, (0, .07, 1.04), (.275, .30, .30)), rbox(q, (0, .22, 1.10), (.5, .26, .22), .08)), .03))(loc(p)), lo, hi, .028, seat[i], ratio=.4); c = V(x, y, .79) - 0 * out_; ball(c + V(0, 0, -.02), (.21, .21, .055), cream, n=14); e, nn = c + out_ * .352, out_; star_r = .085; ball(e, (.05, .05, .05), cream, n=10)
            tube([c + side * s * .35 + V(0, 0, .23) + out_ * t for s, t in ((-1, -.10), (-1, .12))], .02, brass); tube([c + side * .35 + V(0, 0, .23) + out_ * t for t in (-.10, .12)], .02, brass)
    # Striped canopy with a scalloped valance.
    for k in range(16):
        a0, a1 = k * pi / 8, (k + 1) * pi / 8; u, t = np.meshgrid(np.linspace(0, 1, 6), np.linspace(0, 1, 9)); th = mix(a0, a1, u); r = 2.26 * (1 - t) ** .92 + .06; z = 2.62 + 1.22 * t ** .82 + .05 * np.sin(u * pi) * (1 - t); m = (red, cream)[k % 2]; P = np.stack([r * np.cos(th), r * np.sin(th), z], -1); grid("canopy", P, m); grid("canopyU", P - V(0, 0, .02), m, V(.6, .58, .6), flip=True)
        u, t = np.meshgrid(np.linspace(0, 1, 8), np.linspace(0, 1, 4)); th = mix(a0, a1, u); r = 2.32 + .02 * t; P = np.stack([r * np.cos(th), r * np.sin(th), 2.63 - .30 * t * (.45 + .55 * np.sin(u * pi) ** .55)], -1); mm = (cream, red)[k % 2]; grid("val", P, mm, flip=True); grid("valI", P * V(.99, .99, 1), mm, V(.65, .63, .65))
        ball((2.33 * cos(a0), 2.33 * sin(a0), 2.64), .048, light, n=9)
    tube([(2.325 * cos(a), 2.325 * sin(a), 2.64) for a in np.linspace(0, 2 * pi, 64, endpoint=False)], .028, brass, closed=True); lathe([(.16, 3.78), (.18, 3.84), (.08, 3.90), (.06, 3.98), (.13, 4.06), (.15, 4.14), (.10, 4.24), (.0, 4.27)], brass, n=20); tube([(0, 0, 4.2), (0, 0, 4.72)], .016, brass)
    u, t = np.meshgrid(np.linspace(0, 1, 9), np.linspace(-1, 1, 3)); P = np.stack([u * .50, .05 * np.sin(u * 7) * u, 4.60 + t * .11 * (1 - u)], -1); grid("flag", P, red); export(root, out / "carousel.glb"); return root

def build_tower():
    root = begin("tower"); n = 40; r = lambda z: 1.52 - .62 * (z / 6.95) ** .82
    for k in range(5): z = np.linspace(.42 + k * 1.306, .42 + (k + 1) * 1.306, 6); lathe([(r(q), q) for q in z], (("D94933", "FFF2CF")[k % 2]), n=n)
    for row in range(3):
        for k in range(22): a = (k + .5 * (row % 2)) * 2 * pi / 22 + R(-.02, .02); rr = 1.66 - row * .03; box((rr * cos(a), rr * sin(a), .02 + row * .185), (.24, .44, .175), "A8998A", .035, rot=(0, 0, a), tint=V(1, 1, 1) * R(.75, 1.15))
    d = 1.50; box((0, -d, .92), (.80, .18, 1.36), "7A4A30", .03); box((0, -d - .055, .90), (.62, .14, 1.22), mint, .02); organic("arch", lambda p: smax(np.abs(np.hypot(p[..., 0], p[..., 2] - 1.50) - .36) - .06, np.maximum(np.abs(p[..., 1] + d + .03) - .11, 1.50 - p[..., 2]), .02), (-.5, -d - .2, 1.45), (.5, -d + .15, 2.0), .03, cream, ratio=.4); lathe([(.31, 0), (0, -.01)], "FFE08A", (0, -d - .08, 1.50), "y", 24); ball((.21, -d - .15, .9), .035, brass, n=10)
    [box((0, -1.78 - k * .24, .22 - k * .09), (1.15 + k * .16, .28, .16), "B9AA9A", .025) for k in range(3)]
    for a, z in ((-pi / 2, 3.05), (-pi / 2, 5.1), (.5, 2.4), (.5, 4.4), (2.5, 3.2), (2.5, 5.3)):
        q = V(cos(a), sin(a), 0); rr = r(z); from_ = q * (rr + .0) + V(0, 0, z); yaw = a + pi / 2; box(from_, (.46, .16, .66), cream, .03, rot=(0, 0, yaw)); box(from_ + q * .05, (.33, .10, .52), "FFE08A", .01, rot=(0, 0, yaw)); box(from_ + q * .105, (.035, .02, .52), cream, .004, rot=(0, 0, yaw)); box(from_ + q * .105, (.33, .02, .035), cream, .004, rot=(0, 0, yaw)); box(from_ + q * .06 + V(0, 0, -.36), (.56, .20, .07), "C9582E", .015, rot=(0, 0, yaw))
    lathe([(.90, 6.92), (1.12, 6.99), (1.46, 7.14), (1.50, 7.18), (1.50, 7.27), (0, 7.28)], "1F4453", n=n); [box((1.12 * cos(a), 1.12 * sin(a), 6.93), (.52, .09, .22), "1F4453", .02, rot=(0, .5, a)) for a in np.arange(0, 2 * pi, pi / 8)]
    for k in range(20): a = k * pi / 10; tube([(1.43 * cos(a), 1.43 * sin(a), 7.27), (1.43 * cos(a), 1.43 * sin(a), 7.80)], .020, cream, n=6)
    [tube([(1.43 * cos(a), 1.43 * sin(a), z) for a in np.linspace(0, 2 * pi, 44, endpoint=False)], q, cream, closed=True, n=7) for z, q in ((7.55, .017), (7.81, .030))]
    lathe([(1.02, 7.27), (1.02, 7.50), (.96, 7.54)], "D94933", n=n); lathe([(.92, 7.5), (.92, 8.92)], "Glass", n=24); [tube([(.93 * cos(a), .93 * sin(a), 7.5), (.93 * cos(a), .93 * sin(a), 8.95)], .032, "1F4453", n=6) for a in np.arange(0, 2 * pi, pi / 4)]; tube([(.93 * cos(a), .93 * sin(a), 8.2) for a in np.linspace(0, 2 * pi, 36, endpoint=False)], .02, "1F4453", closed=True, n=6)
    lathe([(0, 7.55), (.30, 7.56), (.20, 7.75), (.44, 7.95), (.50, 8.2), (.44, 8.48), (.20, 8.66), (0, 8.7)], light, n=24, wob=lambda a, i: 1 + .03 * (i % 2)); lathe([(1.26, 8.86), (1.30, 8.92), (1.22, 9.02), (1.02, 9.32), (.70, 9.68), (.32, 9.95), (.12, 10.05), (.10, 10.18), (.17, 10.28), (.12, 10.42), (0, 10.46)], "D94933", n=n, wob=lambda a, i: 1 + .012 * np.cos(a * 16) * (i < 6)); lathe([(1.26, 8.87), (.9, 8.95)], "1F4453", n=n, flip=True)
    tube([(0, 0, 10.4), (0, 0, 11.5)], .025, "314353"); u, t = np.meshgrid(np.linspace(0, 1, 11), np.linspace(-1, 1, 4)); P = np.stack([u * 1.15, .10 * np.sin(u * 6.5) * u, 11.12 + t * .28 - .05 * u], -1); grid("flag", P, "E7472A"); export(root, out / "tower.glb"); return root

def build_toys():
    root = begin("duck"); duck((0, 0, .36), 1.0, .034, .45); lathe([(.05, 1.10), (.03, 1.15), (.022, 1.30), (.022, 1.55)], "26344A", (0, -.14, .04), n=10); export(root, out / "duck.glb"); allr = [root]
    # Kept apart so the baked occlusion of one tip does not blacken the next. The game places them.
    root = begin("tips"); g = node("Spoon", (-3, 0, 0), root); organic("s", lambda p: smax(smin(ell(p, (0, 0, 0), (.115, .055, .165)), cone(p, (0, 0, -.10), (0, 0, -.30), .024, .018), .05), -ell(p, (0, -.05, .01), (.088, .05, .135)), .015), (-.2, -.12, -.36), (.2, .12, .24), .015, chrome, ratio=.5, parent=g)
    g = node("Lever", parent=root); ball((0, 0, 0), .150, "E02018", n=26, parent=g); lathe([(.05, -.20), (.045, -.15), (.07, -.13)], chrome, n=14, parent=g)
    g = node("Feather", (3, 0, 0), root); t = np.linspace(0, 1, 15); 
    for k in range(3): u = np.linspace(-1, 1, 7); w = (.105 * np.sin(pi * t ** .75) ** .8)[:, None] * u[None]; P = np.stack([w * cos(k * pi / 3), w * sin(k * pi / 3) + .03 * np.sin(t * 3)[:, None], -.22 + .50 * t[:, None] - .05 * np.abs(u)[None] + .0 * w], -1); c = mix(lin("5FC48C"), lin("D7F5B0"), t[:, None, None]) * (1 - .18 * (np.sin(t * 60)[:, None, None] > .3)); grid("f", P, WHITE, np.broadcast_to(c, P.shape), parent=g)
    tube([(0, .03 * sin(q * 3), -.24 + .52 * q) for q in np.linspace(0, 1, 8)], .010, cream, n=5, parent=g); export(root, out / "tips.glb", True); allr.append(root)
    root = begin("bear")
    def bear(p): q = both(p); d = smin(ell(p, (0, 0, 0), (.285, .262, .262)), ell(q, (.19, .01, .205), (.098, .060, .098)), .03); d = smax(d, -ell(q, (.195, -.055, .21), (.055, .035, .055)), .015); return smin(d, ell(p, (0, -.225, -.055), (.105, .075, .080)), .03)
    organic("Fur", bear, (-.36, -.36, -.32), (.36, .32, .36), .0185, WHITE, lambda v, n: np.where((ell(v, (0, -.25, -.055), (.112, .10, .088)) < 0)[:, None], V(1.5, 1.4, 1.25), 1.), ratio=.55, length=lambda v, n: np.clip(1 - .8 * (ell(v, (0, -.25, -.055), (.12, .11, .095)) < 0), .1, 1))
    for s in (-1, 1): eye(f"Eye{s}", (s * .105, -.243, .045), (.030, .022, .036), (((.3, -.8, .55), .36),), 14); ball((s * .17, -.215, -.045), (.036, .016, .024), "F59A8C", n=10)
    ball((0, -.300, -.030), (.034, .020, .024), "4A2A2A", n=12); tube([(-.040, -.292, -.074), (-.022, -.299, -.088), (0, -.302, -.080), (.022, -.299, -.088), (.040, -.292, -.074)], .006, "4A2A2A", n=5); export(root, out / "bear.glb"); allr.append(root)
    root = begin("balloon")
    prof = [(.42, 1.55), (.62, 1.85), (1.15, 2.5), (1.85, 3.35), (2.45, 4.25), (2.78, 5.15), (2.80, 5.95), (2.50, 6.75), (1.90, 7.42), (1.10, 7.88), (.45, 8.06), (0, 8.10)]; pr = np.array(prof); fine = np.stack([np.interp(np.linspace(0, 11, 34), range(12), pr[:, k]) for k in (0, 1)], -1)
    for k in range(16): u = np.linspace(0, 1, 5); th = (k + u) * pi / 8; r = fine[:, :1] * (1 + .035 * np.sin(u * pi)); P = np.stack([r * np.cos(th), r * np.sin(th), np.repeat(fine[:, 1:], 5, 1)], -1); zig = ((fine[:, 1] > 4.75) & (fine[:, 1] < 5.65))[:, None, None]; c = np.where(zig, lin("FFD25A"), (lin("E4483A"), lin("FFF1D0"))[k % 2]) * np.ones(P.shape); grid("gore", P, WHITE, c)
    lathe([(.44, 1.52), (.46, 1.56), (.44, 1.60)], leather, n=24); organic("basket", lambda p: smax(rbox(p, (0, 0, .02), (.62, .60, .48), .16) + .012 * np.sin(p[..., 2] * 62) * np.sin(np.arctan2(p[..., 1], p[..., 0]) * 26), -rbox(p, (0, 0, .30), (.52, .50, .60), .12), .03), (-.75, -.75, -.6), (.75, .75, .62), .038, wood, ratio=.5, paint=lambda v, n: (.95 + .4 * (np.sin(v[:, 2:] * 62) > 0)) * V(1, .95, .85)); tube([(.60 * np.clip(1.2 * cos(a), -1, 1), .58 * np.clip(1.2 * sin(a), -1, 1), .50) for a in np.linspace(0, 2 * pi, 28, endpoint=False)], .045, leather, closed=True)
    [tube([(x * .56, y * .54, .5), (x * .38, y * .36, 1.60)], .018, "6E4833", n=6) for x in (-1, 1) for y in (-1, 1)]; [ball((x * .66, y * .3, .0), (.10, .16, .20), "E8C46A", n=10) for x in (-1, 1) for y in (-1, 1)]; export(root, out / "balloon.glb"); allr.append(root); return allr

BUILD = dict(car=build_car, garage=build_garage, market=build_market, arcade=build_arcade, carousel=build_carousel, tower=build_tower, toys=build_toys)
made = {n: BUILD[n]() for n in ONLY}; wire(True)
def look(o, t): o.rotation_euler = (Vector(t) - o.location).to_track_quat("-Z", "Y").to_euler()
if "--render" in args:
    for q in [o for o in scene.objects if o.name.startswith("Fur")]: groom(q, 170000, .036)
    # Portraits for menus and photo cards. Transparent film, studio light, one model per image.
    c = scene.cycles; c.samples = int(args[args.index("--samples") + 1]) if "--samples" in args else 128; c.use_denoising = True; scene.render.film_transparent = True; scene.view_settings.view_transform = "Standard"; scene.view_settings.exposure = -.1
    scene.render.resolution_x, scene.render.resolution_y = (1100, 960); wd = scene.world or b.data.worlds.new("w"); scene.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes.get("Background") or wd.node_tree.nodes.new("ShaderNodeBackground"); bg.inputs[0].default_value = (.62, .80, 1, 1); bg.inputs[1].default_value = .55
    cam = b.data.objects.new("cam", b.data.cameras.new("cam")); scene.collection.objects.link(cam); scene.camera = cam; lamps = []
    for _ in range(3): l = b.data.objects.new("key", b.data.lights.new("key", "AREA")); scene.collection.objects.link(l); lamps.append(l)
    shots = dict(car=("piko", (3.0, 4.6, 2.7), (0, .05, .82), 52, 1), back=("piko-back", (1.9, -4.8, 2.5), (0, -.05, .80), 52, 1), garage=("garage", (3.9, -10.2, 4.0), (0, -.1, 2.02), 46, 2.4), market=("market", (3.9, -10.6, 4.0), (0, -.1, 2.22), 46, 2.4), arcade=("arcade", (3.6, -9.2, 4.0), (0, 0, 2.42), 48, 2.2), carousel=("carousel", (2.6, -8.6, 3.4), (0, 0, 2.2), 46, 2.2), tower=("tower", (6, -19, 7.5), (0, 0, 5.7), 48, 5))
    for n, r in made.items():
        for key in ([n, "back"] if n == "car" else [n]):
            if key not in shots: continue
            file, eye, at, lens, k = shots[key]; g = -1 if eye[1] < 0 else 1
            for q in made.values():
                for t in (q if isinstance(q, list) else [q]):
                    for o in t.children_recursive: o.hide_render = q is not r
            for l, p, e, col, s in zip(lamps, ((-3, 4 * g, 5), (3.5, 1.5 * g, 3), (0, -4 * g, 4)), (520, 200, 320), ((1, .90, .76), (.78, .88, 1), (1, .82, .62)), (2.2, 3, 2)): l.location = V(*p) * k; l.data.energy = e * k * k; l.data.color = col; l.data.size = s * k; look(l, at)
            cam.location = eye; cam.data.lens = lens; look(cam, at); scene.render.filepath = str(out / (file + ".png")); b.ops.render.render(write_still=True); print("rendered", file, flush=True)
b.ops.wm.save_as_mainfile(filepath=str(out / ("Piko-" + "-".join(ONLY) + ".blend")), compress=True)
