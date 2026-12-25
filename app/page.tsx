"use client";
import { useEffect, useState } from "react";
import type { Story } from "@/game/course";
import Game from "@/components/Game";
let access: Promise<Story> | undefined;
async function enter() {
  const token = new URLSearchParams(location.hash.slice(1)).get("invite");
  let expired = false;
  if (token) {
    history.replaceState({}, "", location.pathname);
    const r = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (r.status === 429) throw Error("Banyak percobaan. Coba lagi sebentar.");
    // On an open site an old link still leads in.
    expired = !r.ok;
  }
  const r = await fetch("/api/story", { cache: "no-store" });
  if (!r.ok)
    throw Error(
      r.status === 401
        ? expired
          ? "Tautan sudah tidak berlaku. Minta tautan baru, ya."
          : "Buka tautan undangan dari pengirim untuk masuk."
        : "Planet belum siap. Coba lagi sebentar.",
    );
  return r.json();
}
export default function Page() {
  const [story, setStory] = useState<Story>(),
    [error, setError] = useState("");
  useEffect(() => {
    access ??= enter();
    access.then(setStory).catch((e) => setError(e.message));
  }, []);
  if (!story)
    return (
      <main className="sky is-door">
        <div role="status" className="panel ending">
          <img src="/piko.webp" alt="" />
          <h1>Planet Piko</h1>
          <p>{error || "Menyiapkan perjalanan…"}</p>
        </div>
      </main>
    );
  return <Game story={story} />;
}
