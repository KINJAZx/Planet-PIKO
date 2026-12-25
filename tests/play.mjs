import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1056, height: 650 } });
const errors = [];
p.on("pageerror", (m) => errors.push(m.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 300));
});
p.setDefaultTimeout(40000);
const wait = (t) => p.waitForTimeout(t);
const shot = async (name) => {
  await wait(850);
  await p.screenshot({
    path: (process.env.SHOTS || "/tmp") + "/play-" + name + ".jpg",
    quality: 86,
  });
  console.log(name, await p.locator("canvas").getAttribute("data-at"));
};
const click = async (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const help = async (name) => {
  await click("Panduan dan pengaturan");
  await click(name);
};
/** Steer like a player: keep the arrow above the car pointing up. Nothing else turns the car. */
const steerTo = async (label) => {
  const target = p.getByText(label, { exact: true });
  let held = "";
  const hold = async (key) => {
    if (key === held) return;
    if (held) await p.keyboard.up(held);
    if (key) await p.keyboard.down(key);
    held = key;
  };
  await p.keyboard.down("w");
  const end = Date.now() + 40000;
  while (!(await target.count())) {
    if (Date.now() > end) throw new Error("Tidak sampai ke " + label);
    const angle = await p.evaluate(() => {
      const a = document.querySelector(".guide");
      return a && !a.hidden
        ? parseFloat(a.style.getPropertyValue("--angle"))
        : 0;
    });
    await hold(angle > 0.12 ? "d" : angle < -0.12 ? "a" : "");
    await wait(30);
  }
  await hold("");
  await p.keyboard.up("w");
};
try {
  await p.goto("http://127.0.0.1:3000");
  await p.getByRole("button", { name: "Mulai main" }).waitFor();
  await shot("cover");
  await click("Aktifkan suara");
  await click("Mulai main");
  await wait(3400);
  await shot("start");
  await p.keyboard.down("w");
  await wait(700);
  await p.keyboard.up("w");
  await shot("ride");
  for (const [i, label] of [
    "Bengkel Bebek",
    "Pasar Kaset",
    "Bukit Bintang",
    "Main mesin capit",
  ].entries()) {
    if (i === 0) {
      await steerTo(label);
    } else await help("Antar ke lokasi");
    await click(label);
    await wait(940);
    if (i === 0) {
      await shot("garage");
      await click("Tuas merah");
    }
    if (i === 1) {
      await click("Bunyikan klakson");
      await click("Kanan");
    }
    if (i === 2) {
      await click("Berhenti");
      for (
        let n = 0;
        n < 6 && (await p.getByText("Geser satu kursi").count());
        n++
      )
        await click("Geser satu kursi");
      await click("Ambil koin");
    }
    if (i === 3) {
      await shot("claw");
      await click("Kunci posisi");
      await click("Dorong ke belakang");
      await click("Dorong ke belakang");
      await click("Capit!");
    }
  }
  await click("Buka amplop");
  await shot("letter");
  await p.getByText("Aku butuh waktu buat mikir.").click();
  await click("Simulasikan kirim");
  await p.getByText("Makasih sudah main!").waitFor();
  await click("Main lagi");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("phone");
  await help("Antar ke lokasi");
  await click("Bengkel Bebek");
  await shot("phoneGarage");
  assert.deepEqual(errors, []);
  console.log("END_TO_END_OK");
} catch (e) {
  console.log(
    e.message,
    errors,
    (await p.locator("body").innerText()).slice(0, 400),
  );
  await p.screenshot({ path: (process.env.SHOTS || "/tmp") + "/play-err.jpg" });
  process.exitCode = 1;
} finally {
  await browser.close();
}
