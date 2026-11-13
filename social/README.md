# Spekvia motion videos (Remotion)

Standalone package (not an npm workspace, its own node_modules) so the app's React versions stay untouched.

```
npm install
npm run assets:sync     # copies Mivo, cast, screens, brand from landing/mobile into public/ (gitignored)
npm run studio          # live preview / scrubbing
npm run audio           # synthesises the sound effects + the music bed (Python: numpy, scipy)
npm run audio:vo        # Mivo's lines via Cartesia (key from backend/.env; wavs are committed)
npm run build:all       # render all four, then master to -14 LUFS -> out/final/*.mp4
```

## Sound (`audio-src/`, `src/promo/Soundtrack.tsx`)
Everything is made here, nothing is licensed from outside: `make_sfx.py` synthesises ~35 effects, `make_music.py` composes a 120 BPM bed on the video's beat grid (one beat = 15 frames, anchored on frame 260, so every cut lands on a beat), `make_vo.py` asks Cartesia for Mivo's two lines in the app's Mivo voice. `Soundtrack.tsx` places every effect on the frame of its animation and ducks the music under Mivo. If scene lengths change, update the section table at the top of `make_music.py` too. Upload `out/final/` files (mastered), not `out/`.

## Promo (30 s, `src/promo`)
- `Opening`: the learner's sentence stutters and freezes ("I… I am… agree?"), Mivo lands, the ice breaks, "am" is struck out, correction card, sun band wipe.
- `Rhythm`: four beats (listen / speak / fix / again), persistent phone + progress pills, colour field and word animation per beat, 3-frame screen flashes before each cut.
- `Steps`: mistakes fall into a pile, become an A1→C2 staircase and turn right; Mivo hops up; violet iris.
- `Ending`: wordmark, tagline, Google Play CTA, cast, waving Mivo.

Copy lives in `src/lib/copy.ts` (tr, en). Palette and fonts follow `landing/DESIGN.md` (`src/lib/theme.ts`). Compositions: `PromoVertical` 1080×1920 (Meta/Reels), `PromoWide` 1920×1080 (Play Store promo, uploaded to YouTube). 
