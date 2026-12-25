// The same build with PIKO_PUBLIC=1: everyone may enter and answer once.
import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
import pg from "pg";
const url = process.env.APP_ORIGIN;
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
assert.equal(
  (await db.query("select current_database() d")).rows[0].d,
  "piko_game_test",
);
const note = "open-" + randomBytes(8).toString("hex");
const story = (cookie = "") =>
  fetch(url + "/api/story", { headers: { cookie } });
const reply = (body, cookie = "", origin = url) =>
  fetch(url + "/api/reply", {
    method: "POST",
    headers: {
      cookie,
      origin,
      "Content-Type": "application/json",
      "X-Real-IP": note,
    },
    body: JSON.stringify(body),
  });
let id;
try {
  for (const cookie of ["", "piko=expired"]) {
    const res = await story(cookie);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.progress, "umum");
    assert.equal(data.alreadyReplied, false);
    assert.equal(data.demo, false);
  }
  assert.equal(
    (await reply({ choice: "yes", note }, "", "https://invalid.example"))
      .status,
    403,
  );
  assert.equal((await reply({ choice: "no" })).status, 400);
  // Two visitors, two answers. The same visitor counts once.
  const first = await reply({ choice: "yes", note });
  assert.equal(first.status, 201);
  const flags = first.headers.get("set-cookie");
  assert.match(flags, /Secure/i);
  assert.match(flags, /HttpOnly/i);
  const cookie = flags.split(";")[0];
  const saved = await (await story(cookie)).json();
  assert.equal(saved.alreadyReplied, true);
  assert.equal(saved.progress, "umum");
  assert.ok(!JSON.stringify(saved).includes(note));
  const again = await reply({ choice: "friends", note }, cookie);
  assert.equal(again.status, 200);
  assert.equal((await again.json()).alreadyReplied, true);
  assert.equal((await reply({ choice: "time", note })).status, 201);
  assert.deepEqual(
    (
      await db.query("select choice from replies where note=$1 order by 1", [
        note,
      ])
    ).rows.map((r) => r.choice),
    ["time", "yes"],
  );
  // Invitations still get their own place.
  const token = randomBytes(32).toString("base64url");
  id = (
    await db.query(
      "insert into invitations (token_hash, expires_at) values ($1,now()+interval '10 minutes') returning id",
      [createHash("sha256").update(token).digest("hex")],
    )
  ).rows[0].id;
  const login = await fetch(url + "/api/session", {
    method: "POST",
    headers: { origin: url, "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  assert.equal(login.status, 204);
  const guest = login.headers.get("set-cookie").split(";")[0];
  assert.equal((await (await story(guest)).json()).progress, id);
  // One address cannot flood the replies.
  let last;
  for (let i = 0; i < 20; i++)
    last = await reply({ choice: "no" }, "piko=made-up-" + i);
  assert.equal(last.status, 429);
  console.log("Open API tests passed");
} finally {
  await db.query(
    "delete from invitations where id in (select invitation_id from replies where note=$1)",
    [note],
  );
  if (id) await db.query("delete from invitations where id=$1", [id]);
  await db.end();
}
