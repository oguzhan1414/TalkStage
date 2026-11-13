"""Voice-over timing for the series videos.

For a series video folder with numbered lines (1.mp3, 2.mp3 …) and a lines.json
({"1": "Good morning!", …}; an entry may be {"file": "8", "text": …} when the
recording is numbered differently), writes public/series/<series>/<video>/vo/:
  N.wav            the line, trimmed of leading/trailing silence
  vo.json          per line: duration, per-frame loudness (30 fps, 0..1) and
                   word start frames. If words.json exists ({"1": [start s, …]},
                   from a local Whisper run on the trimmed N.wav files) those
                   are used; otherwise words are spread over the voiced region
                   by syllable weight (rough).
Usage: python audio-src/vo_envelope.py series/a-day-with-mivo/video-01
"""
import json
import os
import re
import subprocess
import sys

import numpy as np

SR = 48000
FPS = 30
src = sys.argv[1]
series, video = src.replace("\\", "/").split("/")[-2:]
out = os.path.join("public", "series", series, video, "vo")
os.makedirs(out, exist_ok=True)
lines = json.load(open(os.path.join(src, "lines.json"), encoding="utf-8"))


def load(path):
    raw = subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def syllables(word):
    w = re.sub(r"[^a-z]", "", word.lower())
    n = len(re.findall(r"[aeiouy]+", w))
    if w.endswith("e") and n > 1:
        n -= 1
    return max(1, n)


known = {}
if os.path.exists(os.path.join(src, "words.json")):
    known = json.load(open(os.path.join(src, "words.json"), encoding="utf-8"))

result = {}
for key, entry in lines.items():
    fname, text = (entry["file"], entry["text"]) if isinstance(entry, dict) else (key, entry)
    x = load(os.path.join(src, f"{fname}.mp3"))
    hop = SR // 100  # 10 ms
    rms = np.sqrt(np.convolve(x**2, np.ones(hop) / hop, mode="same"))[::hop]
    thr = max(rms.max() * 0.06, 1e-4)
    voiced = np.where(rms > thr)[0]
    a = max(0, voiced[0] - 4)
    b = min(len(rms), voiced[-1] + 8)
    y = x[a * hop : b * hop]
    fade = int(SR * 0.01)
    y[:fade] *= np.linspace(0, 1, fade)
    y[-fade:] *= np.linspace(1, 0, fade)
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", os.path.join(out, f"{key}.wav")],
        input=y.astype(np.float32).tobytes(),
        check=True,
    )
    # per-frame loudness for the mouth
    spf = SR // FPS
    nf = int(np.ceil(len(y) / spf))
    env = np.array([np.sqrt(np.mean(y[i * spf : (i + 1) * spf] ** 2)) if len(y[i * spf : (i + 1) * spf]) else 0 for i in range(nf)])
    env = np.clip(env / (np.percentile(env, 95) + 1e-9), 0, 1)
    # word starts: spread by syllables, then snap to the quietest 10 ms within ±60 ms
    r = rms[a:b]
    words = text.split()
    wts = np.array([syllables(w) for w in words], dtype=float)
    starts = np.concatenate([[0], np.cumsum(wts)[:-1]]) / wts.sum()
    vs, ve = 4, len(r) - 8
    frames = []
    for i, s in enumerate(starts):
        t = vs + s * (ve - vs)
        if i > 0:
            lo, hi = int(max(vs, t - 6)), int(min(ve, t + 6))
            if hi > lo:
                t = lo + int(np.argmin(r[lo:hi]))
        frames.append(round(t / 100 * FPS))
    if key in known and len(known[key]) == len(words):
        frames = [round(t * FPS) + (1 if i == 0 else 0) for i, t in enumerate(known[key])]
    result[key] = {
        "text": text,
        "frames": nf,
        "env": [round(float(v), 3) for v in env],
        "words": [{"w": w, "f": f} for w, f in zip(words, frames)],
    }
    print(key, f"{len(y) / SR:.2f}s", text, [w["f"] for w in result[key]["words"]])

json.dump(result, open(os.path.join(out, "vo.json"), "w", encoding="utf-8"), ensure_ascii=False)
