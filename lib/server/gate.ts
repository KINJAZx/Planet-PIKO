import { randomBytes, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { NextRequest, NextResponse } from "next/server";
import demo from "@/content/example.json";
const state = globalThis as typeof globalThis & { piko?: Pool };
const pool = (state.piko ??= new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
}));
const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const key = () => randomBytes(32).toString("base64url");
const headers = { "Cache-Control": "private, no-store" };
const result = (status: number, data: unknown = {}) =>
  NextResponse.json(data, { status, headers });
const production = process.env.NODE_ENV === "production";
/** With PIKO_PUBLIC=1 anyone may play and answer once. Invitations keep working next to it. */
const open = process.env.PIKO_PUBLIC === "1";
/** Marks the row of a visitor who answered without an invitation. No token can match it. */
const VISITOR = "umum:";
const MONTH = 30 * 24 * 3600;
const enter = (res: NextResponse, token: string, maxAge: number) => {
  res.cookies.set("piko", token, {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    maxAge,
    path: "/",
  });
  return res;
};
/** Placeholder names that must never go out in a real invitation. */
const sample = { senderName: "Dika", recipientName: "Lala" };
const attempts = new Map<string, number[]>();
async function story() {
  const data = JSON.parse(
    await readFile(
      /* turbopackIgnore: true */ process.env.PIKO_CONTENT ||
        process.cwd() + "/content/private.json",
      "utf8",
    ),
  ) as typeof demo;
  for (const k of Object.keys(demo) as (keyof typeof demo)[]) {
    if (k === "prizeLabels") {
      if (
        !Array.isArray(data[k]) ||
        data[k].length !== 3 ||
        data[k].some((x) => typeof x !== "string" || x.length > 38)
      )
        throw Error();
    } else if (
      typeof data[k] !== "string" ||
      (k !== "memoryLine" && !data[k].trim())
    )
      throw Error();
  }
  if (
    !/^#[0-9a-f]{6}$/i.test(data.carColor) ||
    data.plate.length > 10 ||
    [data.senderName, data.recipientName].some(
      (x) => x.length > 45 || /[[\]<>]/.test(x),
    ) ||
    (production &&
      data.senderName === sample.senderName &&
      data.recipientName === sample.recipientName)
  )
    throw Error();
  return Object.fromEntries(
    Object.keys(demo).map((k) => [k, data[k as keyof typeof demo]]),
  );
}
async function bodyOf(req: NextRequest) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    throw Error();
  const reader = req.body?.getReader();
  if (!reader) throw Error();
  const decoder = new TextDecoder();
  let length = 0,
    s = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 4096) {
      await reader.cancel();
      throw Error();
    }
    s += decoder.decode(value, { stream: true });
  }
  const obj = JSON.parse(s + decoder.decode());
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw Error();
  return obj;
}
export async function handle(
  req: NextRequest,
  mode: "story" | "session" | "reply",
) {
  try {
    const cookie = req.cookies.get("piko")?.value;
    let body;
    if (mode !== "story") {
      const origin = process.env.APP_ORIGIN;
      if (!origin || req.headers.get("origin") !== origin) return result(403);
      const now = Date.now(),
        // A visitor can make up any cookie, so on an open site the address counts.
        name =
          mode === "session"
            ? "session"
            : hash(
                open
                  ? "visitor" + req.headers.get("x-real-ip")
                  : cookie || "visitor",
              );
      for (const [k, v] of attempts)
        if (v[v.length - 1] < now - 60000) attempts.delete(k);
      const recent = (attempts.get(name) || []).filter((t) => now - t < 60000);
      if (recent.length >= 20 || attempts.size > 1000) return result(429);
      attempts.set(name, recent.concat(now));
      try {
        body = await bodyOf(req);
      } catch {
        return result(400);
      }
    }
    if (mode === "session") {
      if (
        typeof body.token !== "string" ||
        !/^[A-Za-z0-9_-]{43}$/.test(body.token)
      )
        return result(401);
      const token = key();
      const r = await pool.query(
        "insert into sessions select $1,id,least(expires_at,now()+interval '12 hours') from invitations where token_hash=$2 and revoked_at is null and expires_at>now()",
        [hash(token), hash(body.token)],
      );
      if (!r.rowCount) return result(401);
      return enter(
        new NextResponse(null, { status: 204, headers }),
        token,
        43200,
      );
    }
    if (!cookie) {
      if (
        !production &&
        mode === "story" &&
        ["localhost", "127.0.0.1"].includes(req.nextUrl.hostname)
      )
        return result(200, {
          ...demo,
          demo: true,
          progress: "demo",
          alreadyReplied: false,
        });
      if (!open) return result(401);
    }
    const valid =
      "select i.id,i.token_hash from sessions s join invitations i on s.invitation_id=i.id where s.token_hash=$1 and s.expires_at>now() and i.expires_at>now() and i.revoked_at is null";
    const h = hash(cookie || "");
    if (mode === "story") {
      const row =
        cookie &&
        (
          await pool.query(
            "select v.id,v.token_hash,exists(select 1 from replies where invitation_id=v.id) as replied from (" +
              valid +
              ") v",
            [h],
          )
        ).rows[0];
      if (!row && !open) return result(401);
      return result(200, {
        ...(await story()),
        // Answering gives a visitor a session. Their saved journey must stay the same one.
        progress: row && !row.token_hash.startsWith(VISITOR) ? row.id : "umum",
        alreadyReplied: !!row && row.replied,
        demo: false,
      });
    }
    const { choice, note = "" } = body;
    if (
      Object.keys(body).some((k) => !["choice", "note"].includes(k)) ||
      !["yes", "time", "friends"].includes(choice) ||
      typeof note !== "string" ||
      [...note].length > 500 ||
      note.includes("\0")
    )
      return result(400);
    const r = await pool.query(
      "with v as (" +
        valid +
        "), added as (insert into replies(invitation_id,choice,note) select id,$2,$3 from v on conflict do nothing returning invitation_id) select exists(select from v) as valid,exists(select from added) as sent",
      [h, choice, note.trim()],
    );
    if (!r.rows[0].valid && open) {
      const token = key();
      await pool.query(
        "with i as (insert into invitations(token_hash,expires_at) values($1,now()+interval '30 days') returning id,expires_at), s as (insert into sessions select $2,id,expires_at from i) insert into replies(invitation_id,choice,note) select id,$3,$4 from i",
        [VISITOR + key(), hash(token), choice, note.trim()],
      );
      return enter(result(201, { sent: true }), token, MONTH);
    }
    return !r.rows[0].valid
      ? result(401)
      : r.rows[0].sent
        ? result(201, { sent: true })
        : result(200, { alreadyReplied: true });
  } catch {
    return result(503);
  }
}
