import { Vector3 as V, Quaternion, Matrix4 } from "three";
export const R = 32;
export const locations = [
  "Bengkel Bebek",
  "Pasar Kaset",
  "Bukit Bintang",
  "Arcade Ujung Dunia",
];
export const things = ["Tuas", "Tombol", "Koin"];
export const toSphere = (lat: number, lon: number) => {
  const a = (lat * Math.PI) / 180,
    b = (lon * Math.PI) / 180;
  return new V(
    Math.cos(a) * Math.cos(b),
    Math.sin(a),
    Math.cos(a) * Math.sin(b),
  );
};
export const stops = [
  [0, 0],
  [6, 16],
  [12, 32],
  [4, 62],
  [-17, 89],
  [14, 143],
  [3, 191],
  [27, 260],
].map(([a, b]) => toSphere(a, b));
export const targets = [2, 4, 5, 6].map((i) => stops[i]);
export const arc = (a: V, b: V) => a.angleTo(b) * R;
export const tangent = (from: V, to: V) =>
  to.clone().projectOnPlane(from).normalize();
export function orientation(up: V, front: V) {
  const x = front.clone().cross(up).normalize();
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(x, up, x.clone().cross(up)),
  );
}
export function move(up: V, front: V, dist: number) {
  const q = new Quaternion().setFromAxisAngle(
    up.clone().cross(front).normalize(),
    dist / R,
  );
  up.applyQuaternion(q).normalize();
  front.applyQuaternion(q).projectOnPlane(up).normalize();
  return q;
}
/** Metres per second on the road. The boost key and the gentle auto gas scale from this. */
export const TOP = 10.5;
export type Motion = { speed: number; wheel: number };
/**
 * Arcade handling. The heading changes only while the player steers: letting go of the
 * wheel keeps the car straight, also where the road bends.
 */
export function handle(
  m: Motion,
  turn: number,
  gas: number,
  boost: boolean,
  rough: boolean,
  dt: number,
) {
  const goalSpeed =
    gas < 0 ? gas * 4.6 : gas * (rough ? TOP * 0.64 : boost ? TOP * 1.35 : TOP);
  const pull = gas === 0 ? 1.7 : gas * m.speed < 0 ? 5.5 : 1.9;
  m.speed += (goalSpeed - m.speed) * (1 - Math.exp(-pull * dt));
  m.wheel += (turn - m.wheel) * (1 - Math.exp(-(turn ? 9 : 14) * dt));
  if (!turn && Math.abs(m.wheel) < 0.004) m.wheel = 0;
  const v = Math.abs(m.speed);
  // A standing car cannot spin on the spot. Fast cars turn in a wider arc.
  const grip = Math.min(1, Math.max(v / 3, gas ? 0.32 : 0));
  const bite = 2.15 - 0.55 * Math.min(1, Math.max(0, (v - 5) / 6));
  return -m.wheel * (m.speed < -0.2 ? -1 : 1) * grip * bite * dt;
}
export const route: V[] = [],
  markers: number[] = [];
for (let i = 0; i < stops.length; i++) {
  markers.push(route.length);
  const a = stops[i],
    b = stops[(i + 1) % stops.length],
    length = Math.ceil(arc(a, b) * 1.7);
  for (let j = 0; j < length; j++)
    route.push(
      a
        .clone()
        .applyAxisAngle(
          a.clone().cross(b).normalize(),
          (j / length) * a.angleTo(b),
        ),
    );
}
export const index = (i: number) =>
  ((i % route.length) + route.length) % route.length;
export function closest(p: V) {
  let near = 0,
    best = -1;
  route.forEach((q, i) => {
    const dot = p.dot(q);
    if (dot > best) {
      best = dot;
      near = i;
    }
  });
  return near;
}
export function navigation(p: V, target: number) {
  const near = closest(p),
    end = markers[[2, 4, 5, 6][target]];
  const delta = index(end - near),
    dir = delta > route.length / 2 ? -1 : 1;
  const along = Math.min(delta, route.length - delta),
    off = arc(p, route[near]);
  const aim = route[index(near + dir * Math.min(off > 3 ? 1 : 7, along))];
  return { aim, dir, distance: Math.round(along * 0.586 + off) };
}
export function goal(items: number[]) {
  return [0, 1, 2, 3].find((i) => !items.includes(i)) ?? 3;
}
export function cleanItems(data: unknown): number[] {
  return Array.isArray(data)
    ? [...new Set(data.filter((i) => [0, 1, 2].includes(i)))]
    : [];
}
export const prizes = [
  [-0.84, 0.36],
  [0, -0.49],
  [0.84, 0.36],
];
export function catchId(x: number, z: number) {
  return prizes.findIndex(([a, b]) => Math.hypot(a - x, b - z) < 0.414);
}
export type Story = {
  senderName: string;
  recipientName: string;
  plate: string;
  carColor: string;
  prizeLabels: string[];
  memoryLine: string;
  letter: string;
  invitation: string;
  revealLine: string;
  progress: string;
  demo: boolean;
  alreadyReplied: boolean;
};
export type Phase =
  "intro" | "drive" | "find" | "claw" | "prize" | "letter" | "end";
export type Quality = "auto" | "low" | "high";
export type Controls = {
  throttle: number;
  turn: number;
  autoGas: boolean;
  keys: Set<string>;
  pause: boolean;
  zone: number;
  phase: Phase;
  items: number[];
  focus: number;
  stage: number;
  x: number;
  z: number;
  drop: number;
  winner: number;

  horn: number;
  quality: Quality;
  reduce: boolean;
  checkpoint: number;
  point: (i: number) => void;
  notice: (msg: string) => void;
};
