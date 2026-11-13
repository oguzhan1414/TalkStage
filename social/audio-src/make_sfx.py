"""Synthesises every sound effect of the promo into social/public/audio/sfx.

All sounds are generated here (no third-party samples), so there is nothing to
license. Run: python audio-src/make_sfx.py
"""
import os

import numpy as np

from dsp import SR, bp, env_ad, hp, lp, moving_bp, noise, pad, reverb, rng, sweep_sine, t_axis, write

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "audio", "sfx")
os.makedirs(OUT, exist_ok=True)


def pop(f=620, dur=0.12, up=1.9):
    s = sweep_sine(f, f * up, dur) * env_ad(int(SR * dur), 0.002, 0.035)
    click = hp(noise(0.006), 3000) * 0.25
    return pad(np.concatenate([click, np.zeros(0)]), dur) + s


def tick(f=1800):
    d = 0.03
    return np.sin(2 * np.pi * f * t_axis(d)) * env_ad(int(SR * d), 0.0005, 0.006)


def whoosh(dur=0.45, f0=300, f1=4000, peak_at=0.6):
    n = noise(dur)
    centers = np.geomspace(f0, f1, 64)
    y = moving_bp(n, centers, q=1.2)
    t = np.linspace(0, 1, len(y))
    shape = np.where(t < peak_at, (t / peak_at) ** 2, ((1 - t) / (1 - peak_at)) ** 1.5)
    return y * shape


def swipe(dur=0.2):
    # marker on paper: bright noise with a little pitch rise and grain
    y = moving_bp(noise(dur), np.geomspace(2500, 5500, 32), q=2.5)
    grain = 1 + 0.5 * np.sign(np.sin(2 * np.pi * 70 * t_axis(dur)))
    t = np.linspace(0, 1, len(y))
    return y * grain * np.sin(np.pi * t) ** 0.6


def freeze(dur=1.1):
    t = t_axis(dur)
    y = np.zeros_like(t)
    for k in range(14):
        f = rng.uniform(2200, 7000)
        start = rng.uniform(0, 0.5)
        e = np.exp(-np.maximum(t - start, 0) / rng.uniform(0.08, 0.3)) * (t >= start)
        y += np.sin(2 * np.pi * f * t) * e * rng.uniform(0.2, 0.6)
    wind = moving_bp(noise(dur), np.geomspace(6000, 1200, 40), q=3) * np.exp(-t / 0.5) * 1.5
    glide = sweep_sine(1600, 400, dur) * np.exp(-t / 0.25) * 0.3
    return reverb(y + wind + glide, 1.0, 0.35)[: int(SR * (dur + 0.4))]


def crack():
    out = np.zeros(int(SR * 0.35))
    for at, g in [(0.0, 1.0), (0.045, 0.7), (0.08, 0.5), (0.13, 0.3)]:
        b = lp(hp(noise(0.012), 900), 6000) * env_ad(int(SR * 0.012), 0.0003, 0.003) * g
        i = int(at * SR)
        out[i : i + len(b)] += b
    body = np.sin(2 * np.pi * 140 * t_axis(0.35)) * env_ad(int(SR * 0.35), 0.001, 0.05) * 0.4
    return out + body


def shatter(dur=0.9):
    t = t_axis(dur)
    burst = hp(noise(dur), 1800) * np.exp(-t / 0.09)
    tink = np.zeros_like(t)
    for _ in range(45):
        f = rng.uniform(2800, 9000)
        s = rng.uniform(0, 0.55) ** 1.6
        e = np.exp(-np.maximum(t - s, 0) / rng.uniform(0.02, 0.09)) * (t >= s)
        tink += np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * e * rng.uniform(0.15, 0.5)
    thump = np.sin(2 * np.pi * 70 * t) * np.exp(-t / 0.06) * 0.8
    return reverb(burst + tink + thump, 0.9, 0.25)[: int(SR * (dur + 0.3))]


def land(f0=110):
    d = 0.3
    thump = sweep_sine(f0, 45, d) * env_ad(int(SR * d), 0.001, 0.07)
    boing_t = t_axis(0.45)
    vib = 1 + 0.08 * np.sin(2 * np.pi * 14 * boing_t) * np.exp(-boing_t / 0.2)
    f = 260 * np.geomspace(1, 1.7, len(boing_t)) * vib
    boing = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-boing_t / 0.12) * 0.35
    return pad(thump, 0.45) + boing


def ding(f=1318.5, dur=1.4, bright=1.0):
    t = t_axis(dur)
    y = (
        np.sin(2 * np.pi * f * t) * np.exp(-t / 0.5)
        + 0.45 * bright * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.18)
        + 0.2 * bright * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.07)
    )
    return y * env_ad(len(t), 0.001, 10)


