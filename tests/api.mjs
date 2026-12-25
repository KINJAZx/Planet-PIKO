import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
import pg from "pg";
const url = "http://127.0.0.1:3179";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
assert.equal(
  (await db.query("select current_database() d")).rows[0].d,
  "piko_game_test",
);
let cookie = "",
  id;
const post = (path, body, origin = url) =>
  fetch(url + "/api/" + path, {
    method: "POST",
    headers: { cookie, origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const story = () => fetch(url + "/api/story", { headers: { cookie } });
try {
  const token = randomBytes(32).toString("base64url");
  id = (
    await db.query(
      "insert into invitations (token_hash, expires_at) values ($1,now()+interval '10 minutes') returning id",
      [createHash("sha256").update(token).digest("hex")],
    )
  ).rows[0].id;
  assert.equal((await story()).status, 401);
  assert.equal(
    (await post("session", { token }, "https://invalid.example")).status,
    403,
  );
  assert.equal((await post("session", { token: "nope" })).status, 401);
  const login = await post("session", { token });
  assert.equal(login.status, 204);
  const flags = login.headers.get("set-cookie");
  assert.match(flags, /Secure/i);
  assert.match(flags, /HttpOnly/i);
  cookie = flags.split(";")[0];
  const res = await story();
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control"), /no-store/);
  assert.equal((await res.json()).alreadyReplied, false);
  for (const bad of [
    { choice: "no" },
    { choice: "yes", note: "x".repeat(501) },
    { choice: "friends", note: 42 },
    { choice: "yes", extra: true },
  ])
    assert.equal((await post("reply", bad)).status, 400);
  const replies = await Promise.all(
    ["yes", "friends"].map((choice) => post("reply", { choice, note: "Demo" })),
  );
  assert.deepEqual(replies.map((x) => x.status).sort(), [200, 201]);
  assert.equal(
    (await db.query("select * from replies where invitation_id=$1", [id]))
      .rowCount,
    1,
  );
  const saved = await (await story()).json();
  assert.equal(saved.alreadyReplied, true);
  assert.ok(!("note" in saved));
  await db.query("update invitations set revoked_at=now() where id=$1", [id]);
  assert.equal((await story()).status, 401);
  assert.equal((await post("reply", { choice: "yes" })).status, 401);
  console.log("Private API tests passed");
} finally {
  if (id) await db.query("delete from invitations where id=$1", [id]);
  await db.end();
}
