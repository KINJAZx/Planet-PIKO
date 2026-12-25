import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({
  viewport: { width: 360, height: 800 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: "reduce",
});
const results = [];
p.on("request", (r) => {
  if (r.method() === "POST" && r.url().endsWith("/api/reply"))
    results.push(r.method());
});
p.setDefaultTimeout(25000);
const tap = (name) =>
  p.getByRole("button", { name, exact: true }).first().tap();
try {
  await p.route("**/models/car.glb", (r) => r.abort());
  await p.goto("http://127.0.0.1:3000");
  await tap("Mulai main");
  await tap("Pasar Kaset");
  await tap("Bunyikan klakson");
  await tap("Kanan");
  await tap("Bengkel Bebek");
  await tap("Tuas merah");
  await tap("Bukit Bintang");
  await tap("Berhenti");
  for (let i = 0; i < 6 && (await p.getByText("Geser satu kursi").count()); i++)
    await tap("Geser satu kursi");
  await tap("Ambil koin");
  await tap("Arcade Ujung Dunia");
  await tap("Kunci posisi");
  await tap("Dorong ke belakang");
  await tap("Capit!");
  await tap("Buka amplop");
  await tap("Selesai tanpa menjawab");
  await tap("Main lagi");
  await tap("Panduan dan pengaturan");
  await tap("Langsung baca surat");
  await tap("Selesai tanpa menjawab");
  assert.equal(results.length, 0);
  console.log("LITE TOUCH OK");
} catch (e) {
  console.log(e.message, (await p.locator("body").innerText()).slice(0, 450));
  process.exitCode = 1;
} finally {
  await b.close();
}
