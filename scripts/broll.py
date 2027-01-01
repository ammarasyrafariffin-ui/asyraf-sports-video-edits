"""Cut the B-roll shots listed in broll.json to fit the words they cover.
Usage: broll.py <folder with B-roll files>. Run after cut.py. `from`/`until` are word numbers; `ss` is the start time in the source, `speed` below 1 is slow motion.
For photos, `x` picks the part to keep when the sides are cropped (0 left, 0.5 centre, 1 right) and `down` moves the picture down by that many pixels, so a head clears the graphics at the top."""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
src = sys.argv[1]; edit = json.load(open("public/edit.json")); FPS = edit["fps"]
frame = lambda i: round(next((w["start"] for w in edit["words"] if w["i"] >= i), edit["duration"]) * FPS)
os.makedirs("public/broll", exist_ok=True)
FILL = "scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,setsar=1"
def make(job):
    n, s = job; a, b = frame(s["from"]), frame(s["until"]); path = os.path.join(src, s["src"])
    if s["src"].lower().endswith((".jpg", ".png")):
        out = f"broll/{n:02d}.jpg"; d = s.get("down", 0)
        # The gap above a lowered picture is filled with its own mirrored top edge.
        vf = f"scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920:(iw-1080)*{s.get('x', 0.5)},setsar=1"
        if d: vf += f",split[a][b];[b]crop=1080:{d}:0:0,vflip[c];[c][a]vstack,crop=1080:1920:0:0"
        cmd = ["-i", path, "-vf", vf, "-frames:v", "1", "-q:v", "2"]
    else:
        out = f"broll/{n:02d}.mp4"
        cmd = ["-ss", str(s["ss"]), "-i", path, "-vf", f"setpts=PTS/{s.get('speed', 1)},fps={FPS},{FILL},format=yuv420p", "-frames:v", str(b - a + 2), "-an",
               "-c:v", "libx264", "-crf", "15", "-preset", "veryfast", "-g", "15"]
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", *cmd, "public/" + out])
    return {"from": a, "frames": b - a, "src": out}
with ThreadPoolExecutor(4) as ex: shots = list(ex.map(make, enumerate(json.load(open("broll.json")))))
json.dump(shots, open("public/broll-shots.json", "w"), indent=1)
for s in shots: print(f'{s["from"]/FPS:6.2f}s  {s["frames"]/FPS:4.2f}s  {s["src"]}')
print(f'B-roll total {sum(s["frames"] for s in shots)/FPS:.1f}s of {edit["duration"]}s')
