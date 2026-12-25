import { useState } from "react";
import type { Story } from "@/game/course";
export function Letter({
  story,
  short,
  done,
  finish,
}: {
  story: Story;
  short: boolean;
  done: boolean;
  finish: (word: string, sent: boolean) => void;
}) {
  const [choice, select] = useState(""),
    [note, write] = useState(""),
    [waiting, wait] = useState(false),
    [err, say] = useState("");
  const options = [
    [
      "yes",
      `Iya, aku mau jadi pacar ${story.senderName}.`,
      "Yeay! Mulai hari ini kita pacaran. Aku seneng banget.",
    ],
    [
      "time",
      "Aku butuh waktu buat mikir.",
      "Makasih udah bilang. Santai aja, nggak perlu buru-buru.",
    ],
    [
      "friends",
      "Aku lebih nyaman kita temenan.",
      "Makasih udah jujur. Aku hargai jawaban kamu.",
    ],
  ];
  async function send() {
    if (!choice || waiting) return;
    wait(true);
    say("");
    try {
      if (!story.demo) {
        const r = await fetch("/api/reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ choice, note }),
        });
        if (!r.ok) {
          say(
            r.status === 401
              ? "Sesi berakhir. Salin draf dulu dan buka lagi undangannya."
              : r.status === 429
                ? "Coba sebentar lagi, ya."
                : "Jawaban belum terkirim. Coba lagi.",
          );
          return;
        }
        if ((await r.json()).alreadyReplied) {
          finish("Jawabanmu sudah tersimpan.", true);
          return;
        }
      }
      finish(options.find((o) => o[0] === choice)![2], true);
    } catch {
      say("Koneksi terputus. Draf masih di sini. Coba kirim lagi.");
    } finally {
      wait(false);
    }
  }
  return (
    <article className="post">
      <div className="paper">
        <div className="stamp">
          <img src="/face.webp" alt="" />
        </div>
        <h1>Hai, {story.recipientName}.</h1>
        <p>
          {short
            ? "Aku bikin planet kecil ini karena ada sesuatu yang pengin aku bilang."
            : "Maaf ya, kamu sampai harus keliling satu planet gara-gara aku bingung jawab satu pertanyaan kecil."}
        </p>
        <p>{story.letter}</p>
        {story.memoryLine && <p>{story.memoryLine}</p>}
        {!short && (
          <p>
            Jadi waktu mesinnya minta pilih satu, aku udah tahu bakal ada
            masalah.
          </p>
        )}
        <p>Jawaban jujurnya?</p>
        <strong className="reveal">{story.revealLine}</strong>
        <p>Aku suka kamu. Bukan cuma sebagai teman.</p>
        {!short && (
          <p>
            Ada satu frame yang sengaja aku kosongin. Semoga nanti isinya foto
            kita berdua.
          </p>
        )}
        <p className="ask">{story.invitation}</p>
        <p>
          Jawab sejujurnya aja, nggak harus sekarang. Makasih udah mampir ke
          planet kecilku.
        </p>
        <p className="signature">{story.senderName}</p>
      </div>
      <div className="reply">
        {done ? (
          <p className="saved">Jawabanmu sudah tersimpan.</p>
        ) : (
          <fieldset disabled={waiting}>
            <legend>Jadi, jawaban kamu?</legend>
            {options.map(([key, v]) => (
              <label className="option" key={key}>
                <input
                  name="answer"
                  type="radio"
                  checked={choice === key}
                  onChange={() => select(key)}
                />
                {v}
              </label>
            ))}
            <label className="note">
              <span>
                Pesan tambahan <small>{note.length}/500</small>
              </span>
              <textarea
                rows={3}
                value={note}
                maxLength={500}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <p className="fine">
              {story.demo
                ? "Demo lokal. Balasan tidak akan dikirim."
                : story.senderName +
                  " bisa membaca pilihan dan pesanmu. Satu balasan disimpan sampai pengirim menghapusnya. Kalau perlu waktu, kamu bisa lanjut ngobrol secara pribadi."}
            </p>
            {err && (
              <p role="alert" className="error">
                {err}
              </p>
            )}
            <button
              disabled={!choice || waiting}
              className="primary"
              onClick={send}
            >
              {waiting
                ? "Mengirim…"
                : story.demo
                  ? "Simulasikan kirim"
                  : "Kirim jawaban"}
            </button>
          </fieldset>
        )}
        <button
          className="textLink"
          disabled={waiting}
          onClick={() =>
            finish(
              "Makasih udah mampir. Suratnya masih bisa kamu baca lagi di sini.",
              false,
            )
          }
        >
          {done ? "Selesai" : "Selesai tanpa menjawab"}
        </button>
      </div>
    </article>
  );
}
