import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import {
  mergeGeometries,
  mergeVertices,
} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  SEA,
  axis,
  bay,
  coast,
  floor,
  KERB,
  PLAZA,
  yardDistance,
  yards,
  type Yard,
  meadow,
  roadDistance,
  roads,
  side,
  trail,
  trailDistance,
} from "./field";
import {
  furMaterial,
  foliageMaterial,
  grassMaterial,
  groundMaterial,
  rockMaterial,
  waterMaterial,
  woodMaterial,
  type Maps,
} from "./materials";
import { fuse, type Grain } from "./fuse";
import {
  boulder,
  clump,
  frangipani,
  palm,
  randomizer,
  shadeTree,
  shrub,
  tuft,
  type Random,
} from "./plants";
import {
  R,
  arc,
  closest,
  orientation,
  route,
  stops,
  tangent,
  targets,
  index,
  markers,
  prizes,
} from "./course";
const V = T.Vector3,
  PI = Math.PI;
export function solid(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  color: string,
  x = 0,
  y = 0,
  z = 0,
) {
  const o = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ color, roughness: 0.57 }),
  );
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}
export function label(
  parent: T.Object3D,
  text: string,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  bg = "#155968",
  fg = "#fff6db",
) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = Math.floor((512 * h) / w);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.roundRect(0, 0, c.width, c.height, c.height * 0.16);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 " + c.height * 0.68 + "px sans-serif";
  ctx.fillText(text, c.width / 2, c.height * 0.54, c.width * 0.91);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
