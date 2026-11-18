"""Original music beds for the ads (src/ad/*), composed against each ad's frames.

Same instruments as make_music.py. 120 BPM = one beat every 15 frames at 30 fps;
the grid is anchored on frame 0, so every cut in the ads lands on a beat. Each
ad is a list of sections (start frame, end frame, kind); keep them in sync with
the T tables in src/ad/*.tsx.
Run: python audio-src/make_music_ad.py   (writes public/audio/music-ad-<name>.wav)
"""
import os

import numpy as np

from dsp import SR, mix_at, reverb, t_axis, write_stereo
from make_music import CHORDS, HOOK, bass, clap, hat, kick, marimba, midi, pad, pluck, riser, tick

FPS = 30
BEAT = 15

PLANS = {
    # Ad 2 "Ezber var, konuşma yok" (AdMethod.tsx)
    "method": (
        675,
        [
            (0, 75, "tick"),
            (75, 195, "dull"),
            (195, 225, "hits"),
            (240, 285, "heartbeat"),
            (285, 330, "freeze"),
            (330, 585, "groove"),
            (585, 675, "end"),
        ],
    ),
    # Ad 3 "Hatayı bul" (AdMistake.tsx)
    "mistake": (
        540,
        [
            (0, 30, "tick"),
            (30, 105, "countdown"),
            (105, 345, "light"),
            (345, 435, "groove"),
            (435, 540, "end"),
        ],
    ),
    # Influencer TR 01 (src/influencer/InfluencerTr01.tsx): hook, demo, end
    "influencer-tr-01": (
        450,
        [
            (0, 105, "tick"),
            (105, 390, "light"),
            (390, 450, "end"),
        ],
    ),
    # Ad 4 "Sıra sende" (AdTurn.tsx)
    "turn": (
        540,
        [
            (0, 60, "tick"),
            (60, 150, "heartbeat"),
            (150, 165, "hits"),
            (165, 255, "light"),
            (255, 420, "groove"),
            (420, 540, "end"),
        ],
    ),
}


def fs(f):
    return f / FPS


def beats(a, b):
    return list(range(int(np.ceil(a / BEAT)) * BEAT, b, BEAT))


def build(name, total, plan):
    n = int(SR * fs(total)) + SR
    drums = np.zeros(n)
    music = np.zeros(n)
    kicks = []

    def put(buf, x, frame, gain=1.0, off=0.0):
        mix_at(buf, x, fs(frame) + off * 0.5, gain)

    def chord(f, start):
        bar = (f - start) // 60
        return CHORDS[bar % 4], HOOK[bar % 4]

    for a, b, kind in plan:
        if kind == "tick":  # tense clock + low pulse + rising plucks
            for i, bt in enumerate(beats(a, b)):
                put(drums, tick(2400 if i % 2 == 0 else 1800, 0.35), bt)
                put(drums, kick(0.35), bt)
                put(music, pluck(midi([52, 55, 59, 62, 64][i % 5]), 0.3, 0.4), bt)
        elif kind == "countdown":  # tick-tock, louder each beat, rising notes
            for i, bt in enumerate(beats(a, b)):
                put(drums, tick(2600 if i % 2 == 0 else 1900, 0.3 + 0.05 * i), bt)
                put(drums, kick(0.4 + 0.05 * i), bt)
                put(music, marimba(midi(64 + i), 0.18, 0.3), bt)
        elif kind == "dull":  # deliberately flat loop
            for bt in beats(a, b):
                put(drums, kick(0.7), bt)
                kicks.append(fs(bt))
                put(drums, tick(1500, 0.22), bt, off=0.5)
                if (bt // BEAT) % 2 == 1:
                    put(drums, clap(0.3), bt)
                put(music, marimba(midi(57), 0.16, 0.3), bt)
        elif kind == "hits":
            for bt in beats(a, b):
                put(drums, kick(1.2), bt)
                put(drums, clap(0.8), bt)
                put(music, bass(midi(33), 0.4, 0.6), bt)
        elif kind == "heartbeat":
            for bt in beats(a, b):
                put(drums, kick(0.45), bt)
                put(drums, kick(0.3), bt, off=0.35)
        elif kind == "freeze":
            t = t_axis(fs(b - a))
            drone = (np.sin(2 * np.pi * midi(84) * t) + 0.5 * np.sin(2 * np.pi * midi(91) * t)) * 0.06
            drone *= np.minimum(1, t / 0.2) * np.minimum(1, (t[-1] - t) / 0.1)
            put(music, drone, a)
            put(music, riser(fs(b - a - 15), 0.7), a + 15)
        elif kind in ("groove", "light"):
            full = kind == "groove"
            for bt in beats(a, b):
                idx = (bt - a) // BEAT
                (root, triad, arp), hook = chord(bt, a)
                bib = idx % 4
                put(drums, kick(1.0 if full else 0.75), bt)
                kicks.append(fs(bt))
                if bib in (1, 3):
                    put(drums, clap(0.6 if full else 0.4), bt)
                put(drums, hat(0.18), bt, off=0.5)
                if full:
                    put(drums, hat(0.1), bt, off=0.25)
                    put(drums, hat(0.1), bt, off=0.75)
                if bib == 0:
                    put(music, bass(midi(root), 0.45, 0.55), bt)
                    put(music, pad([midi(x) for x in triad], 2.0, 0.22 if full else 0.14), bt)
                if bib == 1:
                    put(music, bass(midi(root + 12 if full else root), 0.25, 0.4), bt, off=0.5)
                if bib == 2:
                    put(music, bass(midi(root), 0.3, 0.45), bt)
                for half in (0, 1):
                    put(music, marimba(midi(arp[(bib * 2 + half) % 4] + 12), 0.22 if full else 0.18), bt, off=half * 0.5)
                h = hook[bib]
                if full and h is not None:
                    put(music, pluck(midi(h), 0.35, 0.45), bt)
            if full:
                put(music, riser(fs(30), 0.6), b - 30)
        elif kind == "end":
            put(drums, kick(1.3), a)
            put(drums, clap(0.9), a)
            put(drums, hat(0.4, True), a)
            put(music, pad([midi(x) for x in (60, 64, 67, 72)], fs(total - a) - 0.1, 0.3), a)
            put(music, bass(midi(36), 1.2, 0.6), a)
            for k, note in enumerate([72, 76, 79, 84]):
                put(music, marimba(midi(note), 0.3, 1.0), a + k * 3)
            for bt in beats(a + 15, total - 15):
                put(drums, hat(0.12), bt, off=0.5)
            put(music, marimba(midi(84), 0.35, 1.5), total - 30)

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
    end_n = int(SR * fs(total))
    L, R = L[:end_n], R[:end_n]
    fade = np.ones(end_n)
    fade[-int(SR * 0.4) :] = np.linspace(1, 0, int(SR * 0.4))
    L *= fade
    R *= fade
    peak = max(np.max(np.abs(L)), np.max(np.abs(R)))
    L, R = np.tanh(L / peak * 1.3) * 0.85, np.tanh(R / peak * 1.3) * 0.85
    out = os.path.join(os.path.dirname(__file__), "..", "public", "audio", f"music-ad-{name}.wav")
    write_stereo(out, L, R)
    print("wrote", os.path.normpath(out), f"{end_n / SR:.2f}s")


if __name__ == "__main__":
    for name, (total, plan) in PLANS.items():
        build(name, total, plan)
