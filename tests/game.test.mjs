import test from "node:test";
import assert from "node:assert/strict";
import {
  goal,
  catchId,
  cleanItems,
  move,
  tangent,
  navigation,
  route,
  targets,
  orientation,
  handle,
  R,
  TOP,
  prizes,
} from "../game/course.ts";
import { Vector3 } from "three";
test("setir tetap tangensial setelah satu putaran", () => {
  const p = route[0].clone(),
    f = tangent(p, route[1]);
  for (let i = 0; i < 1200; i++) {
    move(p, f, (Math.PI * 2 * R) / 1200);
    assert.ok(Math.abs(p.length() - 1) < 1e-7);
    assert.ok(Math.abs(f.dot(p)) < 1e-7);
  }
  assert.ok(p.distanceTo(route[0]) < 1e-6);
  assert.ok(
    new Vector3(0, 0, -1).applyQuaternion(orientation(p, f)).distanceTo(f) <
      1e-6,
  );
});
test("semua rute dan target punya arah valid", () => {
  for (const p of [...route, ...targets])
    targets.forEach((t, i) => {
      const nav = navigation(p, i);
      assert.ok(nav.aim && Number.isFinite(nav.distance));
      if (p === t) assert.equal(nav.distance, 0);
    });
});
test("enam urutan dan item ganda", () => {
  for (const list of [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ]) {
    const arr = cleanItems([...list, 1, 4, null]);
    assert.deepEqual(arr, list);
    assert.equal(goal(arr), 3);
  }
});
test("setiap hadiah bisa dicapit, tengah kosong", () => {
  prizes.forEach(([x, z], i) => assert.equal(catchId(x, z), i));
  assert.equal(catchId(0, 0), -1);
});
test("mobil hanya berbelok saat pemain menyetir", () => {
  const m = { speed: 0, wheel: 0 },
    dt = 1 / 60;
  // Straight on, on and off the road: not one bit of steering.
  for (let i = 0; i < 600; i++)
    assert.equal(Math.abs(handle(m, 0, 1, false, i > 300, dt)), 0);
  let left = 0,
    right = 0;
  for (let i = 0; i < 60; i++) left += handle(m, -1, 1, false, false, dt);
  for (let i = 0; i < 60; i++) handle(m, 0, 1, false, false, dt);
  assert.equal(m.wheel, 0);
  for (let i = 0; i < 60; i++) right += handle(m, 1, 1, false, false, dt);
  assert.ok(left > 1 && right < -1, `${left} ${right}`);
});
test("mobil cepat, dan tidak berputar di tempat", () => {
  const m = { speed: 0, wheel: 0 },
    dt = 1 / 60;
  for (let i = 0; i < 60; i++) handle(m, 0, 1, false, false, dt);
  assert.ok(m.speed > 8, `satu detik: ${m.speed}`);
  for (let i = 0; i < 180; i++) handle(m, 0, 1, false, false, dt);
  assert.ok(m.speed > TOP * 0.99 && m.speed <= TOP);
  const still = { speed: 0, wheel: 0 };
  for (let i = 0; i < 60; i++)
    assert.equal(Math.abs(handle(still, 1, 0, false, false, dt)), 0);
  // The result does not depend on the refresh rate of the screen.
  const slow = { speed: 0, wheel: 0 },
    fast = { speed: 0, wheel: 0 };
  for (let i = 0; i < 60; i++) handle(slow, 1, 1, false, false, 1 / 60);
  for (let i = 0; i < 120; i++) handle(fast, 1, 1, false, false, 1 / 120);
  assert.ok(Math.abs(slow.speed - fast.speed) < 1e-9);
});
