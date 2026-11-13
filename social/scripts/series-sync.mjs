// For every series video folder with an images.json ({ key: filename prefix }),
// converts the user's images (any name, png/jpg) into
// public/series/<series>/<video>/<key>.webp for Remotion. The WebP copies are
// committed; the original PNG/JPG files stay local (gitignored).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SERIES = "series";
let done = 0;
let missing = 0;
for (const series of readdirSync(SERIES)) {
  for (const video of readdirSync(join(SERIES, series))) {
    const dir = join(SERIES, series, video);
    const mapFile = join(dir, "images.json");
    if (!existsSync(mapFile)) continue;
    const map = JSON.parse(readFileSync(mapFile, "utf8"));
    const files = readdirSync(join(dir, "images"));
    const out = join("public", "series", series, video);
    mkdirSync(out, { recursive: true });
    for (const [key, prefix] of Object.entries(map)) {
      const src = files.find((f) => f.startsWith(prefix) && /\.(png|jpe?g|webp)$/i.test(f));
      if (!src) {
        console.warn(`missing: ${video}/${key} (${prefix}*)`);
        missing++;
        continue;
      }
      execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", join(dir, "images", src), "-c:v", "libwebp", "-quality", "92", join(out, `${key}.webp`)]);
      done++;
    }
  }
}
console.log(`series images: ${done} converted${missing ? `, ${missing} missing` : ""}`);
process.exit(missing ? 1 : 0);
