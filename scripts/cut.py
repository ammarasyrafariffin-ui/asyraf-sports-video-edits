"""Cut silences, filler words and repeated takes, then build the tightened clip.
Usage: cut.py input.mov work/words.json [--fixes fixes.json] [--plan-only] [--keep 12,13] [--drop 40-46] [--master work/master.mp4]
Word numbers for --keep/--drop are the ones printed in the report. Takes: the LAST attempt is kept.
Silence comes from the audio level, not from Whisper's word ends, which often stretch across pauses."""
import argparse, json, re, subprocess
import numpy as np

FILLERS = {"um","umm","uh","uhh","uhm","er","err","erm","ah","ahh","hmm","hm","mm","mmm","aaa","emm","em"}
FPS, SR = 30, 48000
FLOOR_DB = -62.0                    # quieter than this is room tone
BRIDGE = 0.26                       # shorter pauses are natural rhythm and stay
PRE, POST = 0.05, 0.10              # breathing room around speech
TAKE_NGRAM, TAKE_WINDOW = 3, 40     # same 3 words again within 40 words = a retake

p = argparse.ArgumentParser()
p.add_argument("video"); p.add_argument("words"); p.add_argument("--plan-only", action="store_true")
p.add_argument("--fixes"); p.add_argument("--master")
p.add_argument("--keep", default=""); p.add_argument("--drop", default="")
a = p.parse_args()

def ids(s):
    out = set()
    for part in filter(None, s.split(",")):
        lo, _, hi = part.partition("-"); out |= set(range(int(lo), int(hi or lo) + 1))
    return out

data = json.load(open(a.words)); W = data["words"]
norm = [re.sub(r"[^\w']", "", w["text"].lower()) for w in W]

# 1. Words to drop
why = {i: "filler" for i, n in enumerate(norm) if n in FILLERS}
live = [i for i in range(len(W)) if i not in why]
k = 0
while k < len(live):
    gram = [norm[i] for i in live[k:k+TAKE_NGRAM]]; hit = None
    if len(gram) == TAKE_NGRAM:
        for m in range(k + TAKE_NGRAM, min(k + TAKE_WINDOW, len(live) - TAKE_NGRAM + 1)):
            if [norm[i] for i in live[m:m+TAKE_NGRAM]] == gram: hit = m
    if hit:
        for i in live[k:hit]: why[i] = "retake"
        k = hit
    else: k += 1
for i in ids(a.keep): why.pop(i, None)
for i in ids(a.drop): why[i] = "manual"

# 2. Speech regions from the audio level (10 ms steps)
pcm = np.frombuffer(subprocess.check_output(["ffmpeg","-v","error","-i",a.video,"-map","0:a:0","-ac","1","-ar",str(SR),"-f","f32le","-"]), np.float32).copy()
hop = SR // 100
n = len(pcm) // hop
db = 20 * np.log10(np.sqrt((pcm[:n*hop].reshape(n, hop) ** 2).mean(1)) + 1e-9)
db = np.convolve(db, np.ones(3) / 3, "same")
def runs(mask):
    e = np.flatnonzero(np.diff(np.r_[0, mask.astype(int), 0])); return [list(x) for x in e.reshape(-1, 2)]
regions = []
for s, e in runs(db > FLOOR_DB):
    if regions and s - regions[-1][1] < BRIDGE * 100: regions[-1][1] = e
    else: regions.append([s, e])
# 3. Remove the time spans of dropped words, and any noise that has no kept word in it
keep = np.zeros(n, bool)
for s, e in regions: keep[max(0, s - int(PRE*100)):e + int(POST*100)] = True
for i in why:
    nxt = W[i+1]["start"] if i + 1 < len(W) else data["duration"]
    keep[int(W[i]["start"]*100):int(nxt*100)] = False
cov = np.zeros(n, bool)
for i, w in enumerate(W):
    if i not in why: cov[int(w["start"]*100):int(w["end"]*100) + 1] = True
noise = [(s, e) for s, e in runs(keep) if not cov[s:e].any()]
for s, e in noise: keep[s:e] = False
segs = [(round(s / 100 * FPS), round(e / 100 * FPS)) for s, e in runs(keep) if e - s >= 6]

# 4. Remap words onto the new timeline
fixes = json.load(open(a.fixes)) if a.fixes else {}
def remap(t):
    f, out = t * FPS, 0
    for s, e in segs:
        if f < s: return out / FPS
        if f <= e: return (out + f - s) / FPS
        out += e - s
    return out / FPS
total = sum(e - s for s, e in segs) / FPS
caps = [{"i": i, "text": fixes.get(str(i), w["text"]), "start": round(remap(w["start"]), 3), "end": round(remap(w["end"]), 3)}
        for i, w in enumerate(W) if i not in why and fixes.get(str(i), w["text"])]
cuts, t = [], 0
for s, e in segs: cuts.append(round(t / FPS, 3)); t += e - s

print("REMOVED WORDS")
for i in sorted(why): print(f"  {i:4d} {W[i]['start']:7.2f}s {why[i]:7s} {W[i]['text']}")
print("NOISE WITHOUT WORDS (removed):", [(s/100, e/100) for s, e in noise])
print("KEPT\n  " + " ".join(c["text"] for c in caps))
print(f"{data['duration']:.1f}s -> {total:.1f}s in {len(segs)} pieces")
json.dump({"fps": FPS, "duration": round(total, 3), "words": caps, "cuts": cuts}, open("public/edit.json", "w"), ensure_ascii=False, indent=1)
if a.plan_only: raise SystemExit

# 5. Audio: join pieces with 8 ms fades. Video: select the same frames.
fade = int(0.008 * SR); parts = []
for s, e in segs:
    x = pcm[s*SR//FPS:e*SR//FPS].copy(); x = np.pad(x, (0, (e - s)*SR//FPS - len(x)))
    x[:fade] *= np.linspace(0, 1, fade); x[-fade:] *= np.linspace(1, 0, fade); parts.append(x)
np.concatenate(parts).astype(np.float32).tofile("work/cut.f32")
master = a.master
if not master:
    master = "work/master.mp4"
    tr = json.loads(subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0","-show_entries","stream=color_transfer","-of","json",a.video]))["streams"][0].get("color_transfer")
    tone = "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv," if tr in ("arib-std-b67", "smpte2084") else ""
    subprocess.check_call(["ffmpeg","-y","-v","error","-i",a.video,"-map","0:v:0","-vf",
        f"{tone}fps={FPS},scale=1296:2304:force_original_aspect_ratio=increase:flags=lanczos,crop=1296:2304,setsar=1,format=yuv420p","-c:v","libx264","-preset","veryfast","-crf","15","-g","30",master])
sel = "+".join(f"between(n,{s},{e-1})" for s, e in segs)
open("work/select.txt", "w").write(f"[0:v]select='{sel}',setpts=N/{FPS}/TB[v];[1:a]highpass=f=70,loudnorm=I=-14:TP=-1.5:LRA=11,volume=2.3dB,alimiter=limit=0.84:level=false,aresample={SR}[a]")
subprocess.check_call(["ffmpeg","-y","-v","error","-i",master,"-f","f32le","-ar",str(SR),"-ac","1","-i","work/cut.f32",
    "-filter_complex_script","work/select.txt","-map","[v]","-map","[a]","-r",str(FPS),"-c:v","libx264","-crf","16","-preset","veryfast","-g","15",
    "-c:a","aac","-b:a","256k","-movflags","+faststart","public/cut.mp4"])
