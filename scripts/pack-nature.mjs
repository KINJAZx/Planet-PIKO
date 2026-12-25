// Pack rendered PNG maps as WebP for the browser.
import sharp from "sharp";
import { mkdir, readdir } from "node:fs/promises";
const from = "art/renders/nature/",
  to = "public/nature/";
await mkdir(to, { recursive: true });
await Promise.all(
  (await readdir(from))
    .filter((f) => f.endsWith(".png"))
    .map((f) => {
      const alpha = ["foliage.png", "clouds.png"].includes(f),
        image = sharp(from + f);
      return (alpha ? image : image.removeAlpha())
        .webp({
          quality: f.includes("normal") ? 88 : 86,
          alphaQuality: 95,
          exact: alpha,
          smartSubsample: true,
        })
        .toFile(to + f.replace(".png", ".webp"));
    }),
);