export function frame(
  p: InstanceType<typeof V>,
  front: InstanceType<typeof V>,
  radius = R,
) {
  const g = new T.Group();
  g.position.copy(p).multiplyScalar(radius);
  g.quaternion.copy(orientation(p, front));
  return g;
}
/** Bend something flat onto the ground around `y`: the planet curves away under it. */
function drape(g: T.BufferGeometry, lift = 0) {
  const at = g.attributes.position,
    v = new V();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    const h = R + v.y + lift;
    v.setY(R).normalize().multiplyScalar(h);
    at.setXYZ(i, v.x, v.y - R, v.z);
  }
  g.computeVertexNormals();
  return g;
}
/** Stand an object upright on the ground at (x, z) metres from the origin of its parent. */
function settle(o: T.Object3D, x: number, z: number, lift = 0) {
  const up = new V(x, R, z).normalize();
  o.position.copy(up).multiplyScalar(R + lift);
  o.position.y -= R;
  o.quaternion.setFromUnitVectors(new V(0, 1, 0), up);
}
/** A strip of paving from rows of points, turned so that it faces away from the planet. */
class Slab {
  v: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  id: number[] = [];
  point(p: T.Vector3, u: number, v: number, tint: number) {
    this.v.push(p.x, p.y, p.z);
    this.uv.push(u, v);
    this.col.push(tint, tint, tint);
    return this.v.length / 3 - 1;
  }
  /** Connect the last two rows of `n` points. */
  join(n: number) {
    const b = this.v.length / 3 - n;
    for (let k = 1; k < n; k++) this.id.push(b - n + k - 1, b - n + k, b + k);
    for (let k = 1; k < n; k++) this.id.push(b - n + k - 1, b + k, b + k - 1);
  }
  /** `out` tells for vertex `k` which way is outside. */
  build(k: number, out: T.Vector3) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.v, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.id);
    g.computeVertexNormals();
    if (new V().fromBufferAttribute(g.attributes.normal, k).dot(out) < 0) {
      for (let i = 0; i < this.id.length; i += 3)
        [this.id[i], this.id[i + 1]] = [this.id[i + 1], this.id[i]];
      g.setIndex(this.id);
      g.computeVertexNormals();
    }
    return g;
  }
}
/** The paving texture has fourteen courses of brick in five metres. */
const COURSE = 1 / 14;
/** A point inside one pale brick, for stones that are cut from a single piece. */
const PLAIN = [0.542, 0.893];
/** Round plaza: a centre stone, bricks laid in circles and a pale border that crosses the roads. */
function plaza(f: T.Group) {
  const slab = new Slab(),
    N = 72,
    p = new V();
  // Inner and outer radius, courses from..to, repeats around, tint, height inside and outside.
  const bands: [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ][] = [
    [0.001, 0.66, 0, 0, 0, 1.06, 0.094, 0.09],
    [0.66, 0.7, 0, 0, 0, 0.42, 0.09, 0.085],
    [0.7, 2.13, 0, 4, 2, 1, 0.085, 0.085],
    [2.13, 3.2, 4, 7, 3, 1, 0.085, 0.085],
    [3.2, 3.24, 0, 0, 0, 0.42, 0.085, 0.09],
    [3.24, 3.59, 7, 8, 4, 1.22, 0.09, 0.09],
    [3.59, PLAZA, 0, 0, 0, 0.8, 0.09, 0.04],
    [PLAZA, PLAZA + 0.01, 0, 0, 0, 0.45, 0.04, -0.35],
  ];
  for (const [r0, r1, c0, c1, turns, tint, h0, h1] of bands) {
    const rows = r1 - r0 > 1 ? 3 : 1;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows,
        r = r0 + (r1 - r0) * t;
      for (let k = 0; k <= N; k++) {
        const a = (k / N) * PI * 2;
        p.set(Math.cos(a) * r, R, Math.sin(a) * r)
          .normalize()
          .multiplyScalar(R + h0 + (h1 - h0) * t)
          .applyQuaternion(f.quaternion);
        slab.point(
          p,
          turns ? (k / N) * turns : PLAIN[0],
          turns ? (c0 + (c1 - c0) * t) * COURSE : PLAIN[1],
          tint,
        );
      }
      if (j) slab.join(N + 1);
    }
  }
  return slab.build(N + 1, f.position);
}
/** Paved yard that follows the ground, from below the plaza to behind the building. */
function yardFloor(y: Yard) {
  const slab = new Slab(),
    p = new V(),
    front = y.reach - 2.6,
    xs = [-y.half, -y.half, -y.half / 2, 0, y.half / 2, y.half, y.half],
    rows = Math.ceil((front - y.back) / 0.9);
  for (let j = -1; j <= rows; j++) {
    const z = y.back + ((front - y.back) * Math.max(0, j)) / rows;
    xs.forEach((x, k) => {
      const skirt = j < 0 || k === 0 || k === xs.length - 1;
      p.set(x, R, z)
        .normalize()
        .multiplyScalar(R + (skirt ? -0.35 : 0.055))
        .applyQuaternion(y.q);
      slab.point(p, x / 5 + 0.5, z / 5, skirt ? 0.45 : 1);
    });
    if (j >= 0) slab.join(xs.length);
  }
  return slab.build(xs.length * 3 + 3, y.p);
}
/** Level stone base. Its top is flat for the building, its foot reaches into the ground all round. */
function plinth(y: Yard, round: boolean) {
  const { half, back, front, top } = y.base,
    p = new V(),
    rim: [number, number][] = [];
  if (round)
    for (let k = 0; k <= 48; k++) {
      const a = (k / 48) * PI * 2;
      rim.push([Math.cos(a) * half, Math.sin(a) * half]);
    }
  else {
    const c = 0.22;
    for (const [i, x, z] of [
      [0, half - c, front - c],
      [1, c - half, front - c],
      [2, c - half, back + c],
      [3, half - c, back + c],
    ])
      for (let k = 0; k <= 4; k++) {
        const a = ((i + k / 4) * PI) / 2;
        rim.push([x + Math.cos(a) * c, z + Math.sin(a) * c]);
      }
    rim.push(rim[0]);
  }
  const put = (
    slab: Slab,
    x: number,
    h: number,
    z: number,
    u: number,
    v: number,
    tint: number,
  ) => slab.point(p.set(x, R + h, z).applyQuaternion(y.q), u, v, tint);
  const mid = (back + front) / 2,
    lid = new Slab();
  for (const s of [0.001, 0.985]) {
    for (const [x, z] of rim) {
      const px = x * s,
        pz = mid + (z - mid) * s;
      put(lid, px, top, pz, px / 5 + 0.5, pz / 5, 1.08);
    }
  }
  lid.join(rim.length);
  const wall = new Slab();
  for (const [s, h, v, tint] of [
    [0.985, top, 0, 1.15],
    [1, top - 0.03, 0.006, 1.1],
    [1, -0.6, 0.006 + (top + 0.57) / 5, 0.62],
  ]) {
    let run = 0;
    rim.forEach(([x, z], k) => {
      if (k) run += Math.hypot(x - rim[k - 1][0], z - rim[k - 1][1]);
      put(wall, x * s, h, mid + (z - mid) * s, run / 5, 1 - v, tint);
    });
    if (h !== top) wall.join(rim.length);
  }
  const side = new V(rim[1][0], 0, rim[1][1] - mid).applyQuaternion(y.q);
  return [lid.build(1, y.p), wall.build(rim.length * 2 + 1, side)];
}
/** Vertex tints travel divided by this, because glTF clamps them at one. See art/sculpt.py. */
export const BOOST = 1.6;
const SHELLS = 9;
/** Stack thin copies of the coat. The shader pushes each one out and keeps only the strands. */
function groom(skin: T.Mesh, density: number, length: number) {
  const coat = new T.InstancedMesh(
    skin.geometry,
    furMaterial(density, length, SHELLS),
    SHELLS,
  );
  const still = new T.Matrix4();
  for (let i = 0; i < SHELLS; i++) coat.setMatrixAt(i, still);
  coat.name = "Coat";
  coat.receiveShadow = true;
  coat.frustumCulled = false;
  skin.add(coat);
}
export async function assets(loading: Promise<Maps>, carColor: string) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const names = [
    "car",
    "garage",
    "market",
    "arcade",
    "carousel",
    "tower",
    "duck",
    "tips",
    "bear",
    "balloon",
  ] as const;
  // Models and textures download side by side.
  const scenes = await Promise.all(
    names.map(
      async (name) =>
        (await loader.loadAsync("/models/" + name + ".glb")).scene,
    ),
  );
  const maps = await loading;
  const kit = Object.fromEntries(
    names.map((name, i) => [name, scenes[i]]),
  ) as Record<(typeof names)[number], T.Group>;
  for (const name of names) {
    const seen = new Set<T.Material>(),
      skins: T.Mesh[] = [];
    kit[name].traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const m = o.material as T.MeshStandardMaterial,
        glass = m.name === "Glass";
      // Trim, bulbs and lettering are too thin to matter in the shadow map.
      o.castShadow =
        !glass &&
        (name === "car" || !/D7E0E2|E9B949|FFF1A2|Glint/.test(m.name));
      o.receiveShadow = !glass;
      if (o.name.startsWith("Fur")) skins.push(o);
      if (seen.has(m)) return;
      seen.add(m);
      if (glass) {
        m.depthWrite = false;
        return;
      }
      if (name === "car" && m.name === "FFBC22") m.color.set(carColor);
      m.color.multiplyScalar(BOOST);
      if (name === "car" || name === "bear" || name === "tips") return;
      const wood = (scale: number, amount: number) =>
        (m.userData.grain = { map: maps.wood, scale, amount } satisfies Grain);
      if (/BD7142|C99A6B/.test(m.name)) wood(0.55, 0.8);
      else if (/43BDAD|F48785|FFF0CC|FFF2CF|D94933/.test(m.name))
        wood(0.7, 0.3);
    });
    skins.forEach((o) =>
      name === "bear" ? groom(o, 62, 0.03) : groom(o, 78, 0.034),
    );
    // Wheels, head and the three antenna tips are taken out or moved on their own later.
    fuse(
      kit[name],
      /^(Rolling.*|Piko|Eye-?1|Spoon|Lever|Feather)$/,
      /^(Fur.*|Coat|Eye-?1|Tail.*)$/,
    );
  }
  return kit;
}
/** A dyed copy that keeps the patched shaders, which Material.clone drops. */
function tinted(source: T.Object3D, color: string) {
  const copy = source.clone(),
    dye = new T.Color(color);
  copy.traverse((o) => {
    if (!(o instanceof T.Mesh) || !/^(Fur|Coat)/.test(o.name)) return;
    const old = o.material as T.MeshStandardMaterial,
      m = old.clone();
    m.onBeforeCompile = old.onBeforeCompile;
    m.customProgramCacheKey = old.customProgramCacheKey;
    m.color.multiply(dye);
    o.material = m;
  });
  return copy;
}
export type Kit = Awaited<ReturnType<typeof assets>>;
type Item = { matrix: T.Matrix4; color: T.Color };
/** What the camera can see. Margins in world units hide the wait until the next refresh. */
type View = {
  car: T.Vector3;
  eye: T.Vector3;
  out: T.Vector3;
  forward: T.Vector3;
  right: T.Vector3;
  up: T.Vector3;
  tanX: number;
  tanY: number;
  /** Cosine and sine of the angle from the eye to the horizon. */
  cos: number;
  sin: number;
  sunX: T.Vector3;
  sunY: T.Vector3;
  /** From orbit only the horizon counts. */
  orbit: boolean;
};
type Refresh = (view: View) => void;
/** The solid part of the planet that hides things behind the horizon. */
const CORE = R - 0.7,
  MARGIN = 2.2;
