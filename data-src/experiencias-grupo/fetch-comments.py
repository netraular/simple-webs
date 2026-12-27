"""Download the comment tree of every story from Arctic Shift into _work/comments (git-ignored).

Run: python3 data-src/experiencias-grupo/fetch-comments.py
Stories already downloaded are skipped. Stops at the first error.
"""
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

API = "https://arctic-shift.photon-reddit.com/api/comments/tree?limit=200&link_id="
ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).with_name("_work") / "comments"
OUT.mkdir(parents=True, exist_ok=True)

for story in json.loads((ROOT / "pages/data/experiencias-grupo/stories.json").read_text()):
    target = OUT / f"{story}.json"
    if target.exists():
        continue
    request = urllib.request.Request(API + story, headers={"User-Agent": "simple-webs story reader/1.0"})
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            data = json.load(response)["data"]
    except urllib.error.HTTPError as error:
        raise SystemExit(f"{story}: HTTP {error.code}, try again later")
    if data is None:
        raise SystemExit(f"{story}: no data, try again later")
    target.write_text(json.dumps(data))
    print(story, len(data), flush=True)
    time.sleep(2)
