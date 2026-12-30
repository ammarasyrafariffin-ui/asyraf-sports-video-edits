# asyraf-sports-video-edits

## IMG_0936 – Ortuseight Catalyst Vision V6 K-Leather

`out/IMG_0936_edit.mp4` is the finished 1080x1920 video.

| File | What it holds |
| --- | --- |
| `transcript.json` | Whisper transcript with a number and time for every word |
| `fixes.json` | Caption corrections, by word number |
| `public/graphics.json` | On-screen graphics, placed by word number |
| `src/Edit.tsx` | Look of the captions and graphics, and the safe zones (`SAFE`) |

### Rebuild

The raw video is not stored here. Needs ffmpeg, Node, and Python with `openai-whisper`.

```sh
npm install
mkdir -p work
python scripts/transcribe.py IMG_0936.MOV work/words.json   # or: cp transcript.json work/words.json
python scripts/cut.py IMG_0936.MOV work/words.json --fixes fixes.json --keep 7,8,119-127 --drop 0-6,24,110,133,137
scripts/render.sh out/IMG_0936_edit.mp4                     # add --guides to draw the safe zone
```

For another video, start with `cut.py --plan-only` and read the list of removed words before cutting.
