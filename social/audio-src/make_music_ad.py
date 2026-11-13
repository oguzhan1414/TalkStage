"""Original music bed for the 22.5 s "method" ad (src/ad/AdMethod.tsx).

Same instruments as make_music.py, 120 BPM = one beat every 15 frames, grid
anchored on frame 0 so every cut lands on a beat. Sections (video frames):
    0–75     hook: tense clock tick, low pulse under the streak counter
    75–195   old methods: dull, mechanical loop (kick + tick, one flat note)
    195–225  "Ezber var. Konuşma yok.": two hits, then cut
    225–285  café: near silence, a nervous heartbeat
    285–330  freeze: icy drone, riser into the crack
    330–585  Spekvia: full groove C–G–Am–F (the four app screens, one bar each)
    585–675  end: hit, final chord, ring out
Keep in sync with src/ad/AdMethod.tsx (the T table).
Run: python audio-src/make_music_ad.py
"""
import os

import numpy as np

from dsp import SR, mix_at, reverb, t_axis, write_stereo
from make_music import CHORDS, HOOK, bass, clap, hat, kick, marimba, midi, pad, pluck, riser, tick

FPS = 30
TOTAL = 675
BEAT = 15


def fs(f):
    return f / FPS


def beats(a, b):
    return list(range(int(np.ceil(a / BEAT)) * BEAT, b, BEAT))


def main():
    n = int(SR * fs(TOTAL)) + SR
    drums = np.zeros(n)
    music = np.zeros(n)
    kicks = []

    def put(buf, x, frame, gain=1.0, off=0.0):
        mix_at(buf, x, fs(frame) + off * 0.5, gain)

    # hook: tick every beat, a low pulse, rising plucks with the counter
    for b in beats(0, 75):
        put(drums, tick(2400 if (b // BEAT) % 2 == 0 else 1800, 0.35), b)
        put(drums, kick(0.35), b)
    for f, note in [(0, 52), (15, 55), (30, 59), (45, 62)]:
        put(music, pluck(midi(note), 0.3, 0.4), f)

    # old methods: dull loop, deliberately flat
    for b in beats(75, 195):
        put(drums, kick(0.7), b)
        kicks.append(fs(b))
        put(drums, tick(1500, 0.22), b, off=0.5)
        if (b // BEAT) % 2 == 1:
            put(drums, clap(0.3), b)
        put(music, marimba(midi(57), 0.16, 0.3), b)
    # "Ezber var." / "Konuşma yok."
    for b in (195, 210):
        put(drums, kick(1.2), b)
        put(drums, clap(0.8), b)
        put(music, bass(midi(33), 0.4, 0.6), b)

    # café: heartbeat
    for b in beats(240, 285):
        put(drums, kick(0.45), b)
        put(drums, kick(0.3), b, off=0.35)
    # freeze: icy drone + riser into the crack
    t = t_axis(fs(330 - 285))
    drone = (np.sin(2 * np.pi * midi(84) * t) + 0.5 * np.sin(2 * np.pi * midi(91) * t)) * 0.06
    drone *= np.minimum(1, t / 0.2) * np.minimum(1, (t[-1] - t) / 0.1)
    put(music, drone, 285)
    put(music, riser(fs(330 - 300), 0.7), 300)

    # Spekvia: full groove, one chord per bar (4 beats = 60 frames), bars start at 330
    def chord(f):
        bar = (f - 330) // 60
        return CHORDS[bar % 4], HOOK[bar % 4]

    for b in beats(330, 585):
        idx = (b - 330) // BEAT
        (root, triad, arp), hook = chord(b)
        bib = idx % 4
        put(drums, kick(1.0), b)
        kicks.append(fs(b))
        if bib in (1, 3):
            put(drums, clap(0.6), b)
        put(drums, hat(0.18), b, off=0.5)
        put(drums, hat(0.1), b, off=0.25)
        put(drums, hat(0.1), b, off=0.75)
        if bib == 0:
            put(music, bass(midi(root), 0.45, 0.55), b)
            put(music, pad([midi(x) for x in triad], 2.0, 0.22), b)
        if bib == 1:
            put(music, bass(midi(root + 12), 0.25, 0.4), b, off=0.5)
        if bib == 2:
            put(music, bass(midi(root), 0.3, 0.45), b)
        for half in (0, 1):
            put(music, marimba(midi(arp[(bib * 2 + half) % 4] + 12), 0.22), b, off=half * 0.5)
        h = hook[bib]
        if h is not None:
            put(music, pluck(midi(h), 0.35, 0.45), b)
    put(music, riser(fs(585 - 555), 0.6), 555)

    # end
    E = 585
    put(drums, kick(1.3), E)
    put(drums, clap(0.9), E)
    put(drums, hat(0.4, True), E)
    put(music, pad([midi(x) for x in (60, 64, 67, 72)], fs(TOTAL - E) - 0.1, 0.3), E)
    put(music, bass(midi(36), 1.2, 0.6), E)
    for k, note in enumerate([72, 76, 79, 84]):
        put(music, marimba(midi(note), 0.3, 1.0), E + k * 3)
    for b in beats(E + 15, 660):
        put(drums, hat(0.12), b, off=0.5)
    put(music, marimba(midi(84), 0.35, 1.5), 645)

    # sidechain on kicks
    duck = np.ones(n)
    tt = np.arange(n) / SR
    for kt in kicks:
        i = int(kt * SR)
        m = min(n - i, int(SR * 0.3))
        duck[i : i + m] = np.minimum(duck[i : i + m], 1 - 0.45 * np.exp(-tt[:m] / 0.09))
    music *= duck
    music = reverb(music, 1.4, 0.22)[:n]
    drums = reverb(drums, 0.5, 0.08)[:n]
    d = int(SR * 0.012)
    L = drums + music
    R = drums + np.concatenate([np.zeros(d), music[:-d]])
    end_n = int(SR * fs(TOTAL))
    L, R = L[:end_n], R[:end_n]
    fade = np.ones(end_n)
    fade[-int(SR * 0.4) :] = np.linspace(1, 0, int(SR * 0.4))
    L *= fade
    R *= fade
    peak = max(np.max(np.abs(L)), np.max(np.abs(R)))
    L, R = np.tanh(L / peak * 1.3) * 0.85, np.tanh(R / peak * 1.3) * 0.85
    out = os.path.join(os.path.dirname(__file__), "..", "public", "audio", "music-ad.wav")
    write_stereo(out, L, R)
    print("wrote", os.path.normpath(out), f"{end_n / SR:.2f}s")


if __name__ == "__main__":
    main()
