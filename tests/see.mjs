import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--no-sandbox"],
});
const p = await browser.newPage({ viewport: { width: 1280, height: 760 } });
p.on("console", (m) => {
  if (["error", "warning"].includes(m.type()))
    console.log(m.text().slice(0, 650));
});
p.on("pageerror", (m) => console.log("error", m.message));
p.setDefaultTimeout(35000);
await p.goto("http://127.0.0.1:3000");
const shot = async (name) => {
  await p.waitForTimeout(1500);
  await p.screenshot({
    path: "/tmp/piko-" + name + ".jpg",
    quality: 85,
    timeout: 15000,
  });
};
try {
  await p.getByRole("button", { name: "Mulai main" }).waitFor();
  await shot("home");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("small");
  await p.setViewportSize({ width: 1280, height: 760 });
  await p.getByText("Mulai main").click();
  await p.waitForTimeout(3600);
  await shot("play");
  await p.keyboard.down("w");
  await p.waitForTimeout(1850);
  await p.keyboard.up("w");
  await shot("bridge");
  console.log((await p.locator("body").innerText()).slice(0, 450));
} catch (e) {
  console.log(e.message, (await p.locator("body").innerText()).slice(0, 550));
  await shot("error");
}
await browser.close();
