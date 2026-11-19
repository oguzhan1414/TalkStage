// Loudness-normalises every rendered promo to -14 LUFS / -1 dBTP (the level
// Instagram, TikTok and YouTube play at) without touching the video stream.
// Two-pass loudnorm: measure, then apply with the measured values.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

// usage: node scripts/master.mjs [inDir] [outDir]   (default: out → out/final)
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const OUT = args[0] ?? "out";
const FINAL = args[1] ?? join(OUT, "final");
mkdirSync(FINAL, { recursive: true });
const target = "I=-14:TP=-1:LRA=11";
// --peak: level by the loudest moment instead of loudness (mostly quiet edits like the Zeynep
// vlog, where -14 LUFS would blow the ticks and app sounds up): peak to -1.5 dBFS, at most +10 dB.
const PEAK = process.argv.includes("--peak");

for (const f of readdirSync(OUT).filter((n) => n.endsWith(".mp4"))) {
  const src = join(OUT, f);
  if (PEAK) {
    const r = spawnSync("ffmpeg", ["-hide_banner", "-i", src, "-vn", "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
    const max = parseFloat(/max_volume: (-?[0-9.]+)/.exec(r.stderr)?.[1] ?? "0");
    const gain = Math.min(10, -1.5 - max);
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", src, "-c:v", "copy", "-af", `volume=${gain.toFixed(2)}dB,alimiter=limit=0.89:level=false`, "-ar", "48000", "-c:a", "aac", "-b:a", "192k", join(FINAL, f)]);
    console.log("mastered (peak)", f, `${gain.toFixed(1)} dB`);
    continue;
  }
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
