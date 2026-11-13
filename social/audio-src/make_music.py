"""Original music bed for the 30 s promo, composed against the video's frames.

120 BPM = one beat every 15 frames at 30 fps. The beat grid is anchored on
frame 260 (start of the rhythm section), so every scene cut lands on a beat.
Sections (video frames):
    0–64     hook: nervous clock tick + hesitant plucks
    64–120   freeze: near silence, icy drone
    120–140  fill after the ice shatters
    140–260  light groove (2 bars)
    260–620  full groove (6 bars, the four verbs)
    620–740  steps: groove, rising melody
    740–785  riser + snare roll as Mivo climbs
    785–910  end hit, final chords, ring out
Keep these in sync with src/promo (OPENING 260, RHYTHM 360, STEPS 166, ENDING 124).
Run: python audio-src/make_music.py
"""
import os

import numpy as np

from dsp import SR, bp, hp, lp, mix_at, noise, reverb, rng, sweep_sine, t_axis, write_stereo

FPS = 30
TOTAL_FRAMES = 910
BEAT_F = 15
ANCHOR = 260


def fs(frame):
    return frame / FPS


def beats(start_f, end_f):
    """Grid beat frames within [start, end)."""
    k0 = int(np.ceil((start_f - ANCHOR) / BEAT_F))
    out = []
    k = k0
    while ANCHOR + k * BEAT_F < end_f:
        out.append(ANCHOR + k * BEAT_F)
        k += 1
    return out


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


# ---------------------------------------------------------------- instruments
def kick(g=1.0):
    d = 0.35
    t = t_axis(d)
    return sweep_sine(150, 45, d) * np.exp(-t / 0.11) * g + hp(noise(d), 3000) * np.exp(-t / 0.003) * 0.2 * g


def clap(g=1.0):
    d = 0.3
    t = t_axis(d)
    out = np.zeros_like(t)
    for at in (0.0, 0.01, 0.021):
        i = int(at * SR)
        m = len(t) - i
        out[i:] += bp(rng.standard_normal(m), 1000, 4000) * np.exp(-t[:m] / (0.01 if at < 0.02 else 0.09))
    return out * g


def hat(g=0.3, open_=False):
    d = 0.18 if open_ else 0.05
    t = t_axis(d)
    return hp(noise(d), 7000) * np.exp(-t / (0.06 if open_ else 0.012)) * g


def tick(f=2200, g=0.25):
    d = 0.04
    t = t_axis(d)
    return np.sin(2 * np.pi * f * t) * np.exp(-t / 0.007) * g


def marimba(f, g=0.5, dur=0.6):
    t = t_axis(dur)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.22) + 0.25 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t / 0.03)
    return y * np.minimum(1, t / 0.002) * g


def pluck(f, g=0.4, dur=0.5):
    # Karplus-Strong
    n = int(SR * dur)
    p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p)
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = 0.5 * (buf[i % p] + buf[(i + 1) % p]) * 0.996
    return lp(out, 6000) * g


def saw(f, t):
    return 2 * ((f * t) % 1) - 1


def pad(freqs, dur, g=0.18):
    t = t_axis(dur)
    y = np.zeros_like(t)
    for f in freqs:
        for det in (-0.006, 0, 0.006):
            y += saw(f * (1 + det), t + rng.uniform(0, 1))
    y = lp(y, 1800)
    a = np.minimum(1, t / 0.08)
    r = np.minimum(1, (dur - t) / 0.15)
    return y * a * np.clip(r, 0, 1) * g / len(freqs)


def bass(f, dur, g=0.5):
    t = t_axis(dur)
    sq = np.sign(np.sin(2 * np.pi * f * t))
    y = np.sin(2 * np.pi * f * t) + 0.3 * lp(sq, 500)
    return y * np.exp(-t / 0.35) * np.minimum(1, t / 0.004) * g


def riser(dur, g=0.4):
    t = t_axis(dur)
    from dsp import moving_bp

    y = moving_bp(noise(dur), np.geomspace(400, 8000, 60), q=2)
    return y * (t / dur) ** 2 * g


# ---------------------------------------------------------------- harmony
# C – G – Am – F, one chord per bar (4 beats = 60 frames)
CHORDS = [
    (48, [60, 64, 67], [64, 67, 72, 67]),  # C
    (43, [59, 62, 67], [62, 67, 71, 67]),  # G
    (45, [60, 64, 69], [60, 64, 69, 64]),  # Am
    (41, [60, 65, 69], [60, 65, 69, 65]),  # F
]
HOOK = [  # lead (quarter notes) per chord, None = rest
    [76, None, 74, 72],
    [74, None, 71, 67],
    [72, None, 76, 81],
    [81, 79, 77, 76],
]


def chord_for(frame):
    bar = int(np.floor((frame - ANCHOR) / (BEAT_F * 4)))
    return CHORDS[bar % 4], HOOK[bar % 4]


