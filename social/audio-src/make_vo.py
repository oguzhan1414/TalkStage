"""Mivo's voice lines via Cartesia, with the app's own Mivo voice.

Reads CARTESIA_API_KEY / CARTESIA_VOICE_ID from backend/.env (never printed).
Writes social/public/audio/vo/<lang>-<line>.wav. Re-run after editing LINES.
Run: python audio-src/make_vo.py
"""
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(__file__)
ENV = os.path.join(HERE, "..", "..", "backend", ".env")
OUT = os.path.join(HERE, "..", "public", "audio", "vo")

LINES = {
    "tr": {
        "fix": "Doğrusu: I agree. Harika!",
        "end": "Spekviya ile konuşarak öğren. Hemen indir!",
    },
    "en": {
        "fix": "Just say: I agree. Perfect!",
        "end": "Learn English by speaking. Get Spekvia!",
    },
}


def env():
    vals = {}
    with open(ENV, encoding="utf-8") as f:
        for line in f:
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                vals[k.strip()] = v.strip().strip('"').strip("'")
    return vals["CARTESIA_API_KEY"], vals["CARTESIA_VOICE_ID"]


def tts(key, voice, text, lang):
    body = {
        "model_id": "sonic-3.6",
        "transcript": text,
        "voice": {"mode": "id", "id": voice},
        "language": lang,
        "output_format": {"container": "wav", "encoding": "pcm_s16le", "sample_rate": 44100},
    }
    req = urllib.request.Request(
        "https://api.cartesia.ai/tts/bytes",
        data=json.dumps(body).encode(),
        headers={
            "Authorization": f"Bearer {key}",
            "Cartesia-Version": "2026-08-14",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def main():
    key, voice = env()
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:]
    for lang, lines in LINES.items():
        for name, text in lines.items():
            if only and f"{lang}-{name}" not in only:
                continue
            audio = tts(key, voice, text, lang)
            path = os.path.join(OUT, f"{lang}-{name}.wav")
            with open(path, "wb") as f:
                f.write(audio)
            print("wrote", f"{lang}-{name}.wav", len(audio), "bytes")


if __name__ == "__main__":
    main()
