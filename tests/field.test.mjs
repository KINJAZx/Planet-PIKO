import test from "node:test";
import assert from "node:assert/strict";
import { R, route, stops, markers, arc } from "../game/course.ts";
import {
  SEA,
  bay,
  coast,
  axis,
  side,
  floor,
  yards,
  yardDistance,
  trailDistance,
  KERB,
  meadow,
  roadDistance,
} from "../game/field.ts";
const bayPoint = (x, z) =>
  coast
    .clone()
    .multiplyScalar(R)
    .addScaledVector(side, x)
    .addScaledVector(axis, z)
    .normalize();
test("jarak jalan nol di semua titik rute", () => {
  for (const p of route) assert.ok(roadDistance(p) < 1e-3);
});
test("rumput tidak tumbuh di jalan, plaza, bangunan atau air", () => {
  for (const p of route) assert.equal(meadow(p), 0);
  for (const y of yards) assert.equal(meadow(y.p), 0);
  stops.forEach((p) => assert.equal(meadow(p), 0));
  for (let x = -9; x <= 9; x++) assert.equal(meadow(bayPoint(x, 0)), 0);
});
test("rumput tumbuh di sebagian besar planet", () => {
  let green = 0;
  const n = 4000;
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n,
      a = i * 2.39996323,
      k = Math.sqrt(1 - y * y);
    const p = stops[0].clone().set(Math.cos(a) * k, y, Math.sin(a) * k);
    const m = meadow(p);
    assert.ok(m <= 1 && Number.isFinite(m));
    if (m > 0.5) green++;
  }
  assert.ok(green / n > 0.6, String(green / n));
});
test("dasar teluk mulus, garis air berada di pantai", () => {
  for (let d = 0; d < 1.5; d += 0.001)
    assert.ok(Math.abs(floor(d) - floor(d + 0.001)) < 0.003);
  assert.ok(floor(0) < SEA - 1);
  assert.ok(floor(1.2) > SEA && floor(0.9) < SEA);
  // The bridge deck covers every wet part of the road.
  route.forEach((p, i) => {
    if (bay(p) < 1) assert.ok(arc(p, route[markers[1]]) < 4.15, String(i));
  });
});
const inside = (y, x, z) =>
  y.p.clone().set(x, R, z).normalize().applyQuaternion(y.q);
test("halaman bebas dari jalan, setapak dan teluk", () => {
  for (const y of yards)
    for (let x = -1; x <= 1; x += 0.1)
      for (let z = y.back; z < y.reach - KERB; z += 0.2) {
        const p = inside(y, x * y.half, z);
        assert.ok(roadDistance(p) > 2.7, String(roadDistance(p)));
        assert.ok(trailDistance(p) > 1.5);
        assert.ok(bay(p) > 1.3);
        assert.ok(yardDistance(p) <= 1e-6);
      }
});
test("fondasi masuk ke tanah di semua sudut, atasnya tetap di atas halaman", () => {
  for (const { base } of yards)
    for (const x of [0, base.half])
      for (const z of [base.back, 0, base.front]) {
        const ground = (h) => Math.hypot(x, R + h, z) - R;
        assert.ok(ground(-0.6) < -0.3, String(ground(-0.6)));
        assert.ok(ground(base.top) > 0.1);
      }
});