def zip_(dur=0.14):
    t = t_axis(dur)
    f = np.geomspace(250, 1700, len(t))
    saw = 2 * ((np.cumsum(f) / SR) % 1) - 1
    return lp(saw, 4000) * np.sin(np.pi * t / dur) * 0.6


def hit():
    d = 0.6
    t = t_axis(d)
    kick = sweep_sine(160, 42, d) * np.exp(-t / 0.13)
    clap = np.zeros_like(t)
    for at in (0.0, 0.011, 0.022):
        i = int(at * SR)
        m = len(t) - i
        c = bp(rng.standard_normal(m), 900, 3500) * np.exp(-t[:m] / (0.012 if at < 0.02 else 0.12))
        clap[i:] += c[: len(t) - i]
    crash = hp(noise(d), 5000) * np.exp(-t / 0.25) * 0.25
    return reverb(kick * 1.0 + clap * 0.55 + crash, 0.8, 0.15)[: int(SR * 0.9)]


def shutter():
    a = hp(noise(0.01), 2500) * env_ad(int(SR * 0.01), 0.0002, 0.002)
    b = hp(noise(0.02), 1500) * env_ad(int(SR * 0.02), 0.0002, 0.005) * 0.7
    return np.concatenate([a, np.zeros(int(SR * 0.03)), b])


def flip():
    d = 0.12
    y = moving_bp(noise(d), np.geomspace(900, 3500, 12), q=2)
    return y * np.sin(np.pi * np.linspace(0, 1, len(y))) ** 2


def clack(f=820):
    d = 0.09
    t = t_axis(d)
    y = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.3 * t)) * np.exp(-t / 0.018)
    y += hp(noise(d), 2000) * np.exp(-t / 0.004) * 0.6
    return y


def hop(f=420):
    d = 0.18
    s = sweep_sine(f, f * 1.9, d) * env_ad(int(SR * d), 0.002, 0.06)
    return s


def tada():
    notes = [523.25, 659.25, 783.99, 1046.5]
    out = np.zeros(int(SR * 1.6))
    for k, f in enumerate(notes):
        d = ding(f * 2, 1.1, 0.7) * 0.5
        i = int(k * 0.06 * SR)
        out[i : i + len(d)] += d[: len(out) - i]
    sparkle = np.zeros_like(out)
    t = np.arange(len(out)) / SR
    for _ in range(25):
        s = rng.uniform(0.15, 0.8)
        f = rng.uniform(4000, 9000)
        sparkle += np.sin(2 * np.pi * f * t) * np.exp(-np.maximum(t - s, 0) / 0.04) * (t >= s) * 0.15
    return reverb(out + sparkle, 1.0, 0.3)[: int(SR * 1.9)]


def confetti():
    out = np.zeros(int(SR * 0.8))
    for _ in range(14):
        p = pop(rng.uniform(500, 1400), 0.08, rng.uniform(1.4, 2.4)) * rng.uniform(0.3, 0.8)
        i = int(rng.uniform(0, 0.35) * SR)
        out[i : i + len(p)] += p[: len(out) - i]
    return reverb(out, 0.6, 0.2)


def type_key(f=1100):
    # soft typewriter-ish key: click + muted body
    d = 0.06
    t = t_axis(d)
    return hp(noise(d), 1200) * np.exp(-t / 0.006) * 0.8 + np.sin(2 * np.pi * f * t) * np.exp(-t / 0.012) * 0.4


# ---- everyday sounds for "A Day with Mivo"
def alarm(dur=1.6):
    # bell alarm clock: clapper hits two bells ~16 times a second
    t = t_axis(dur)
    out = np.zeros_like(t)
    period = 1 / 16
    k = 0
    while k * period < dur:
        f = 2350 if k % 2 == 0 else 2650
        s = t_axis(0.12)
        hitn = (np.sin(2 * np.pi * f * s) + 0.5 * np.sin(2 * np.pi * f * 2.7 * s)) * np.exp(-s / 0.03)
        i = int(k * period * SR)
        out[i : i + len(hitn)] += hitn[: len(out) - i]
        k += 1
    rattle = bp(noise(dur), 3000, 7000) * 0.15
    return (out + rattle) * np.minimum(1, (dur - t) / 0.05)


