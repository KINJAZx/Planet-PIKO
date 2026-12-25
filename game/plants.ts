import * as T from "three";
const V = T.Vector3,
  PI = Math.PI;
type Vec = T.Vector3;
export type Random = () => number;
export function randomizer(seed: number): Random {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
/** Atlas cells as [column, row, width], counted from the top left. */
const cells = {
  frond: [0, 0, 4],
  leafA: [0, 1, 1],
  leafB: [1, 1, 1],
  frangipani: [2, 1, 1],
  hibiscus: [3, 1, 1],
  taro: [0, 2, 1],
  pampas: [1, 2, 1],
  daisies: [2, 2, 1],
  cordyline: [3, 2, 1],
  grassA: [0, 3, 1],
  grassB: [1, 3, 1],
  fern: [2, 3, 1],
  wildflowers: [3, 3, 1],
} as const;
export type Cell = keyof typeof cells;
class Mesh {
  p: number[] = [];
  n: number[] = [];
  t: number[] = [];
  c: number[] = [];
  s: number[] = [];
  i: number[] = [];
  put(p: Vec, n: Vec, u: number, v: number, shade: number, sway: number) {
    this.p.push(p.x, p.y, p.z);
    this.n.push(n.x, n.y, n.z);
    this.t.push(u, v);
    this.c.push(shade, shade, shade);
    this.s.push(sway);
    return this.s.length - 1;
  }
  quad(a: number, b: number, c: number, d: number) {
    this.i.push(a, b, c, a, c, d);
  }
  done() {
    const g = new T.BufferGeometry();
    const set = (name: string, a: number[], k: number) =>
      g.setAttribute(name, new T.Float32BufferAttribute(a, k));
    set("position", this.p, 3);
    set("normal", this.n, 3);
    set("uv", this.t, 2);
    set("color", this.c, 3);
    set("sway", this.s, 1);
    g.setIndex(this.i);
    return g;
  }
}
/** A leaf card bent into a shallow bowl. up runs from the stem to the tip. */
function card(
  m: Mesh,
  cell: Cell,
  root: Vec,
  up: Vec,
  face: Vec,
  size: number,
  o: {
    bowl?: number;
    normal?: (p: Vec) => Vec;
    shade?: (p: Vec, v: number) => number;
    sway?: (p: Vec, v: number) => number;
    flip?: boolean;
  } = {},
) {
  const [cx, cy, cw] = cells[cell];
  up = up.clone().normalize();
  const right = up.clone().cross(face).normalize(),
    out = right.clone().cross(up);
  const ids: number[] = [];
  const pad = 0.004;
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const u = i / 2,
        v = j / 2,
        x = u - 0.5;
      const p = root
        .clone()
        .addScaledVector(right, x * size)
        .addScaledVector(up, v * size)
        .addScaledVector(
          out,
          -(o.bowl ?? 0) * size * (4 * x * x + (v - 0.5) ** 2 * 2),
        );
      const n = o.normal ? o.normal(p) : out;
      const tu = o.flip ? 1 - u : u;
      ids.push(
        m.put(
          p,
          n,
          (cx + pad + tu * (cw - pad * 2)) / 4,
          1 - (cy + 1 - pad - v * (1 - pad * 2)) / 4,
          o.shade ? o.shade(p, v) : 0.62 + 0.38 * v,
          o.sway ? o.sway(p, v) : v * v,
        ),
      );
    }
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const a = ids[j * 3 + i],
        b = ids[j * 3 + i + 1],
        c = ids[j * 3 + i + 4],
        d = ids[j * 3 + i + 3];
      m.quad(a, b, c, d);
    }
}
function limb(
  m: Mesh,
  path: Vec[],
  r0: number,
  r1: number,
  sides = 7,
  repeat = 1.2,
  swell = 0,
  sway = 0,
) {
  const rows: number[][] = [];
  let run = 0;
  path.forEach((p, i) => {
    const d = path[Math.min(i + 1, path.length - 1)]
      .clone()
      .sub(path[Math.max(0, i - 1)])
      .normalize();
    const u = d
        .clone()
        .cross(new V(0.13, 0.21, 1))
        .normalize(),
      w = d.clone().cross(u);
    if (i) run += p.distanceTo(path[i - 1]);
    const t = i / (path.length - 1),
      r = r0 + (r1 - r0) * t + swell * Math.exp(-t * 11);
    rows.push(
      Array.from({ length: sides + 1 }, (_, k) => {
        const a = (k * 2 * PI) / sides,
          n = u
            .clone()
            .multiplyScalar(Math.cos(a))
            .addScaledVector(w, Math.sin(a));
        return m.put(
          p.clone().addScaledVector(n, r),
          n,
          k / sides,
          run * repeat,
          0.55 + 0.45 * Math.min(1, t * 5 + 0.1),
          sway * t * t,
        );
      }),
    );
  });
  for (let i = 1; i < rows.length; i++)
    for (let k = 0; k < sides; k++)
      m.quad(rows[i - 1][k], rows[i][k], rows[i][k + 1], rows[i - 1][k + 1]);
}
export type Plant = { trunk?: T.BufferGeometry; leaves: T.BufferGeometry };
export function palm(
  r: Random,
  height: number,
  lean: number,
  fronds = 17,
): Plant {
  const trunk = new Mesh(),
    leaves = new Mesh();
  const path = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return new V(
      lean * t * t * height * 0.42,
      t * height - 0.12,
      Math.sin(t * 3) * 0.06 * height * lean,
    );
  });
  limb(trunk, path, 0.175, 0.1, 9, 0.75, 0.16);
  const top = path[8].clone().add(new V(0, 0.06, 0));
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05,
      c = new T.SphereGeometry(0.125, 8, 6),
      at = top
        .clone()
        .add(
          new V(Math.cos(a) * 0.17, -0.19 - 0.06 * (i % 2), Math.sin(a) * 0.17),
        );
    const base = trunk.s.length,
      q = c.attributes.position;
    for (let k = 0; k < q.count; k++) {
      const n = new V().fromBufferAttribute(q, k);
      trunk.put(
        n.clone().multiplyScalar(1.05).add(at),
        n.normalize(),
        0.3 + n.x * 0.1,
        n.y * 0.1,
        0.9,
        0,
      );
    }
    trunk.i.push(...Array.from(c.index!.array, (k) => k + base));
    c.dispose();
  }
  for (let i = 0; i < fronds; i++) {
    const layer = i / fronds,
      a = i * 2.39996 + r() * 0.3,
      rise = 1.12 - 1.35 * layer + r() * 0.12;
    const len = (1.0 - 0.12 * layer) * (2.15 + r() * 0.35),
      wide = 0.86 + r() * 0.12,
      flat = new V(Math.cos(a), 0, Math.sin(a)),
      across = new V(-flat.z, 0, flat.x);
    const rows: number[][] = [],
      seg = 7;
    let p = top.clone(),
      angle = rise;
    for (let j = 0; j <= seg; j++) {
      const t = j / seg,
        dir = flat
          .clone()
          .multiplyScalar(Math.cos(angle))
          .add(new V(0, Math.sin(angle), 0)),
        n = flat
          .clone()
          .multiplyScalar(-Math.sin(angle))
          .add(new V(0, Math.cos(angle), 0));
      const w = (wide / 2) * (0.35 + 0.65 * Math.min(1, t * 4));
      rows.push(
        [-1, 0, 1].map((s) => {
          const q = p
            .clone()
            .addScaledVector(across, s * w)
            .addScaledVector(n, -Math.abs(s) * w * 0.48);
          const m = n
            .clone()
            .addScaledVector(across, s * 0.45)
            .add(new V(0, 0.55, 0))
            .normalize();
          return leaves.put(
            q,
            m,
            0.004 + t * 0.992,
            0.875 + s * 0.121,
            (0.5 + 0.5 * Math.min(1, t * 2.2)) * (1 - 0.22 * layer),
            0.25 + t * t * 2.1,
          );
        }),
      );
      p = p.clone().addScaledVector(dir, len / seg);
      angle -= (0.17 + 0.16 * t) * (1 + 0.25 * r());
    }
    for (let j = 0; j < seg; j++)
      for (let k = 0; k < 2; k++)
        leaves.quad(
          rows[j][k],
          rows[j + 1][k],
          rows[j + 1][k + 1],
          rows[j][k + 1],
        );
  }
  return { trunk: trunk.done(), leaves: leaves.done() };
}
function crown(
  m: Mesh,
  r: Random,
  blobs: [Vec, number][],
  cell: Cell[],
  count: number,
  size: number,
  low: number,
) {
  const middle = blobs
    .reduce((a, [p]) => a.add(p), new V())
    .divideScalar(blobs.length);
  const total = blobs.reduce((a, [, k]) => a + k * k, 0);
  for (const [center, radius] of blobs) {
    const n = Math.round((count * radius * radius) / total);
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n,
        a = i * 2.39996 + r(),
        k = Math.sqrt(1 - y * y);
      const d = new V(Math.cos(a) * k, y, Math.sin(a) * k),
        depth = 0.62 + 0.42 * r();
      const at = center.clone().add(
        d
          .clone()
          .multiply(new V(1, 0.82, 1))
          .multiplyScalar(radius * depth),
      );
      const face = d
        .clone()
        .add(new V(r() - 0.5, r() * 0.7, r() - 0.5).multiplyScalar(1.1))
        .normalize();
      const up = new V(r() - 0.5, 0.35 + r() * 0.6, r() - 0.5)
        .projectOnPlane(face)
        .normalize();
      const s = size * (0.78 + 0.45 * r());
      card(
        m,
        cell[Math.floor(r() * cell.length)],
        at.clone().addScaledVector(up, -s * 0.5),
        up,
        face,
        s,
        {
          bowl: 0.16,
          flip: r() > 0.5,
          normal: (p) =>
            p
              .clone()
              .sub(center)
              .normalize()
              .multiplyScalar(0.8)
              .add(p.clone().sub(middle).normalize())
              .addScaledVector(face, 0.35)
              .normalize(),
          shade: (p) => {
            const out = Math.min(1, p.distanceTo(center) / radius);
            const high = T.MathUtils.clamp(
              (p.y - low) / (middle.y - low + radius),
              0,
              1,
            );
            return (0.36 + 0.64 * out * out) * (0.55 + 0.45 * high);
          },
          sway: (p) =>
            0.35 + 0.65 * Math.min(1, p.distanceTo(middle) / (radius * 2)),
        },
      );
    }
  }
}
export function shadeTree(
  r: Random,
  height: number,
  spread: number,
  cell: Cell,
): Plant {
  const trunk = new Mesh(),
    leaves = new Mesh(),
    fork = new V(0.08 * height * (r() - 0.5), height * 0.42, 0);
  limb(
    trunk,
    [new V(0, -0.12, 0), new V(0.03, height * 0.2, 0.02), fork],
    0.2,
    0.13,
    9,
    0.8,
    0.17,
  );
  const blobs: [Vec, number][] = [];
  const arms = 6;
  for (let i = 0; i < arms; i++) {
    const a = (i * 2 * PI) / arms + r() * 0.5,
      reach = spread * (0.48 + 0.2 * r()),
      y = height * (0.68 + 0.2 * r());
    const end = new V(Math.cos(a) * reach, y, Math.sin(a) * reach);
    const mid = fork
      .clone()
      .lerp(end, 0.5)
      .add(new V(0, 0.1 * height, 0));
    limb(trunk, [fork, mid, end], 0.095, 0.03, 6, 0.8);
    blobs.push([end, spread * (0.4 + 0.1 * r())]);
  }
  blobs.push([new V(fork.x, height * 1.02, 0), spread * 0.52]);
  crown(leaves, r, blobs, [cell], 150, spread * 0.66, height * 0.5);
  return { trunk: trunk.done(), leaves: leaves.done() };
}
/** Frangipani: thick forked limbs, each ending in a rosette with flowers. */
export function frangipani(r: Random, height: number): Plant {
  const trunk = new Mesh(),
    leaves = new Mesh(),
    tips: [Vec, Vec][] = [];
  const grow = (
    from: Vec,
    dir: Vec,
    len: number,
    radius: number,
    depth: number,
  ) => {
    const to = from.clone().addScaledVector(dir, len),
      mid = from
        .clone()
        .lerp(to, 0.5)
        .add(new V((r() - 0.5) * 0.12, 0.05, (r() - 0.5) * 0.12));
    limb(
      trunk,
      [from, mid, to],
      radius,
      radius * 0.7,
      depth > 1 ? 8 : 6,
      0.7,
      depth === 3 ? 0.1 : 0,
    );
    if (!depth) return void tips.push([to, dir]);
    const n = depth === 3 ? 4 : 2 + Number(r() > 0.45),
      turn = r() * 6;
    for (let i = 0; i < n; i++) {
      const a = turn + (i * 2 * PI) / n;
      grow(
        to,
        dir
          .clone()
          .multiplyScalar(0.75)
          .add(new V(Math.cos(a) * 0.72, 0.28, Math.sin(a) * 0.72))
          .normalize(),
        len * (depth === 3 ? 0.62 : 0.78),
        radius * 0.66,
        depth - 1,
      );
    }
  };
  grow(
    new V(0, -0.1, 0),
    new V(0.12, 1, 0.04).normalize(),
    height * 0.4,
    0.17,
    3,
  );
  const heart = new V(0, height * 0.72, 0);
  for (const [p, d] of tips) {
    const face = d
        .clone()
        .add(new V(0, 0.75, 0))
        .normalize(),
      up = new V(r() - 0.5, r() - 0.5, r() - 0.5)
        .projectOnPlane(face)
        .normalize(),
      s = 1.02 + 0.3 * r();
    const flower = r() < 0.62;
    for (let k = 0; k < 2; k++) {
      const u = up.clone().applyAxisAngle(face, k * 0.8),
        q = p.clone().addScaledVector(face, k ? -0.11 : 0.05),
        z = s * (k ? 1.1 : 0.92);
      card(
        leaves,
        k || !flower ? "leafA" : "frangipani",
        q.addScaledVector(u, -z / 2),
        u,
        face,
        z,
        {
          bowl: 0.17,
          normal: (x) => x.clone().sub(heart).normalize().add(face).normalize(),
          shade: () => (k ? 0.68 : 1),
          sway: () => 0.5,
        },
      );
    }
  }
  return { trunk: trunk.done(), leaves: leaves.done() };
}
export function shrub(r: Random, cell: Cell[], count = 26, size = 0.86): Plant {
  const leaves = new Mesh();
  crown(
    leaves,
    r,
    [
      [new V(0, 0.36, 0), 0.52],
      [new V(0.36, 0.26, 0.16), 0.38],
      [new V(-0.3, 0.27, -0.2), 0.4],
    ],
    cell,
    count,
    size,
    -0.2,
  );
  return { leaves: leaves.done() };
}
/** Low plants: crossed cards with lifted normals, so they light like the ground around them. */
export function tuft(r: Random, cell: Cell, blades = 3, spread = 0.16): Plant {
  const leaves = new Mesh();
  for (let i = 0; i < blades; i++) {
    const a = (i * PI) / blades + r() * 0.35,
      face = new V(Math.cos(a), 0.1, Math.sin(a)).normalize();
    const root = new V((r() - 0.5) * spread, -0.03, (r() - 0.5) * spread);
    card(
      leaves,
      cell,
      root,
      new V(face.x * -0.12, 1, face.z * -0.12),
      face,
      0.92 + 0.16 * r(),
      {
        bowl: 0.07,
        flip: r() > 0.5,
        normal: (p) => new V(p.x * 0.7, 1, p.z * 0.7).normalize(),
        shade: (_, v) => 0.42 + 0.58 * Math.sqrt(v),
        sway: (_, v) => v * v * 1.5,
      },
    );
  }
  return { leaves: leaves.done() };
}
export function boulder(seed: number, detail: number) {
  const ico = new T.IcosahedronGeometry(1, detail),
    r = randomizer(seed);
  const cuts = Array.from({ length: 9 }, () => ({
      n: new V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
      d: 0.66 + 0.26 * r(),
    })),
    ph = [r() * 9, r() * 9, r() * 9];
  const p = ico.attributes.position,
    q = new V(),
    tone: number[] = [];
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i).normalize();
    let k =
      1 +
      0.08 * Math.sin(q.x * 3.1 + ph[0]) * Math.cos(q.z * 2.7 + ph[1]) +
      0.035 * Math.sin(q.y * 8 + q.x * 6 + ph[2]);
    // Soft planes give weathered facets instead of a ball.
    for (const c of cuts) {
      const over = q.dot(c.n) * k - c.d;
      if (over > 0) k -= over * 0.78;
    }
    q.multiplyScalar(k);
    p.setXYZ(i, q.x, q.y * 0.74, q.z);
    const t = 0.45 + 0.55 * T.MathUtils.smoothstep(q.y, -0.45, 0.35);
    tone.push(t, t, t);
  }
  ico.setAttribute("color", new T.Float32BufferAttribute(tone, 3));
  ico.deleteAttribute("uv");
  const n = p.array,
    sums = new Map<string, Vec>(),
    keys: string[] = [];
  // Icosahedron faces do not share vertices. Average normals by position.
  const a = new V(),
    b = new V(),
    c = new V();
  for (let i = 0; i < p.count; i += 3) {
    a.fromArray(n, i * 3);
    b.fromArray(n, i * 3 + 3).sub(a);
    c.fromArray(n, i * 3 + 6).sub(a);
    const normal = b.clone().cross(c);
    for (let k = 0; k < 3; k++) {
      const key = [0, 1, 2]
        .map((d) => Math.round(n[(i + k) * 3 + d] * 500))
        .join();
      keys.push(key);
      if (!sums.has(key)) sums.set(key, new V());
      sums.get(key)!.add(normal);
    }
  }
  const out: number[] = [];
  for (const key of keys)
    out.push(...sums.get(key)!.clone().normalize().toArray());
  ico.setAttribute("normal", new T.Float32BufferAttribute(out, 3));
  return ico;
}
/** One clump of curved blades. The shader reads root, blade and position to pose them. */
export function clump(count: number, r: Random, levels = [0, 0.38, 0.74]) {
  const pos: number[] = [],
    root: number[] = [],
    blade: number[] = [],
    ids: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + r(),
      d = 0.3 * Math.sqrt((i + 0.5) / count),
      base = pos.length / 3,
      h = 0.62 + r() * 0.55;
    const extra = [Math.cos(a) * d, Math.sin(a) * d, a + (r() - 0.5) * 2.2];
    const shape = [h, 0.0125 + r() * 0.0085, 0.22 + r() * 0.62];
    for (const t of levels) for (const s of [-1, 1]) pos.push(s, t, 0);
    pos.push(0, 1, 0);
    for (let k = 0; k <= levels.length * 2; k++) {
      root.push(...extra);
      blade.push(...shape);
    }
    const last = (levels.length - 1) * 2;
    for (let k = base; k < base + last; k += 2)
      ids.push(k, k + 1, k + 3, k, k + 3, k + 2);
    ids.push(base + last, base + last + 1, base + last + 2);
  }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    "normal",
    new T.Float32BufferAttribute(
      pos.map((_, i) => Number(i % 3 === 1)),
      3,
    ),
  );
  g.setAttribute("root", new T.Float32BufferAttribute(root, 3));
  g.setAttribute("blade", new T.Float32BufferAttribute(blade, 3));
  g.setIndex(ids);
  return g;
}
