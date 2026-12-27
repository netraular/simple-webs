"""Generate one MP3 per story with voicekit (Breeze, local GPU). Only new or changed stories are rebuilt.

Run: python3 data-src/experiencias-grupo/build-audio.py [story id ...]
VOICEKIT_DIR overrides the voicekit checkout (default ~/Scripts/voicekit).
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

sys.path.insert(0, os.environ.get("VOICEKIT_DIR", str(Path.home() / "Scripts/voicekit")))
from voicekit import speak

VOICE = "breeze-en-1895"
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "pages/data/experiencias-grupo"
HASHES = Path(__file__).with_name("audio-hashes.json")

page = (ROOT / "pages/experiencias-grupo.html").read_text()
data = re.search(r'<script type="application/json" id="data">(.*?)</script>', page, re.S)
titles = {story["id"]: story["title"] for story in json.loads(data[1])}
texts = json.loads((OUT / "stories.json").read_text())
if titles.keys() != texts.keys():
    raise SystemExit(f"Page and stories.json differ: {sorted(titles.keys() ^ texts.keys())}")

hashes = json.loads(HASHES.read_text()) if HASHES.exists() else {}
only = set(sys.argv[1:])

for number, (story, text) in enumerate(texts.items(), 1):
    if only and story not in only:
        continue
    paragraphs = [titles[story].replace(" · ", ". ") + ".", *text.split("\n")]
    digest = hashlib.sha256("\n".join([VOICE, *paragraphs]).encode()).hexdigest()[:16]
    target = OUT / f"{story}.mp3"
    if hashes.get(story) == digest and target.exists():
        continue
    partial = target.with_suffix(".tmp")
    with tempfile.TemporaryDirectory() as folder:
        source = speak("\n\n".join(paragraphs), Path(folder) / "story.wav", language="en", engine="breeze", seed=1895)
        with wave.open(str(source)) as audio:
            seconds = audio.getnframes() / audio.getframerate()
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(source), "-ac", "1", "-b:a", "48k", "-f", "mp3", str(partial)],
            check=True)
    partial.replace(target)
    hashes[story] = digest
    HASHES.write_text(json.dumps(hashes, indent=1) + "\n")
    words = len(" ".join(paragraphs).split())
    print(f"{number}/{len(texts)} {story} {seconds:.0f}s {words / seconds * 60:.0f} wpm", flush=True)

# The page shows the player only for rows marked with "audio":true.
PAGE = ROOT / "pages/experiencias-grupo.html"
lines = PAGE.read_text().split("\n")
for index, line in enumerate(lines):
    row = re.match(r'\{"id":"(\w+)",.*\}(?=,?$)', line)
    if row and '"audio":true' not in line and (OUT / f"{row[1]}.mp3").exists():
        lines[index] = f'{row[0][:-1]},"audio":true}}{line[row.end():]}'
PAGE.write_text("\n".join(lines))
