"""Transcribe a video with OpenAI Whisper, word by word.
Usage: transcribe.py input.mov work/words.json [--model turbo] [--lang ms]"""
import argparse, json
import whisper

p = argparse.ArgumentParser()
p.add_argument("video"); p.add_argument("out")
p.add_argument("--model", default="turbo"); p.add_argument("--lang")
a = p.parse_args()

audio = whisper.load_audio(a.video)
model = whisper.load_model(a.model, device="cpu")
# The prompt nudges Whisper to write fillers down instead of silently dropping them, so they can be cut.
r = model.transcribe(audio, language=a.lang, word_timestamps=True, fp16=False, beam_size=5,
                     condition_on_previous_text=False, initial_prompt="Umm, uh, err, hmm, like, okay so, you know,")
words = [{"text": w["word"].strip(), "start": round(float(w["start"]), 3), "end": round(float(w["end"]), 3),
          "p": round(float(w["probability"]), 2)} for s in r["segments"] for w in s["words"]]
json.dump({"language": r["language"], "duration": round(len(audio) / 16000, 3), "words": words},
          open(a.out, "w"), ensure_ascii=False, indent=1)
print(r["language"], len(words), "words")
print(" ".join(w["text"] for w in words))
