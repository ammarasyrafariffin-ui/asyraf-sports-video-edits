# asyraf-sports-video-edits

Panduan style dan langkah untuk video seterusnya ada dalam [`CLAUDE.md`](CLAUDE.md).

## IMG_0936 – Ortuseight Catalyst Vision V6 K-Leather

`out/IMG_0936_edit_v3.mp4` is the current 1080x1920 video, with B-roll, Asyraf Sports colours and the logo ending. `out/IMG_0936_edit_v2.mp4` is the same without the logo ending. `out/IMG_0936_edit.mp4` is the first version, without B-roll.

| File | What it holds |
| --- | --- |
| `transcript.json` | Whisper transcript with a number and time for every word |
| `fixes.json` | Caption corrections, by word number |
| `public/graphics.json` | On-screen graphics, placed by word number |
| `broll.json` | Which B-roll shot covers which words |
| `src/Edit.tsx` | Look of the captions and graphics, and the safe zones (`SAFE`) |

### Rebuild

The raw video and B-roll files are not stored here. `broll.json` uses short names (v1.mov, v2.mov, v5.mp4) for the B-roll videos. Needs ffmpeg, Node, and Python with `openai-whisper`.

```sh
npm install
mkdir -p work
python scripts/transcribe.py IMG_0936.MOV work/words.json   # or: cp transcript.json work/words.json
python scripts/cut.py IMG_0936.MOV work/words.json --fixes fixes.json --keep 7,8,119-127 --drop 0-6,24,110,133,137
python scripts/broll.py broll-files                         # folder with the B-roll videos and photos
CRF=20 scripts/render.sh out/IMG_0936_edit_v3.mp4           # add --guides to draw the safe zone
```

For another video, start with `cut.py --plan-only` and read the list of removed words before cutting.
