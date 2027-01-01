# asyraf-sports-video-edits

Panduan style dan langkah untuk video seterusnya ada dalam [`CLAUDE.md`](CLAUDE.md).

## IMG_0943 – Ortuseight Forte Nexus

`out/IMG_0943_edit.mp4` is the 1080x1920 video. The data files in the root belong to this video. Options used for the cut:

```sh
python scripts/cut.py IMG_0943.MOV work/words.json --fixes fixes.json --keep 149-164 --drop 0,1,36,59-65,101,102,188,189
CRF=20 scripts/render.sh out/IMG_0943_edit.mp4
```

## IMG_0937 – Ortuseight Jogosala Volta V3

`out/IMG_0937_edit.mp4` is the 1080x1920 video. Its data files are in `projects/IMG_0937/`; copy them back to the root and `public/` first. Options used for the cut:

```sh
python scripts/cut.py IMG_0937.MOV work/words.json --fixes fixes.json --keep 22-33,107-110,195-240,278-280 --drop 39,47,97-99,115,116,162-177,268-277
CRF=22 scripts/render.sh out/IMG_0937_edit.mp4
```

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

The data files for this video are in `projects/IMG_0936/`; copy them back to the root and `public/` first. The raw video and B-roll files are not stored here. `broll.json` uses short names (v1.mov, v2.mov, v5.mp4) for the B-roll videos. Needs ffmpeg, Node, and Python with `openai-whisper`.

```sh
npm install
mkdir -p work
python scripts/transcribe.py IMG_0936.MOV work/words.json   # or: cp transcript.json work/words.json
python scripts/cut.py IMG_0936.MOV work/words.json --fixes fixes.json --keep 7,8,119-127 --drop 0-6,24,110,133,137
python scripts/broll.py broll-files                         # folder with the B-roll videos and photos
CRF=20 scripts/render.sh out/IMG_0936_edit_v3.mp4           # add --guides to draw the safe zone
```

For another video, start with `cut.py --plan-only` and read the list of removed words before cutting.
