"""Word start times for the trimmed VO lines, with a local Whisper model (no upload).
Needs faster-whisper installed outside the repo: pip install --target D:/tools/asr faster-whisper
Usage: python audio-src/asr_words.py <out.json> public/series/.../vo/1.wav ...
"""
import sys, json
sys.path.insert(0, "D:/tools/asr")
from faster_whisper import WhisperModel
import subprocess, numpy as np
def load(p):
    raw = subprocess.run(["ffmpeg","-loglevel","error","-i",p,"-ac","1","-ar","16000","-f","f32le","-"],capture_output=True,check=True).stdout
    return np.frombuffer(raw, np.float32).copy()
m = WhisperModel("small.en", device="cpu", compute_type="int8", download_root="D:/tools/hf")
out = {}
for p in sys.argv[2:]:
    segs, _ = m.transcribe(load(p), language="en", word_timestamps=True, beam_size=5, vad_filter=False)
    words = [(w.word.strip(), round(w.start, 2), round(w.end, 2)) for s in segs for w in s.words]
    out[p] = words
    print(p.split("/")[-1], words, flush=True)
json.dump(out, open(sys.argv[1], "w"), indent=1)
