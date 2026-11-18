// Loudness-normalises every rendered promo to -14 LUFS / -1 dBTP (the level
// Instagram, TikTok and YouTube play at) without touching the video stream.
// Two-pass loudnorm: measure, then apply with the measured values.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

// usage: node scripts/master.mjs [inDir] [outDir]   (default: out → out/final)
const OUT = process.argv[2] ?? "out";
const FINAL = process.argv[3] ?? join(OUT, "final");
mkdirSync(FINAL, { recursive: true });
const target = "I=-14:TP=-1:LRA=11";

for (const f of readdirSync(OUT).filter((n) => n.endsWith(".mp4"))) {
  const src = join(OUT, f);
  const { stderr } = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-i", src, "-af", `loudnorm=${target}:print_format=json`, "-f", "null", "-"],
    { encoding: "utf8" },
  );
  const m = /\{[\s\S]*?\}/.exec(stderr);
  const filter = m
    ? (() => {
        const j = JSON.parse(m[0]);
        return `loudnorm=${target}:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,alimiter=limit=0.89:level=false`;
      })()
    : `loudnorm=${target}`;
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", src, "-c:v", "copy", "-af", filter, "-ar", "48000", "-c:a", "aac", "-b:a", "192k", join(FINAL, f)]);
  console.log("mastered", f);
}