def water(dur=1.4):
    t = t_axis(dur)
    y = bp(noise(dur), 400, 6000) * (0.7 + 0.3 * np.sin(2 * np.pi * 7 * t) * np.sin(2 * np.pi * 3.1 * t))
    gurgle = np.zeros_like(t)
    for _ in range(18):
        s = rng.uniform(0, dur - 0.1)
        f0 = rng.uniform(500, 1400)
        seg = sweep_sine(f0, f0 * 1.6, 0.05) * np.exp(-t_axis(0.05) / 0.015)
        i = int(s * SR)
        gurgle[i : i + len(seg)] += seg * 0.3
    env = np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.2)
    return (y * 0.5 + gurgle) * env


def bubbles(dur=1.2, n=22):
    out = np.zeros(int(SR * dur))
    for _ in range(n):
        f = rng.uniform(900, 2600)
        p = sweep_sine(f, f * rng.uniform(1.5, 2.4), 0.04) * env_ad(int(SR * 0.04), 0.001, 0.012)
        i = int(rng.uniform(0, dur - 0.05) * SR)
        out[i : i + len(p)] += p * rng.uniform(0.3, 0.8)
    return out


def scrub(dur=1.6, rate=7.0):
    # toothbrush: band-passed noise in quick strokes
    t = t_axis(dur)
    y = bp(noise(dur), 2500, 9000)
    strokes = np.abs(np.sin(np.pi * rate * t)) ** 2
    return y * strokes * np.minimum(1, (dur - t) / 0.1)


def spit():
    d = 0.35
    t = t_axis(d)
    burst = bp(noise(d), 600, 5000) * np.exp(-t / 0.06)
    lip = sweep_sine(220, 90, d) * np.exp(-t / 0.04) * 0.6
    return burst + lip


def vibrate(dur=0.9):
    t = t_axis(dur)
    buzz = np.sign(np.sin(2 * np.pi * 160 * t)) * 0.5 + np.sin(2 * np.pi * 160 * t)
    gate = ((t % 0.45) < 0.3).astype(float)
    return lp(buzz, 900) * gate * 0.8


def notify():
    a = ding(1568, 0.6, 0.5) * 0.7
    b = ding(2093, 0.8, 0.5) * 0.7
    out = np.zeros(int(SR * 0.95))
    out[: len(a)] += a[: len(out)]
    i = int(0.11 * SR)
    out[i : i + len(b)] += b[: len(out) - i]
    return out


def slide_up(dur=0.45):
    t = t_axis(dur)
    f = np.geomspace(300, 1400, len(t))
    vib = 1 + 0.03 * np.sin(2 * np.pi * 9 * t)
    return np.sin(2 * np.pi * np.cumsum(f * vib) / SR) * np.sin(np.pi * t / dur) * 0.6


def slide_down(dur=0.6):
    t = t_axis(dur)
    f = np.geomspace(900, 200, len(t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / dur) * 0.6


def squeak():
    d = 0.25
    t = t_axis(d)
    f = 2200 + 400 * np.sin(2 * np.pi * 12 * t)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) * 0.4


def duvet():
    d = 0.5
    t = t_axis(d)
    return lp(noise(d), 2500) * np.sin(np.pi * t / d) ** 1.5 * 0.7


SFX = {
    "alarm": alarm(),
    "water": water(),
    "bubbles": bubbles(),
    "scrub": scrub(),
    "spit": spit(),
    "vibrate": vibrate(),
    "notify": notify(),
    "slide_up": slide_up(),
    "slide_down": slide_down(),
    "squeak": squeak(),
    "duvet": duvet(),
    "pop": pop(),
    "pop_low": pop(380, 0.14, 1.6),
    "pop_high": pop(900, 0.1, 2.0),
    "tick": tick(),
    "key1": type_key(1000),
    "key2": type_key(1250),
    "whoosh": whoosh(0.45),
    "whoosh_short": whoosh(0.25, 500, 5000, 0.5),
    "whoosh_big": whoosh(0.8, 150, 3500, 0.75),
    "whoosh_down": whoosh(0.4, 4000, 300, 0.4),
    "swipe": swipe(),
    "freeze": freeze(),
    "crack": crack(),
    "shatter": shatter(),
    "land": land(),
    "ding": ding(),
    "ding_low": ding(987.77),
    "zip": zip_(),
    "hit": hit(),
    "shutter": shutter(),
    "flip": flip(),
    "tada": tada(),
    "confetti": confetti(),
}
for i in range(6):
    SFX[f"clack{i}"] = clack(700 + i * 70)
    SFX[f"hop{i}"] = hop(380 * (2 ** (i * 2 / 12)))

for name, x in SFX.items():
    write(os.path.join(OUT, f"{name}.wav"), x, 0.85)
print(f"wrote {len(SFX)} sfx to {os.path.normpath(OUT)}")
