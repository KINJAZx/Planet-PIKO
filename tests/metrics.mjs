import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await page.goto("http://127.0.0.1:3000");
  await page
    .getByRole("button", { name: "Mulai main" })
    .waitFor({ timeout: 60000 });
  await page.screenshot({ path: "review/portrait.jpg", quality: 86 });
  await page.getByRole("button", { name: "Mulai main" }).tap();
  await page.waitForTimeout(4500);
  const info = await page.evaluate(async () => {
    const canvas = document.querySelector("canvas");
    const gl = canvas.getContext("webgl2");
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const driver = ext
      ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      : "unavailable";
    const samples = [];
    let prev = await new Promise(requestAnimationFrame);
    const start = prev;
    while (prev - start < 5000) {
      const ts = await new Promise(requestAnimationFrame);
      samples.push(ts - prev);
      prev = ts;
    }
    samples.sort((a, b) => a - b);
    const q = (p) =>
      Math.round(samples[Math.floor(samples.length * p)] * 10) / 10;
    return {
      driver,
      viewport: [innerWidth, innerHeight],
      sampleFrames: samples.length,
      p50: q(0.5),
      p95: q(0.95),
      ...JSON.parse(canvas.dataset.render || "{}"),
      loadedBytes: performance
        .getEntriesByType("resource")
        .filter((e) => e.name.includes("/models/"))
        .reduce((sum, a) => sum + a.transferSize, 0),
    };
  });
  await writeFile("review/metrics.json", JSON.stringify(info, null, 2) + "\n");
  console.log(info);
} finally {
  await browser.close();
}
