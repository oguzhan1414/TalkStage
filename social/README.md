# Spekvia motion videos (Remotion)

Standalone package (not an npm workspace, its own node_modules) so the app's React versions stay untouched.

```
npm install
npm run assets:sync     # copies Mivo, cast, screens, brand from landing/mobile into public/ (gitignored)
npm run studio          # live preview / scrubbing
npm run render:all      # out/spekvia-promo-{tr,en}-{9x16,16x9}.mp4
```

## Promo (30 s, `src/promo`)
- `Opening`: the learner's sentence stutters and freezes ("I… I am… agree?"), Mivo lands, the ice breaks, "am" is struck out, correction card, sun band wipe.
- `Rhythm`: four beats (listen / speak / fix / again), persistent phone + progress pills, colour field and word animation per beat, 3-frame screen flashes before each cut.
- `Steps`: mistakes fall into a pile, become an A1→C2 staircase and turn right; Mivo hops up; violet iris.
- `Ending`: wordmark, tagline, Google Play CTA, cast, waving Mivo.

Copy lives in `src/lib/copy.ts` (tr, en). Palette and fonts follow `landing/DESIGN.md` (`src/lib/theme.ts`). Compositions: `PromoVertical` 1080×1920 (Meta/Reels), `PromoWide` 1920×1080 (Play Store promo, uploaded to YouTube). No audio yet.
