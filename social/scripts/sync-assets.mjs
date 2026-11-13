// Copies the brand artwork the videos use from the landing and mobile apps into
// social/public. Copies, not links: the repo must never hold junctions.
import { cpSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..", "..");
const pub = resolve(here, "..", "public");

const landing = join(root, "landing", "public", "assets");
const mobile = join(root, "mobile", "assets", "images");

const copies = [
  // Mivo poses (transparent WebP)
  ...["idle", "thinking", "success", "speaking", "listening", "invite", "guide", "wave", "pro", "bust"].map(
    (p) => [join(landing, "mivo", `${p}.webp`), `mivo/${p}.webp`],
  ),
  // Story cast
  ...["maya", "leo", "rosa", "tom", "patel", "ana"].map((c) => [join(mobile, "cast", `${c}.webp`), `cast/${c}.webp`]),
  [join(landing, "cast", "lineup.webp"), "cast/lineup.webp"],
  // Real app captures (Turkish UI)
  ...["talk", "mistakes", "scenes", "rooms", "pronounce", "today", "words", "library"].map((s) => [
    join(landing, "screens", `${s}.webp`),
    `screens/tr/${s}.webp`,
  ]),
  // Localized marketing screens
  ...["en", "es", "pt", "de"].flatMap((l) =>
    ["talk", "mistakes", "today", "words"].map((s) => [
      join(landing, "screens", "marketing", l, `${s}.webp`),
      `screens/${l}/mk-${s}.webp`,
    ]),
  ),
  ...["talk", "mistakes", "today", "words"].map((s) => [
    join(landing, "screens", "marketing", `${s}.webp`),
    `screens/tr/mk-${s}.webp`,
  ]),
  // Brand
  [join(root, "brand", "spekvia-wordmark-white.png"), "brand/wordmark-white.png"],
  [join(root, "brand", "spekvia-wordmark.png"), "brand/wordmark.png"],
  [join(root, "brand", "spekvia-app-icon-1024.png"), "brand/app-icon.png"],
];

let missing = 0;
for (const [from, to] of copies) {
  if (!existsSync(from)) {
    console.warn(`missing: ${from}`);
    missing++;
    continue;
  }
  const dest = join(pub, to);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(from, dest);
}
console.log(`synced ${copies.length - missing} files into social/public${missing ? `, ${missing} missing` : ""}`);
process.exit(missing ? 1 : 0);