/** Bounding spheres on the globe, prepared for the horizon test. */
class Spots {
  data: Float32Array;
  constructor(public count: number) {
    this.data = new Float32Array(count * 7);
  }
  set(i: number, p: T.Vector3, size: number) {
    const far = p.length(),
      top = far + size,
      rim = Math.acos(CORE / Math.max(CORE + 0.01, top)) + MARGIN / R;
    this.data.set(
      [p.x, p.y, p.z, size, far * Math.cos(rim), far * Math.sin(rim), 0],
      i * 7,
    );
  }
  /** Behind the horizon or outside the frame. `slack` keeps casters whose shadow reaches in. */
  hidden(i: number, v: View, slack: number) {
    const d = this.data,
      k = i * 7,
      x = d[k],
      y = d[k + 1],
      z = d[k + 2];
    if (
      x * v.out.x + y * v.out.y + z * v.out.z <
      d[k + 4] * v.cos - d[k + 5] * v.sin
    )
      return true;
    if (v.orbit) return false;
    const dx = x - v.eye.x,
      dy = y - v.eye.y,
      dz = z - v.eye.z,
      room = d[k + 3] * slack + MARGIN;
    const deep = dx * v.forward.x + dy * v.forward.y + dz * v.forward.z;
    if (deep < -room) return true;
    const reach = Math.max(0, deep);
    return (
      Math.abs(dx * v.right.x + dy * v.right.y + dz * v.right.z) >
        reach * v.tanX + room ||
      Math.abs(dx * v.up.x + dy * v.up.y + dz * v.up.z) > reach * v.tanY + room
    );
  }
  /** Inside the square that the sun's shadow map covers. */
  shaded(i: number, v: View) {
    const d = this.data,
      k = i * 7,
      dx = d[k] - v.car.x,
      dy = d[k + 1] - v.car.y,
      dz = d[k + 2] - v.car.z,
      room = 15 + d[k + 3] + MARGIN;
    return (
      Math.abs(dx * v.sunX.x + dy * v.sunX.y + dz * v.sunX.z) < room &&
      Math.abs(dx * v.sunY.x + dy * v.sunY.y + dz * v.sunY.z) < room
    );
  }
}
/** Instances that can throw a visible shadow come first; the shadow pass stops after them. */
class Field extends T.InstancedMesh {
  casts = 0;
  shown = 0;
  onBeforeShadow() {
    this.count = this.casts;
  }
  onAfterShadow() {
    this.count = this.shown;
  }
}
export function landscape(scene: T.Scene, maps: Maps, kit: Kit) {
  const random = randomizer(1);
  const choice = <K>(values: K[]) =>
    values[Math.floor(random() * values.length)];
  const between = (a: number, b: number) => a + (b - a) * random();
  const updates: Refresh[] = [];
  const colliders: { p: T.Vector3; r: number }[] = [];

  // Planet body, with a finer patch where the shore needs smooth curves.
  const earth = groundMaterial(maps);
  const globe = new T.SphereGeometry(R, 220, 140),
    pos = globe.attributes.position,
    p = new V();
  const inPatch = (p: T.Vector3, edge: number) =>
    p.dot(coast) > 0.8 &&
    Math.abs(p.dot(side) * R) < 14.4 - edge &&
    Math.abs(p.dot(axis) * R) < 6.3 - edge;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).normalize();
    p.multiplyScalar(R - (inPatch(p, 1.15) ? 2.6 : 0.05));
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  const lowland = new T.PlaneGeometry(28.8, 12.6, 150, 84),
    low = lowland.attributes.position;
  for (let i = 0; i < low.count; i++) {
    p.copy(bayPoint(low.getX(i), low.getY(i)));
    p.multiplyScalar(R + floor(bay(p)));
    low.setXYZ(i, p.x, p.y, p.z);
  }
  // PlaneGeometry winds towards +z, which is up only when side x axis points outwards.
  if (side.clone().cross(axis).dot(coast) < 0) {
    const id = lowland.index!;
    for (let i = 0; i < id.count; i += 3) {
      const k = id.getX(i);
      id.setX(i, id.getX(i + 1));
      id.setX(i + 1, k);
    }
  }
  for (const g of [globe, lowland]) {
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, earth);
    mesh.receiveShadow = true;
    mesh.renderOrder = 10;
    scene.add(mesh);
  }
  const seaGeo = new T.PlaneGeometry(26, 10.4, 130, 52),
    sea = seaGeo.attributes.position;
  for (let i = 0; i < sea.count; i++) {
    p.copy(bayPoint(sea.getX(i), sea.getY(i))).multiplyScalar(R + SEA);
    sea.setXYZ(i, p.x, p.y, p.z);
  }
  const wet = waterMaterial(maps);
  wet.side = T.DoubleSide;
  const water = new T.Mesh(seaGeo, wet);
  water.renderOrder = 5;
  scene.add(water);

  // Instanced building blocks.
  const paint = new T.MeshStandardMaterial({ roughness: 0.72 }),
    timber = woodMaterial(maps),
    glowing = new T.MeshStandardMaterial({
      roughness: 0.4,
      emissive: "#ffcf7a",
      emissiveIntensity: 0.55,
    });
  const kinds = {
    cube: [new T.BoxGeometry(), paint, true],
    orb: [new T.SphereGeometry(0.5, 16, 11), paint, true],
    lamp: [new T.SphereGeometry(0.5, 14, 10), glowing, false],
    cone: [new T.ConeGeometry(0.5, 1, 28), paint, true],
    rod: [new T.CylinderGeometry(0.4, 0.5, 1, 28), paint, true],
    board: [chamfered(), timber, true],
    stake: [new T.CylinderGeometry(0.46, 0.5, 1, 9), timber, true],
  } as const;
  const collections = new Map<keyof typeof kinds, Item[]>();
  const dummy = new T.Object3D();
  function add(
    kind: keyof typeof kinds,
    at: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    rz = 0,
    ry = 0,
    rx = 0,
    upright = false,
  ) {
    at.updateMatrix();
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(rx, ry, rz, "YXZ");
    if (upright) {
      const lean = dummy.quaternion.clone();
      settle(dummy, x, z, y);
      dummy.quaternion.multiply(lean);
    }
    dummy.updateMatrix();
    if (!collections.has(kind)) collections.set(kind, []);
    collections.get(kind)!.push({
      matrix: at.matrix.clone().multiply(dummy.matrix),
      color: new T.Color(c),
    });
  }

  /** Like `add`, but on the ground at (x, z) and at right angles to it there. */
  const stand = (
    kind: keyof typeof kinds,
    at: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    rz = 0,
    ry = 0,
  ) => add(kind, at, x, y, z, w, h, d, c, rz, ry, 0, true);
  const around = (at: T.Group, x: number, z: number) =>
    new V(x, R, z).normalize().applyQuaternion(at.quaternion);
  // Paved road: continuous ribbons between plazas, open at the bridge.
  const stone = new T.MeshStandardMaterial({
    map: maps.pavers,
    normalMap: maps["pavers-normal"],
    normalScale: new T.Vector2(1.15, 1.15),
    roughness: 0.86,
    vertexColors: true,
  });
  const paving: T.BufferGeometry[] = [];
  const KERBS = 48;
  const kerb = (at: T.Group, x: number, z: number, turn: number) =>
    stand(
      "cube",
      at,
      x,
      -0.03,
      z,
      0.475,
      0.5,
      0.22,
      choice(["#c49a78", "#cda383", "#bd9271", "#d2ab8a"]),
      0,
      turn,
    );
  const BRIDGE = 4.15,
    // Roads run far enough under a plaza for their corners to disappear as well.
    MOUTH = 2.45;
  roads.forEach((s, i) => {
    const turn = s.a.angleTo(s.b),
      from = (i === 1 ? BRIDGE : MOUTH) / R,
      to = turn - (i === 0 ? BRIDGE : MOUTH) / R,
      rows = Math.ceil(((to - from) * R) / 0.6);
    const across = [-2.56, -2.5, -1.25, 0, 1.25, 2.5, 2.56];
    const v: number[] = [],
      uv: number[] = [],
      col: number[] = [],
      id: number[] = [];
    for (let j = 0; j <= rows; j++) {
      const a = from + ((to - from) * j) / rows,
        mid = s.a.clone().applyAxisAngle(s.n, a);
      across.forEach((x, k) => {
        const skirt = k === 0 || k === across.length - 1;
        const q = mid
          .clone()
          .multiplyScalar(R)
          .addScaledVector(s.n, x)
          .normalize()
          .multiplyScalar(R + (skirt ? -0.42 : 0.06 - 0.012 * Math.abs(x)));
        v.push(q.x, q.y, q.z);
        uv.push(x / 5 + 0.5, (a * R) / 5);
        const t = skirt ? 0.4 : Math.abs(x) > 2 ? 0.8 : 1;
        col.push(t, t, t);
        if (j && k) {
          const n = across.length,
            b = j * n + k;
          id.push(b - n - 1, b - n, b, b - n - 1, b, b - 1);
        }
      });
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(id);
    g.computeVertexNormals();
    if (
      new V()
        .fromBufferAttribute(g.attributes.normal, 3)
        .dot(new V(v[9], v[10], v[11])) < 0
    ) {
      for (let k = 0; k < id.length; k += 3)
        [id[k], id[k + 1]] = [id[k + 1], id[k]];
      g.setIndex(id);
      g.computeVertexNormals();
    }
    paving.push(g);
  });
  const bridgeAt = markers[1];
  for (const m of markers) {
    if (m === bridgeAt) continue;
    const f = frame(route[m], tangent(route[m], route[index(m + 1)]));
    paving.push(plaza(f));
    // Low kerb stones close the circle, open where a road, a path or a yard joins.
    for (let k = 0; k < KERBS; k++) {
      const a = (k * PI * 2) / KERBS,
        x = Math.cos(a) * KERB,
        z = Math.sin(a) * KERB,
        q = around(f, x, z);
      if (roadDistance(q) < 2.68 || trailDistance(q) < 1.05) continue;
      if (yardDistance(q) < 0.1) continue;
      kerb(f, x, z, -a + PI / 2);
    }
  }
  yards.forEach((y, i) => {
    paving.push(yardFloor(y), ...plinth(y, i === 2));
    const f = frame(y.p, tangent(y.p, targets[i]).negate()),
      w = y.half + 0.12,
      deep = y.reach - y.back,
      wide = Math.round((w * 2) / 0.49),
      long = Math.ceil(deep / 0.49);
    for (let k = 0; k <= wide; k++)
      kerb(f, -w + (2 * w * k) / wide, y.back - 0.12, 0);
    for (const s of [-1, 1])
      for (let k = 1; k < long; k++) {
        const z = y.back - 0.12 + k * 0.49;
        if (arc(around(f, w * s, z), targets[i]) > KERB + 0.06)
          kerb(f, w * s, z, PI / 2);
      }
  });
  const pavement = new T.Mesh(mergeGeometries(paving), stone);
  paving.forEach((g) => g.dispose());
  pavement.receiveShadow = true;
  // Ground goes last among the solids, so nothing is shaded under grass, trees or the car.
  pavement.renderOrder = 9;
  scene.add(pavement);
  const start = frame(stops[0], tangent(stops[0], route[1]));
  scene.add(start);
  for (const s of [-1, 1]) {
    solid(
      start,
      new T.CylinderGeometry(0.088, 0.13, 3.5, 16),
      "#98603d",
      s * 3.1,
      1.2,
      -3,
    );
    solid(
      start,
      new T.SphereGeometry(0.205, 24, 16),
      "#ffba45",
      s * 3.1,
      2.98,
      -3,
    );
    for (let i = 0; i < 6; i++)
      solid(
        start,
        new T.CylinderGeometry(0.165, 0.165, 0.238, 20),
        i % 2 === 0 ? "#ef4c30" : "#fff1dc",
        s * 3.1,
        0.42 + i * 0.238,
        -3,
      );
  }
  fuse(start);
  label(start, "Bengkel Bebek  ↑", 2.16, 0.562, -3.05, 2.55, -2.8);
  label(start, "Pasar Kaset  ↑", 1.86, 0.49, -2.99, 1.98, -2.8, "#b74332");
  label(start, "PIKO", 1.56, 0.63, 3.02, 2.45, -2.8, "#f6bc24", "#27374a");

  /** Room beside the road, clear of plazas, yards, the footpath and the next road. */
  const verge = (q: T.Vector3, gap: number) =>
    roadDistance(q) > 2.6 &&
    trailDistance(q) > 0.95 + gap &&
    yardDistance(q) > gap + 0.12 &&
    !stops.some((t, i) => i !== 1 && arc(q, t) < KERB + gap);
  const planks = ["#f4e2cc", "#dcc5ab", "#ead4ba", "#cfb596", "#fbeedd"];
  route.forEach((q, i) => {
    const f = frame(q, tangent(q, route[index(i + 1)])),
      bridge = Math.abs(i - bridgeAt) <= 7;
    if (bridge) {
      add(
        "board",
        f,
        0,
        0.012 + random() * 0.014,
        0,
        5.1 + random() * 0.12,
        0.11,
        0.56,
        choice(planks),
        (random() - 0.5) * 0.006,
        (random() - 0.5) * 0.012,
      );
      for (const s of [-1, 1]) {
        add("board", f, 1.9 * s, -0.17, 0, 0.24, 0.24, 0.66, "#a58a70");
        if ((i - bridgeAt) % 3 === 1 || (i - bridgeAt) % 3 === -2) {
          add("board", f, 2.42 * s, 0.32, 0, 0.3, 1.32, 0.3, "#e0c3a4");
          add("board", f, 2.42 * s, 1.0, 0, 0.36, 0.07, 0.36, "#f1d8bc");
          add("orb", f, 2.255 * s, 0.68, 0, 0.09, 0.09, 0.09, "#9aa3a5");
          add("stake", f, 2.2 * s, -1.0, 0, 0.3, 1.9, 0.3, "#a88a6c");
        }
        if (Math.abs(i - bridgeAt) < 7) {
          add("board", f, 2.4 * s, 0.7, 0, 0.13, 0.2, 0.63, "#ecd0b0");
          add("board", f, 2.4 * s, 0.33, 0, 0.12, 0.16, 0.63, "#d9bc9c");
        }
      }
    } else {
      for (const s of [-1, 1]) {
        for (let k = 0; k < 2; k++) {
          const z = (k - 0.5) * 0.293;
          if (!verge(around(f, 2.66 * s, z), 0.13)) continue;
          stand(
            "stake",
            f,
            2.66 * s,
            0.0,
            z,
            0.27,
            0.48 + random() * 0.06,
            0.27,
            choice(["#f2dcc0", "#dcc09f", "#fff0da", "#c9aa88"]),
            (random() - 0.5) * 0.03,
            random() * 3,
          );
        }
        if (i % 9 === 0 && verge(around(f, 3.1 * s, 0), 0.5)) {
          stand("stake", f, 3.1 * s, 0.36, 0, 0.13, 1.24, 0.13, "#c9a988");
          stand("lamp", f, 3.1 * s, 1.06, 0, 0.32, 0.32, 0.32, "#fff0c4");
          stand("cone", f, 3.1 * s, 1.26, 0, 0.4, 0.16, 0.4, "#3a7f78");
        }
      }
    }
  });
  for (let j = 0; j < trail.length - 1; j++) {
    const a = trail[j],
      b = trail[j + 1],
      turn = a.clone().cross(b).normalize(),
      count = Math.ceil(arc(a, b) / 1.5);
    for (let k = 0; k < count; k++) {
      const spot = a.clone().applyAxisAngle(turn, (k * a.angleTo(b)) / count);
      const f = frame(spot, tangent(spot, b)),
        s = k % 2 ? 1 : -1,
        q = around(f, 1.0 * s, 0);
      if (roadDistance(q) < 3 || yardDistance(q) < 0.4) continue;
      if (stops.some((t, i) => i !== 1 && arc(q, t) < KERB + 0.5)) continue;
      stand("stake", f, 1.0 * s, 0.05, 0, 0.17, 0.56, 0.17, "#e2c8a8");
      if (k % 4 === 0)
        stand("lamp", f, 1.0 * s, 0.38, 0, 0.2, 0.2, 0.2, "#fff0c4");
    }
  }
  const tower = frame(trail[1], tangent(trail[1], stops[0]));
  colliders.push({ p: trail[1], r: 2.35 });
  tower.add(kit.tower);
  scene.add(tower);
  updates.push((v) => {
    tower.visible = v.orbit || tower.position.distanceTo(v.car) < 46;
  });

  // Plants.
  const foliage = foliageMaterial(maps),
    barky = new T.MeshStandardMaterial({
      map: maps.bark,
      normalMap: maps["bark-normal"],
      normalScale: new T.Vector2(1.2, 1.2),
      vertexColors: true,
      roughness: 0.92,
    });
  const r = randomizer(77);
  const species = {
    palmA: [palm(r, 4.3, 0.55), true],
    palmB: [palm(r, 3.5, -0.8, 15), true],
    palmC: [palm(r, 5.1, 0.25, 18), true],
    mango: [shadeTree(r, 3.1, 1.75, "leafA"), true],
    fig: [shadeTree(r, 2.6, 1.95, "leafB"), true],
    frangipani: [frangipani(r, 2.7), true],
    bush: [shrub(r, ["leafB", "leafA"], 30), true],
    hibiscus: [shrub(r, ["hibiscus", "leafB", "hibiscus"], 26, 0.8), true],
    taro: [tuft(r, "taro", 3), true],
    pampas: [tuft(r, "pampas", 4), true],
    cordyline: [tuft(r, "cordyline", 4), true],
    fern: [tuft(r, "fern", 3), false],
    daisies: [tuft(r, "daisies", 3), false],
    wildflowers: [tuft(r, "wildflowers", 3), false],
    grassA: [tuft(r, "grassA", 3), false],
    grassB: [tuft(r, "grassB", 3), false],
  } as const;
  type Name = keyof typeof species;
  const garden = new Map<Name, Item[]>();
  const greens = ["#ffffff", "#f3ffe0", "#fff6cf", "#e6f5d2", "#fffbe6"],
    warm = ["#ffe39a", "#ffd9a0", "#fff0b0"];
  function plant(
    name: Name,
    at: T.Vector3,
    scale: number,
    tint?: string,
    sink = 0.05,
    tilt = 0.07,
  ) {
    const f = frame(
      at,
      tangent(at, new V(0.3, 1, 0.02)),
      R + (bay(at) < 1.4 ? floor(bay(at)) : -0.05) - sink * scale,
    );
    dummy.position.set(0, 0, 0);
    dummy.scale.set(
      scale * between(0.92, 1.08),
      scale * between(0.9, 1.12),
      scale * between(0.92, 1.08),
    );
    dummy.rotation.set(
      (random() - 0.5) * tilt * 2,
      random() * PI * 2,
      (random() - 0.5) * tilt * 2,
    );
    dummy.updateMatrix();
    f.updateMatrix();
    if (!garden.has(name)) garden.set(name, []);
    const c = new T.Color(tint ?? choice(greens));
    garden
      .get(name)!
      .push({ matrix: f.matrix.multiply(dummy.matrix), color: c });
  }
  const rocks: Item[][] = [[], [], []];
  function rock(
    at: T.Vector3,
    size: number,
    sink = 0.28,
    solidRock = size > 0.62,
  ) {
    const base = bay(at) < 1.4 ? floor(bay(at)) : -0.05;
    const f = frame(
      at,
      tangent(at, new V(0.3, 1, 0.02)),
      R + base + size * (0.74 - sink * 2) * 0.6,
    );
    dummy.position.set(0, 0, 0);
    dummy.scale.set(
      size * between(0.9, 1.3),
      size * between(0.8, 1.1),
      size * between(0.85, 1.1),
    );
    dummy.rotation.set(
      (random() - 0.5) * 0.4,
      random() * PI * 2,
      (random() - 0.5) * 0.4,
    );
    dummy.updateMatrix();
    f.updateMatrix();
    rocks[Math.floor(random() * 3)].push({
      matrix: f.matrix.multiply(dummy.matrix),
      color: new T.Color(choice(["#ffffff", "#f3ece4", "#e4dcd3", "#fff2e2"])),
    });
    // Never let a boulder reach over the kerb and stop the car on the road.
    if (solidRock && roadDistance(at) > size * 0.95 + 3.1)
      colliders.push({ p: at.clone(), r: size * 0.95 + 0.35 });
  }
  const spot = (i: number, x: number, z = 0) => {
    const q = route[index(i)];
    const f = frame(q, tangent(q, route[index(i + 1)]));
    f.updateMatrix();
    return new V(x, 0, z).applyMatrix4(f.matrix).normalize();
  };
  const near = (q: T.Vector3, d: number) => yardDistance(q) < d;
  const roomy = (q: T.Vector3) =>
    !near(q, 1.9) && !stops.some((t, i) => i !== 1 && arc(t, q) < 6);
  const taken: { p: T.Vector3; r: number }[] = [];
  const free = (q: T.Vector3, d: number) =>
    taken.every((t) => arc(t.p, q) > t.r + d);
  function tree(name: Name, at: T.Vector3, scale: number, tint?: string) {
    plant(name, at, scale, tint, 0.03, 0.05);
    taken.push({ p: at.clone(), r: 1.25 * scale });
    colliders.push({ p: at.clone(), r: 0.72 });
  }

  // The bay: palms, a frangipani and boulders frame the bridge as in the concept art.
  const shore: [Name, number, number, number, number][] = [
    ["palmC", 11, -5.4, 0, 1.0],
    ["palmA", 14, -6.8, 0.4, 0.92],
    ["palmB", 9, 7.6, 0, 0.8],
    ["frangipani", 18, -5.6, 0, 1.12],
    ["palmA", -10, -5.4, 0, 0.95],
    ["palmC", -12, -7.6, 0, 0.9],
    ["palmB", -9, 6.2, 0, 0.95],
    ["frangipani", -14, 5.0, 0, 0.95],
    ["palmB", 9, -8.4, 0, 0.9],
    ["palmA", -11, 9.2, 0, 1],
    ["palmC", 11, 10.4, 0, 0.9],
    ["palmA", 9, -11.6, 0, 0.95],
    ["palmB", -9, -11, 0, 1],
  ];
  for (const [name, i, x, z, s] of shore) {
    const q = spot(bridgeAt + i, x, z);
    if (bay(q) > 1.12 && !near(q, 0.7)) tree(name, q, s);
  }
  for (let i = 0; i < 900 && rocks.flat().length < 74; i++) {
    const q = bayPoint(between(-12.5, 12.5), between(-5.4, 5.4)),
      d = bay(q),
      off = roadDistance(q);
    if (off < 3.05 || d < 0.72 || d > 1.24 || near(q, 0.2)) continue;
    const big = random() < 0.3,
      size = big ? between(0.55, 1.02) : between(0.14, 0.42);
    if (!free(q, size * 0.9)) continue;
    rock(q, size, d < 1 ? 0.16 : 0.24);
    taken.push({ p: q, r: size });
  }

  // Groves with clearings between them. Low-frequency waves decide what grows where.
  const wave = (q: T.Vector3, k: number, o: number) =>
    Math.sin(q.x * k + o) * Math.cos(q.y * k * 1.13 - o * 2) +
    Math.sin(q.z * k * 0.91 + q.x * 2 + o * 3);
  for (let i = 0; i < 2600; i++) {
    const y = 1 - (2 * (i + 0.5)) / 2600,
      a = i * 2.39996323,
      k = Math.sqrt(1 - y * y);
    const q = new V(Math.cos(a) * k, y, Math.sin(a) * k)
      .add(
        new V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(
          0.05,
        ),
      )
      .normalize();
    const gap = roadDistance(q),
      d = bay(q),
      path = trailDistance(q);
    if (
      d < 1.32 ||
      path < 1.35 ||
      gap < 3.3 ||
      near(q, 0.4) ||
      arc(q, trail[1]) < 2.9
    )
      continue;
    if (stops.some((t, j) => j !== 1 && arc(t, q) < 4.3)) continue;
    const grove = wave(q, 5.5, 1.7),
      kind = wave(q, 3.1, 4.2),
      dice = random();
    if (grove > 0.12 && gap > 4.7 && dice < 0.42 && roomy(q) && free(q, 0.95)) {
      const s = between(0.82, 1.25);
      if (d < 4 || kind > 0.75)
        tree(choice<Name>(["palmA", "palmB", "palmC"]), q, s);
      else if (kind > 0.2) tree("frangipani", q, s);
      else
        tree(
          kind < -0.6 ? "mango" : "fig",
          q,
          s,
          random() < 0.14 ? choice(warm) : undefined,
        );
      // Undergrowth gathers in the shade.
      for (let j = 0; j < 3; j++) {
        const u = q
          .clone()
          .add(
            new V(
              random() - 0.5,
              random() - 0.5,
              random() - 0.5,
            ).multiplyScalar(0.085),
          )
          .normalize();
        if (meadow(u) > 0.6 && !near(u, 0.5))
          plant(
            choice<Name>(["fern", "taro", "bush", "cordyline", "fern"]),
            u,
            between(0.65, 1.15),
          );
      }
    } else if (dice < 0.52 && free(q, 0.35)) {
      if (dice < 0.1) rock(q, between(0.16, 0.95) ** 1.4);
      else if (dice < 0.24)
        plant(
          choice<Name>(["bush", "bush", "hibiscus"]),
          q,
          between(0.7, 1.25),
        );
      else if (dice < 0.3) plant("pampas", q, between(1, 1.45));
      else
        plant(
          choice<Name>(["daisies", "wildflowers", "grassB", "grassA"]),
          q,
          between(0.42, 0.72),
        );
    } else if (dice > 0.7)
      plant(
        choice<Name>(["grassA", "grassB", "grassA", "daisies"]),
        q,
        between(0.4, 0.75),
      );
  }
  // Verges beside the road carry most of the colour the player sees.
  for (let i = 0; i < route.length; i++)
    for (const s of [-1, 1]) {
      const bed = Math.sin(i * 0.21 + s) + Math.sin(i * 0.083 + 2 * s);
      for (let j = 0; j < 3; j++) {
        if (random() > 0.33 + bed * 0.2) continue;
        const q = spot(i, s * between(2.95, 4.9), between(-0.3, 0.3)),
          m = meadow(q);
        if (m < 0.25 || near(q, 0.25) || !free(q, 0.2)) continue;
        const wide = roadDistance(q);
        const name: Name =
          wide < 3.35
            ? choice<Name>([
                "daisies",
                "wildflowers",
                "grassA",
                "daisies",
                "grassB",
              ])
            : choice<Name>([
                "hibiscus",
                "pampas",
                "taro",
                "cordyline",
                "daisies",
                "wildflowers",
                "fern",
                "grassB",
                "bush",
              ]);
        const large = /hibiscus|bush/.test(name);
        if (large && (wide < 3.9 || near(q, 0.9))) continue;
        plant(
          name,
          q,
          wide < 3.35
            ? between(0.34, 0.55)
            : large
              ? between(0.7, 1.0)
              : name === "pampas"
                ? between(0.9, 1.25)
                : between(0.5, 0.85),
        );
        if (random() < 0.09) {
          const size = between(0.14, 0.4),
            at = spot(i, s * between(3.2, 4.4), 0.4);
          if (verge(at, size + 0.25) && free(at, size) && meadow(at) > 0.2)
            rock(at, size);
        }
      }
    }

  // GPU grass: blade clumps stored by cell. Only the visible cells are copied to the instance buffer.
  const seeds = 380,
    cells: { center: T.Vector3; list: number[] }[] = [];
  for (let i = 0; i < seeds; i++) {
    const y = 1 - (2 * (i + 0.5)) / seeds,
      a = i * 2.39996323,
      k = Math.sqrt(1 - y * y);
    cells.push({
      center: new V(Math.cos(a) * k, y, Math.sin(a) * k),
      list: [],
    });
  }
  const total = 118000;
  for (let i = 0; i < total; i++) {
    const y = 1 - (2 * (i + 0.5)) / total,
      a = i * 2.39996323 + random() * 0.02,
      k = Math.sqrt(1 - y * y);
    p.set(Math.cos(a) * k, y, Math.sin(a) * k);
    const m = meadow(p);
    if (m < 0.06 || random() > m * 1.6 + 0.25) continue;
    let best = -2,
      home = 0;
    // Fibonacci cells are sorted by height, so only a narrow band can be closest.
    const mid = Math.round(((1 - y) / 2) * seeds);
    for (let j = Math.max(0, mid - 26); j < Math.min(seeds, mid + 26); j++) {
      const dot = cells[j].center.dot(p);
      if (dot > best) {
        best = dot;
        home = j;
      }
    }
    const patch = 0.5 + 0.5 * wave(p, 9, 0.4) * 0.5;
    const h = (0.17 + 0.2 * patch + 0.1 * random()) * (0.42 + 0.58 * m);
    const lift = R + (bay(p) < 1.4 ? floor(bay(p)) : -0.05) - 0.01;
    cells[home].list.push(
      p.x * lift,
      p.y * lift,
      p.z * lift,
      h,
      random() * PI * 2,
      random(),
    );
  }
  const packed = cells
    .filter((c) => c.list.length)
    .map((c) => {
      const mixed = shuffle(c.list, random),
        n = mixed.length / 6,
        spots = new Float32Array(n * 4),
        looks = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        spots.set(mixed.subarray(i * 6, i * 6 + 4), i * 4);
        looks.set(mixed.subarray(i * 6 + 4, i * 6 + 6), i * 2);
      }
      return { center: c.center.multiplyScalar(R), spots, looks, n };
    });
  const beds = new Spots(packed.length);
  packed.forEach((c, i) => beds.set(i, c.center, 3.5));
  const blades = grassMaterial(maps);
  // The same blades twice: five triangles each near the camera, three where they are tiny.
  const lawns = [
    [2600, [0, 0.38, 0.74]],
    [5600, [0, 0.5]],
  ].map(([room, levels]) => {
    const geo = clump(11, randomizer(5), levels as number[]);
    const spots = new T.InstancedBufferAttribute(
        new Float32Array((room as number) * 4),
        4,
      ),
      looks = new T.InstancedBufferAttribute(
        new Float32Array((room as number) * 2),
        2,
      );
    spots.setUsage(T.DynamicDrawUsage);
    looks.setUsage(T.DynamicDrawUsage);
    geo.setAttribute("spot", spots);
    geo.setAttribute("look", looks);
    geo.instanceCount = 0;
    const mesh = new T.Mesh(geo, blades);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return { geo, mesh, spots, looks, room: room as number, n: 0 };
  });
  const detail = { grass: 1 };
  updates.push((v) => {
    for (const lawn of lawns) lawn.n = 0;
    // From space the turf texture is enough. Blades appear once the car lands.
    if (!v.orbit)
      packed.forEach((bed, i) => {
        const d = bed.center.distanceTo(v.car);
        if (d > 20 || beds.hidden(i, v, 1)) return;
        const dense = T.MathUtils.clamp(1.3 - d / 15, 0.16, 1) * detail.grass,
          lawn = lawns[bed.center.distanceTo(v.eye) < 13.5 ? 0 : 1],
          count = Math.min(Math.floor(bed.n * dense), lawn.room - lawn.n);
        lawn.spots.array.set(bed.spots.subarray(0, count * 4), lawn.n * 4);
        lawn.looks.array.set(bed.looks.subarray(0, count * 2), lawn.n * 2);
        lawn.n += count;
      });
    for (const { geo, mesh, spots, looks, n } of lawns) {
      geo.instanceCount = n;
      mesh.visible = n > 0;
      if (n) (upload(spots, n), upload(looks, n));
    }
  });

  const fields: Field[] = [];
  // Repack instance buffers after a change of viewpoint, never per prop per frame.
  function field(
    geo: T.BufferGeometry,
    mat: T.Material,
    all: Item[],
    casts: boolean,
    tinted = true,
  ) {
    const total = all.length,
      mesh = new Field(geo, mat, total),
      spots = new Spots(total),
      places = new Float32Array(total * 16),
      tints = new Float32Array(total * 3),
      later = new Uint32Array(total),
      middle = new V();
    geo.computeBoundingSphere();
    const ball = geo.boundingSphere!;
    all.forEach(({ matrix, color }, i) => {
      matrix.toArray(places, i * 16);
      color.toArray(tints, i * 3);
      spots.set(
        i,
        middle.copy(ball.center).applyMatrix4(matrix),
        ball.radius * matrix.getMaxScaleOnAxis(),
      );
    });
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (tinted) {
      mesh.instanceColor = new T.InstancedBufferAttribute(
        new Float32Array(total * 3),
        3,
      );
      mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    }
    const into = mesh.instanceMatrix.array,
      dye = mesh.instanceColor?.array;
    updates.push((v) => {
      let n = 0,
        rest = 0;
      const put = (i: number) => {
        for (let k = 0; k < 16; k++) into[n * 16 + k] = places[i * 16 + k];
        if (dye) for (let k = 0; k < 3; k++) dye[n * 3 + k] = tints[i * 3 + k];
        n++;
      };
      for (let i = 0; i < total; i++) {
        if (spots.hidden(i, v, casts ? 2.6 : 1)) continue;
        if (casts && !v.orbit && !spots.shaded(i, v)) later[rest++] = i;
        else put(i);
      }
      mesh.casts = n;
      for (let i = 0; i < rest; i++) put(later[i]);
      mesh.count = mesh.shown = n;
      mesh.visible = n > 0;
      if (!n) return;
      upload(mesh.instanceMatrix, n);
      if (mesh.instanceColor) upload(mesh.instanceColor, n);
    });
    fields.push(mesh);
    mesh.frustumCulled = false;
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  for (const [kind, all] of collections) {
    const [geo, mat, casts] = kinds[kind];
    field(geo, mat, all, casts);
  }
  for (const [name, all] of garden) {
    const [body, casts] = species[name];
    field(body.leaves, foliage, all, casts);
    if (body.trunk) field(body.trunk, barky, all, casts, false);
  }
  const stoneMat = rockMaterial(maps);
  rocks.forEach((all, i) => {
    if (all.length)
      field(mergeVertices(boulder(11 + i * 7, 4)), stoneMat, all, true);
  });
  const view: View = {
    car: new V(),
    eye: new V(),
    out: new V(),
    forward: new V(),
    right: new V(),
    up: new V(),
    tanX: 1,
    tanY: 1,
    cos: 1,
    sin: 0,
    sunX: new V(),
    sunY: new V(),
    orbit: true,
  };
  /** Put one of everything on stage, so that the shadow pass meets every material. */
  function prime() {
    for (const mesh of fields) {
      mesh.visible = true;
      mesh.count = mesh.shown = mesh.casts = Math.min(1, mesh.count || 1);
    }
    view.eye.setScalar(0);
  }
  const facing = new V();
  let lens = 0,
    grass = 0;
  /** Refresh what is drawn once the view has moved further than the margins allow. */
  function cull(
    car: T.Vector3,
    cam: T.PerspectiveCamera,
    sun: T.Vector3,
    orbit: boolean,
  ) {
    cam.getWorldDirection(facing);
    const far = cam.position.length();
    const still = orbit
      ? view.out.dot(cam.position) > 0.9998 * far &&
        Math.abs(view.eye.length() - far) < 0.6
      : view.car.distanceToSquared(car) < 0.8 &&
        view.eye.distanceToSquared(cam.position) < 1 &&
        view.forward.dot(facing) > 0.9965 &&
        Math.abs(lens - cam.fov) < 2.5;
    if (still && orbit === view.orbit && grass === detail.grass) return;
    lens = cam.fov;
    grass = detail.grass;
    view.orbit = orbit;
    view.car.copy(car);
    view.eye.copy(cam.position);
    view.out.copy(cam.position).divideScalar(far);
    view.forward.copy(facing);
    view.right.crossVectors(facing, cam.up).normalize();
    view.up.crossVectors(view.right, facing);
    // Five degrees of turning fit between two refreshes.
    const half = Math.atan(Math.tan((cam.fov * PI) / 360) * cam.aspect);
    view.tanY = Math.tan((cam.fov * PI) / 360 + 0.13);
    view.tanX = Math.tan(Math.min(1.5, half + 0.13));
    view.cos = Math.min(1, CORE / far);
    view.sin = Math.sqrt(1 - view.cos ** 2);
    view.sunX.set(0, 1, 0).cross(sun).normalize();
    view.sunY.crossVectors(sun, view.sunX);
    for (const refresh of updates) refresh(view);
  }
  const balloon = kit.balloon;
  scene.add(balloon);
  return { colliders, bay, balloon, cull, prime, detail };
}
function bayPoint(x: number, z: number) {
  return coast
    .clone()
    .multiplyScalar(R)
    .addScaledVector(side, x)
    .addScaledVector(axis, z)
    .normalize();
}
function upload(a: T.InstancedBufferAttribute, n: number) {
  a.clearUpdateRanges();
  a.addUpdateRange(0, n * a.itemSize);
  a.needsUpdate = true;
}
/** Random order inside a cell lets distance thin the lawn evenly. */
function shuffle(list: number[], random: Random) {
  const n = list.length / 6;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    for (let k = 0; k < 6; k++) {
      const t = list[i * 6 + k];
      list[i * 6 + k] = list[j * 6 + k];
      list[j * 6 + k] = t;
    }
  }
  return new Float32Array(list);
}
function chamfered() {
  const g = new RoundedBoxGeometry(1, 1, 1, 1, 0.035);
  return g;
}
export function stations(scene: T.Scene, kit: Kit) {
  // Every group stands on its own ground, with +z towards the plaza.
  const sites = yards.map((y, i) => {
    const a = frame(y.p, tangent(y.p, targets[i]).negate());
    scene.add(a);
    if (i !== 2) {
      const model = [kit.garage, kit.market, kit.arcade][i === 3 ? 2 : i];
      a.add(model);
      model.position.y = y.base.top;
    }
    return a;
  });
  const markers3d = targets.map((p) => {
    const gate = frame(p, tangent(p, route[index(closest(p) + 1)]));
    scene.add(gate);
    const hoop = (tube: number, span: number) =>
      drape(new T.TorusGeometry(1.55, tube, 7, 72, span).rotateX(-PI / 2), 0.1);
    solid(gate, hoop(0.045, PI * 2), "#ffd33e").material.emissive.set(
      "#cc7a0a",
    );
    for (let k = 0; k < 4; k++)
      solid(gate, hoop(0.056, 0.42), "#fff9d4").rotation.y =
        (k * PI) / 2 - 0.21;
    fuse(gate);
    return gate;
  });
  // Two rows of small lights lead to the machine.
  const dots = new T.Group();
  sites[3].add(dots);
  for (let j = 0; j < 14; j++) {
    const dot = solid(dots, new T.SphereGeometry(0.085, 9, 7), "#ffbc30");
    settle(dot, ((j % 2) * 2 - 1) * 2.2, 2.2 - Math.floor(j / 2) * 0.6, 0.13);
  }
  fuse(dots);
  const expo = sites[2],
    spin = new T.Group();
  expo.add(spin);
  spin.position.y = yards[2].base.top;
  spin.add(kit.carousel);
  // The moon seat wears the clue the player looks for.
  const clue = (4 * PI) / 3;
  label(
    spin,
    "☾",
    0.42,
    0.42,
    1.98 * Math.sin(clue),
    0.76,
    1.98 * Math.cos(clue),
    "#173051",
  ).rotation.y = clue;
  const arcade = sites[3],
    rig = new T.Group();
  arcade.add(rig);
  rig.position.y = yards[3].base.top + 0.17;
  const metal = { metalness: 1, roughness: 0.2 };
  solid(
    rig,
    new T.CylinderGeometry(0.036, 0.042, 0.34, 14),
    "#d7e0e2",
    -0.65,
    0.69,
    1.42,
  ).material.setValues(metal);
  solid(
    rig,
    new T.SphereGeometry(0.125, 24, 18),
    "#dd2420",
    -0.65,
    0.92,
    1.42,
  ).material.roughness = 0.22;
  solid(
    rig,
    new T.CylinderGeometry(0.165, 0.175, 0.075, 28),
    "#ffc320",
    0.61,
    0.575,
    1.42,
  ).material.roughness = 0.3;
  const claw = new T.Group();
  rig.add(claw);
  const stem = solid(
    claw,
    new T.CylinderGeometry(0.02, 0.02, 1, 10),
    "#d7e0e2",
  );
  stem.material.setValues({ metalness: 0.6, roughness: 0.55 });
  const cup = solid(
    claw,
    new T.LatheGeometry(
      [
        [0, 0.17],
        [0.07, 0.165],
        [0.085, 0.12],
        [0.16, 0.09],
        [0.185, 0.02],
        [0.18, -0.06],
        [0.13, -0.1],
        [0, -0.11],
      ].map(([x, y]) => new T.Vector2(x, y)),
      28,
    ),
    "#ffb925",
  );
  cup.material.roughness = 0.5;
  cup.material.side = T.DoubleSide;
  const talon = new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new V(0.1, -0.06, 0),
      new V(0.24, -0.2, 0),
      new V(0.29, -0.38, 0),
      new V(0.2, -0.54, 0),
      new V(0.1, -0.6, 0),
    ]),
    18,
    0.026,
    9,
  );
  const fingers = [-1, 1].map((s) => {
    const f = new T.Group();
    claw.add(f);
    // Two talons per side keep the grip readable from every angle.
    for (const turn of [-0.5, 0.5]) {
      const o = solid(f, talon, "#dfe8ee");
      o.material.setValues(metal);
      o.rotation.y = (s > 0 ? 0 : PI) + turn;
    }
    return f;
  });
  const gifts = prizes.map(([x, z], i) => {
    const g = new T.Group();
    rig.add(g);
    g.position.set(x, 1.21, z);
    g.add(tinted(kit.bear, ["#ffc41f", "#35c4ba", "#fb7c86"][i]));
    return g;
  });
  const strings = [0, 1].map(() =>
    solid(rig, new T.CylinderGeometry(0.023, 0.023, 1, 6), "#ca1722"),
  );
  for (let i = 0; i < 3; i++) {
    const mascot = kit.duck.clone();
    sites[0].add(mascot);
    settle(mascot, (i - 1) * 1.05, 3.15, 0.045);
    mascot.scale.setScalar(0.86);
    const tip = kit.tips.getObjectByName(["Spoon", "Lever", "Feather"][i])!;
    tip.position.set(0, 1.72, 0.14);
    mascot.add(tip);
  }
  // Painted number boards for the three tapes.
  for (let i = 0; i < 3; i++) {
    const board = new T.Group();
    sites[1].add(board);
    settle(board, (i - 1) * 1.0, 3.15, 0.05);
    const wood = "#b06a3c";
    solid(
      board,
      new RoundedBoxGeometry(0.66, 0.6, 0.06, 2, 0.02),
      wood,
      0,
      1.27,
    );
    solid(
      board,
      new RoundedBoxGeometry(0.09, 1.1, 0.07, 2, 0.015),
      wood,
      0,
      0.52,
      -0.02,
    );
    solid(
      board,
      new RoundedBoxGeometry(0.44, 0.08, 0.3, 2, 0.02),
      wood,
      0,
      0.05,
    );
    fuse(board);
    label(
      board,
      ["A", "B", "C"][i],
      0.55,
      0.5,
      0,
      1.27,
      0.033,
      i === 2 ? "#ecaf23" : "#285678",
    );
  }
  const lamp = new T.PointLight(0xffe0bc, 0.8, 4, 1.6);
  lamp.position.set(0, 2.96, 1.23);
  rig.add(lamp);
  const ring = solid(rig, new T.TorusGeometry(0.336, 0.033, 8, 40), "#fffca3");
  ring.rotation.x = -Math.PI / 2;
  return {
    lamp,
    markers3d,
    sites,
    spin,
    claw,
    stem,
    fingers,
    gifts,
    strings,
    ring,
    rig,
  };
}
