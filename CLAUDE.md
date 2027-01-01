# Style Asyraf Sports: panduan edit video

Panduan ini untuk Claude. Bila pemilik repo minta **"style Asyraf Sports"** (atau "style sama macam sebelum ni"), ikut semua di bawah. Contoh hasil siap: `out/IMG_0936_edit_v3.mp4`. Balas dalam Bahasa Melayu yang santai dan ringkas.

## Cara pemilik minta

> Edit video [nama fail], style Asyraf Sports. Folder: [link Drive]. Produk: … Harga: … Warna: … Size: …

Kalau link, nama produk atau harga tiada, tanya dulu. Yang lain, guna style di bawah tanpa bertanya.

## Hasil akhir

- 1080 × 1920, 30 fps, suara asal, tiada muzik.
- Buang senyap, filler dan ayat berulang. Untuk ayat berulang, simpan percubaan **terakhir**.
- Caption perkataan demi perkataan: Montserrat Black, huruf besar, satu baris, paling banyak 3 perkataan. Perkataan yang sedang disebut warna oren, yang lain putih, garis tepi gelap.
- Warna jenama: oren `#FF914D` dan putih. Merah hanya untuk potong harga brand lain.
- Grafik di bahagian atas, caption di bahagian bawah. Semua teks mesti dalam `SAFE` (atas 250, bawah 420, tepi 130). Jangan tutup muka.
- B-roll lebih kurang 40–45% daripada video, 1–3 saat setiap shot, padan dengan apa yang disebut. Suara asal terus jalan.
- Kekalkan muka penjual di layar untuk pembuka, perbandingan harga dan ajakan beli.
- Ending: logo `public/logo.png` muncul bila dia sebut "boleh dapatkan dekat Asyraf Sports", kemudian bergerak ke tengah selama 1.6 saat.

## Langkah

**1. Setup** (container baru kosong)

```sh
npm ci && mkdir -p work/src work/broll out
python3 -m venv ~/.venv-whisper && ~/.venv-whisper/bin/pip install openai-whisper
```

**2. Simpan data video lama.** Fail data di bawah akan ditulis ganti, jadi salin dulu ke `projects/<nama video lama>/`:
`transcript.json fixes.json broll.json public/edit.json public/graphics.json public/broll-shots.json`

**3. Download.** Connector Drive had 10 MB. Untuk fail besar yang dikongsi "Anyone with the link":

```sh
curl -sSL "https://drive.usercontent.google.com/download?id=ID&export=download&confirm=t" -o work/src/VIDEO.MOV
```

Semak dengan `ffprobe`. Kalau yang turun ialah HTML, fail itu belum dikongsi. Network perlu benarkan `drive.usercontent.google.com` dan `openaipublic.azureedge.net` (model Whisper).

**4. Transcribe dan potong**

```sh
PY=~/.venv-whisper/bin/python
$PY scripts/transcribe.py work/src/VIDEO.MOV work/words.json --lang ms
$PY scripts/cut.py work/src/VIDEO.MOV work/words.json --fixes fixes.json --plan-only
```

- Mula dengan `fixes.json` = `{}`. Baca senarai perkataan yang dibuang sebelum potong betul-betul.
- Pengesan ayat berulang boleh tersilap bila ayat memang serupa ("color yang pertama…", "color yang kedua…"). Betulkan dengan `--keep` dan `--drop` (nombor perkataan).
- `fixes.json` membetulkan ejaan caption, contohnya nama brand. Nilai kosong `""` menyembunyikan perkataan. Jangan ubah maksud. Tanya pemilik kalau tak pasti apa yang disebut.
- Kalau senyap tak dikesan dengan betul, laraskan `FLOOR_DB` dalam `scripts/cut.py`.
- Bila pelan dah betul, jalankan tanpa `--plan-only`, kemudian `cp work/words.json transcript.json`.

**5. Caption dan grafik**

- Tambah nama produk baru dalam `NAMES` di `src/Edit.tsx`, supaya baris caption tak terpotong di tengah nama.
- `public/graphics.json` guna nombor perkataan (`from`, `to`), bukan saat:

| `type` | Guna untuk |
| --- | --- |
| `title` | Nama produk di awal |
| `callout` | Satu kelebihan utama |
| `strike` | Harga brand lain, dipotong pada `strikeAt` |
| `stat` | Harga atau size, nombor mengira naik |
| `list` | Beberapa kelebihan, setiap satu muncul pada `at` |
| `swatch` | Nama warna dengan dua `colors` |
| `logo` | Ending, `from` = perkataan pertama ajakan beli |

- Tulis hanya apa yang disebut dalam video atau diberi oleh pemilik. Jangan reka harga atau kelebihan.

**6. B-roll**

- Buat contact sheet untuk setiap klip dan tengok dulu. Elakkan shot yang ada subtitle, logo besar, kilauan cahaya, atau model kasut lain.
- Isi `broll.json`: `from`, `until` (nombor perkataan), `src`, `ss` (saat mula dalam klip), `speed` jika mahu slow motion. Gambar tak perlu `ss`; guna `x` (0 kiri, 1 kanan) untuk pilih bahagian yang dikekalkan dan `down` (piksel) supaya kepala tak tertutup grafik.
- Jalankan `python3 scripts/broll.py work/broll`, kemudian semak setiap shot dari awal sampai habis.

**7. Semak, kemudian render**

```sh
npx tsc && node scripts/stills.mjs                   # lebih kurang 30 saat, hasil di work/stills.png
CRF=20 scripts/render.sh out/VIDEO_edit.mp4          # lebih kurang 5 minit, jalankan di background
```

Selepas render, semak: saiz dan durasi, tiada frame hitam (`blackdetect`), bunyi sekitar -15 LUFS (`ebur128`), dan satu contact sheet penuh.

**8. Hantar.** Beri fail video dalam chat, kemudian commit dan push ke `main`. Beri link download `https://github.com/<owner>/<repo>/raw/main/out/<fail>.mp4`.

## Peraturan repo

- Repo ini **public**. Jangan commit video mentah, B-roll, link folder Drive atau maklumat peribadi.
- Setiap fail mesti bawah 100 MB (had GitHub). `CRF=20` beri lebih kurang 75 MB untuk 80 saat.
- Kalau B-roll nampak macam bahan rasmi brand, ingatkan pemilik supaya pastikan dia dibenarkan guna.