def main():
    n = int(SR * fs(TOTAL_FRAMES)) + SR
    L = np.zeros(n)
    R = np.zeros(n)
    drums = np.zeros(n)
    music = np.zeros(n)
    kick_times = []

    def put(buf, x, frame, gain=1.0, offset_beats=0.0):
        mix_at(buf, x, fs(frame) + offset_beats * 0.5, gain)

    # --- hook: clock + hesitant plucks
    for b in beats(0, 64):
        put(drums, tick(2400 if (b - ANCHOR) // BEAT_F % 2 == 0 else 1800, 0.35), b)
    for frame, note in [(20, 64), (35, 62), (50, 60)]:
        put(music, marimba(midi(note), 0.35), frame)

    # --- freeze: icy drone
    t = t_axis(fs(120 - 64))
    drone = (np.sin(2 * np.pi * midi(84) * t) + 0.5 * np.sin(2 * np.pi * midi(91) * t)) * 0.05
    drone *= np.minimum(1, t / 0.3) * np.minimum(1, (t[-1] - t) / 0.2)
    put(music, drone, 64)

    # --- fill 120–140
    for k, b in enumerate([125, 130, 135]):
        put(drums, clap(0.25 + 0.1 * k), b)
    put(music, riser(fs(140 - 118), 0.25), 118)

    # --- grooves
    def groove(a, b, full):
        for bt in beats(a, b):
            idx = (bt - ANCHOR) // BEAT_F
            (root, triad, arp), hook = chord_for(bt)
            beat_in_bar = idx % 4
            put(drums, kick(1.0), bt)
            kick_times.append(fs(bt))
            if beat_in_bar in (1, 3):
                put(drums, clap(0.6 if full else 0.4), bt)
            put(drums, hat(0.18), bt, offset_beats=0.5)
            if full:
                put(drums, hat(0.1), bt, offset_beats=0.25)
                put(drums, hat(0.1), bt, offset_beats=0.75)
            # bass on 1 and the "and" of 2
            if beat_in_bar == 0:
                put(music, bass(midi(root), 0.45, 0.55), bt)
                put(music, pad([midi(x) for x in triad], 2.0, 0.22 if full else 0.14), bt)
            if beat_in_bar == 1:
                put(music, bass(midi(root + 12 if full else root), 0.25, 0.4), bt, offset_beats=0.5)
            if beat_in_bar == 2:
                put(music, bass(midi(root), 0.3, 0.45), bt)
            # marimba arpeggio in 8ths
            for half in (0, 1):
                note = arp[(beat_in_bar * 2 + half) % 4]
                put(music, marimba(midi(note + 12), 0.22 if full else 0.18), bt, offset_beats=half * 0.5)
            if full:
                h = hook[beat_in_bar]
                if h is not None:
                    put(music, pluck(midi(h), 0.35, 0.45), bt)

    groove(140, 260, False)
    groove(260, 620, True)
    groove(620, 740, True)

    # --- riser + snare roll while Mivo climbs
    put(music, riser(fs(785 - 740), 0.9), 740)
    roll = beats(740, 785)
    for bt in roll:
        for q in range(4):
            g = 0.45 + 0.55 * ((bt - 740) / 45 + q / 12)
            put(drums, clap(g), bt, offset_beats=q * 0.25)
    for bt in roll:
        put(music, marimba(midi(72 + 2 * ((bt - 740) // 15)), 0.25), bt)

    # --- end: big hit + final chords
    END = 785
    put(drums, kick(1.3), END)
    put(drums, clap(0.9), END)
    put(drums, hat(0.4, True), END)
    put(music, pad([midi(x) for x in (60, 64, 67, 72)], fs(TOTAL_FRAMES - END) - 0.1, 0.3), END)
    put(music, bass(midi(36), 1.2, 0.6), END)
    for k, note in enumerate([72, 76, 79, 84]):
        put(music, marimba(midi(note), 0.3, 1.0), END + k * 3)
    # light outro groove
    for bt in beats(END + 15, 880):
        put(drums, hat(0.12), bt, offset_beats=0.5)
        if (bt - ANCHOR) // BEAT_F % 2 == 0:
            put(drums, kick(0.6), bt)
            kick_times.append(fs(bt))
    put(music, marimba(midi(84), 0.35, 1.5), 880)
    put(drums, kick(0.9), 880)

    # sidechain the music on kicks
    duck = np.ones(n)
    tt = np.arange(n) / SR
    for kt in kick_times:
        i = int(kt * SR)
        m = min(n - i, int(SR * 0.3))
        duck[i : i + m] = np.minimum(duck[i : i + m], 1 - 0.45 * np.exp(-tt[:m] / 0.09))
    music *= duck

    music = reverb(music, 1.4, 0.22)[:n]
    drums = reverb(drums, 0.5, 0.08)[:n]

    # light stereo: marimba/pad wide via tiny delay, drums centre
    d = int(SR * 0.012)
    L = drums + music
    R = drums + np.concatenate([np.zeros(d), music[:-d]])

    # fade tail and master
    end_n = int(SR * fs(TOTAL_FRAMES))
    L, R = L[:end_n], R[:end_n]
    fade = np.ones(end_n)
    fade[-int(SR * 0.4) :] = np.linspace(1, 0, int(SR * 0.4))
    L *= fade
    R *= fade
    peak = max(np.max(np.abs(L)), np.max(np.abs(R)))
    L, R = np.tanh(L / peak * 1.3) * 0.85, np.tanh(R / peak * 1.3) * 0.85

    out = os.path.join(os.path.dirname(__file__), "..", "public", "audio", "music.wav")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    write_stereo(out, L, R)
    print("wrote", os.path.normpath(out), f"{end_n / SR:.2f}s")


if __name__ == "__main__":
    main()
