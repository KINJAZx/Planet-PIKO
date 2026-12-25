import { Vector3 as V, type Quaternion } from "three";
import { R, arc, orientation, stops, tangent } from "./course.ts";
/** Shape of the planet: distance to roads and water, shared by CPU placement and GPU shaders. */
export const trail = [
  stops[3],
  new V(0.43, 0.804, 0.414).normalize(),
  new V(-0.09, 0.88, 0.34).normalize(),
  stops[4],
];
type Segment = { a: V; b: V; n: V; from: V; to: V };
const segment = (a: V, b: V): Segment => {
  const n = a.clone().cross(b).normalize();
  return { a, b, n, from: n.clone().cross(a), to: b.clone().cross(n) };
};
export const roads = stops.map((a, i) => segment(a, stops[index2(i + 1)]));
export const trails = trail.slice(1).map((b, i) => segment(trail[i], b));
function index2(i: number) {
  return i % stops.length;
}
function distance(p: V, list: Segment[]) {
  let best = 99;
  for (const s of list) {
    const inside = p.dot(s.from) > 0 && p.dot(s.to) > 0;
    const d = inside
      ? Math.asin(Math.min(1, Math.abs(p.dot(s.n))))
      : Math.acos(Math.min(1, Math.max(p.dot(s.a), p.dot(s.b))));
    if (d < best) best = d;
  }
  return best * R;
}
export const roadDistance = (p: V) => distance(p, roads);
export const trailDistance = (p: V) => distance(p, trails);
export const coast = stops[1],
  axis = tangent(coast, stops[2]),
  side = axis.clone().cross(coast);
export const SEA = -0.24;
/** 0 in the middle of the bay, 1 at the waterline, 99 far away. */
export function bay(p: V) {
  if (p.dot(coast) < 0.84) return 99;
  const x = p.dot(side) * R,
    z = p.dot(axis) * R;
  return Math.hypot(x / 10, z / 3.8) + 0.05 * Math.sin(x * 1.7 + z * 0.7);
}
/** Ground height relative to R. A soft beach that keeps falling under water. */
export function floor(d: number) {
  const t = Math.max(0, 1.28 - d);
  return -0.045 - (t < 0.28 ? 2.5 * t * t : 0.196 + 1.4 * (t - 0.28));
}
/** Plazas are round. The kerb stands on this radius. */
export const PLAZA = 3.64,
  KERB = 3.76;
/**
 * One paved yard per location, on the outer side of the bend and facing the plaza. Each has
 * its own upright: on a planet this small the plaza's is seven degrees off. Local axes: +z
 * points at the plaza, x along the shop front.
 */
export type Yard = {
  p: V;
  q: Quaternion;
  /** Distance to the middle of the plaza, half width, and the back edge. */
  reach: number;
  half: number;
  back: number;
  /** Flat stone base: half width, back, front, height. */
  base: { half: number; back: number; front: number; top: number };
};
export const yards: Yard[] = (
  [
    [2, 7.2, 3.15, -2.0, [2.95, -1.75, 2.5, 0.16]],
    [4, 7.2, 3.15, -2.0, [2.95, -1.75, 2.5, 0.16]],
    [5, 6.3, 2.75, -2.75, [2.42, -2.42, 2.42, 0.13]],
    [6, 6.0, 2.45, -1.95, [1.95, -1.65, 1.8, 0.13]],
  ] as const
).map(([stop, reach, half, back, [w, b, f, top]]) => {
  const at = stops[stop],
    out = tangent(at, stops[index2(stop + 1)])
      .add(tangent(at, stops[stop - 1]))
      .negate()
      .normalize(),
    p = at
      .clone()
      .applyAxisAngle(at.clone().cross(out).normalize(), reach / R)
      .normalize();
  return {
    p,
    q: orientation(p, tangent(p, at).negate()),
    reach,
    half,
    back,
    base: { half: w, back: b, front: f, top },
  };
});
/** Position on the ground around a yard, in metres along its own axes. */
export function inYard(y: Yard, p: V) {
  const v = p.clone().applyQuaternion(y.q.clone().invert());
  return { x: v.x * R, z: v.z * R };
}
/** Distance to the nearest yard, negative inside. */
export function yardDistance(p: V) {
  let best = 99;
  for (const y of yards) {
    if (p.dot(y.p) < 0.9) continue;
    const { x, z } = inYard(y, p),
      dx = Math.abs(x) - y.half,
      front = y.reach - 2.6,
      dz = Math.max(y.back - z, z - front);
    best = Math.min(
      best,
      Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) +
        Math.min(0, Math.max(dx, dz)),
    );
  }
  return best;
}
/** How much grass may grow here, from 0 to 1. */
export function meadow(p: V) {
  const road = roadDistance(p),
    water = bay(p);
  if (road < 2.62 || water < 1.2) return 0;
  if (stops.some((s, i) => i !== 1 && arc(p, s) < KERB + 0.14)) return 0;
  if (yardDistance(p) < 0.2) return 0;
  const path = trailDistance(p);
  if (path < 0.82) return 0;
  return Math.min(
    1,
    (road - 2.45) / 1.1,
    (water - 1.12) / 0.32,
    (path - 0.6) / 0.9,
  );
}
const f = (n: number) => n.toFixed(6),
  v3 = (v: V) => `vec3(${f(v.x)},${f(v.y)},${f(v.z)})`;
/** One arcsine and one arccosine per call: compare the raw dot products first. */
const arcs = (name: string, list: Segment[]) =>
  `float ${name}(vec3 p){float beside=1.,ends=-1.;\n` +
  list
    .map(
      (s) =>
        `if(dot(p,${v3(s.from)})>0.&&dot(p,${v3(s.to)})>0.)beside=min(beside,abs(dot(p,${v3(s.n)})));ends=max(ends,max(dot(p,${v3(s.a)}),dot(p,${v3(s.b)})));\n`,
    )
    .join("") +
  `return min(asin(beside),acos(clamp(ends,-1.,1.)))*${f(R)};}\n`;
export const fieldGLSL =
  arcs("roadAt", roads) +
  arcs("trailAt", trails) +
  `vec2 bayUV(vec3 p){return vec2(dot(p,${v3(side)}),dot(p,${v3(axis)}))*${f(R)};}
float bayAt(vec3 p){if(dot(p,${v3(coast)})<.84)return 99.;vec2 q=bayUV(p);
 return length(q/vec2(10.,3.8))+.05*sin(q.x*1.7+q.y*.7);}
float floorAt(float d){float t=max(0.,1.28-d);return -.045-(t<.28?2.5*t*t:.196+1.4*(t-.28));}
const float SEA=${f(SEA)};const float PLANET=${f(R)};
`;
