import { readFile } from "node:fs/promises";
import { randomBytes, createHash } from "node:crypto";
import pg from "pg";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const [cmd, id, confirm] = process.argv.slice(2);
await db.connect();
try {
  if (cmd === "migrate")
    await db.query(await readFile("db/schema.sql", "utf8"));
  else if (cmd === "create") {
    const url = new URL(process.env.APP_ORIGIN);
    if (
      url.protocol !== "https:" &&
      !["localhost", "127.0.0.1"].includes(url.hostname)
    )
      throw Error("Gunakan HTTPS");
    const token = randomBytes(32).toString("base64url");
    const { rows } = await db.query(
      "insert into invitations(token_hash,expires_at) values($1,now()+interval '30 days') returning id",
      [createHash("sha256").update(token).digest("hex")],
    );
    console.log(rows[0].id, url.origin + "/#invite=" + token);
  } else if (cmd === "list") {
    const { rows } = await db.query(
      "select i.id,i.token_hash like 'umum:%' as visitor,r.choice,r.note,r.created_at from replies r join invitations i on i.id=r.invitation_id order by r.created_at desc limit 200",
    );
    const words = { yes: "MAU", time: "BUTUH WAKTU", friends: "TEMENAN" };
    for (const r of rows)
      console.log(
        `${r.created_at.toLocaleString("id-ID")}  ${words[r.choice]}  (${r.visitor ? "tanpa undangan" : "undangan"}, ${r.id})\n  Pesan: ${r.note ? JSON.stringify(r.note) : "-"}`,
      );
    console.log(`Jumlah jawaban: ${rows.length}`);
  } else if (cmd === "read")
    console.log(
      (
        await db.query(
          "select choice,note,created_at from replies where invitation_id=$1",
          [id],
        )
      ).rows,
    );
  else if (["delete", "revoke"].includes(cmd) && confirm === "--confirm")
    console.log(
      "Undangan berubah:",
      (
        await db.query(
          cmd === "delete"
            ? "delete from invitations where id=$1"
            : "update invitations set revoked_at=now() where id=$1",
          [id],
        )
      ).rowCount,
    );
  else
    throw Error(
      "Cek perintah. Untuk mencabut atau menghapus, tambahkan --confirm setelah ID.",
    );
} finally {
  await db.end();
}
