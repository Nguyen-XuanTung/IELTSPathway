"""Đọc kế hoạch âm thanh và tạo MP3 bằng Kokoro-82M (Apache-2.0), chạy hoàn toàn trên máy.

Dùng:  python synth.py <plan.json> <thư mục public/audio> <thư mục model> <timings.jsonl> [shard/tổng] [số luồng]
Mỗi dòng ra của timings: {"id", "hash", "dur", "cues": [[bắt đầu, kết thúc], ...]}
"""
import json, os, re, sys
import numpy as np
import onnxruntime as ort
import soundfile as sf
from kokoro_onnx import Kokoro
from misaki import en, espeak

SR = 24000
# Tên riêng và từ Việt không có trong từ điển phát âm tiếng Anh.
LEXICON = json.load(open(os.path.join(os.path.dirname(__file__), "lexicon.json"), encoding="utf8"))


def main() -> None:
    plan_path, out_dir, model_dir, timings_path = sys.argv[1:5]
    shard, total = map(int, (sys.argv[5] if len(sys.argv) > 5 else "0/1").split("/"))
    threads = int(sys.argv[6]) if len(sys.argv) > 6 else 6
    plans = [p for i, p in enumerate(json.load(open(plan_path, encoding="utf8"))) if i % total == shard]

    opt = ort.SessionOptions()
    opt.intra_op_num_threads = threads
    session = ort.InferenceSession(f"{model_dir}/kokoro-v1.0.onnx", opt, providers=["CPUExecutionProvider"])
    kokoro = Kokoro.from_session(session, f"{model_dir}/voices-v1.0.bin")
    g2p = {
        gb: en.G2P(trf=False, british=gb, fallback=espeak.EspeakFallback(british=gb)) for gb in (False, True)
    }

    def prepare(text: str) -> str:
        for k, v in LEXICON["sentences"].items():
            text = text.replace(k, v)
        for word, ph in LEXICON["words"].items():
            text = re.sub(rf"(?<![\w\[]){re.escape(word)}(?![\w\]])", f"[{word}](/{ph}/)", text)
        return text

    def speak(text: str, voice: str, speed: float) -> np.ndarray:
        gb = voice.startswith("b")
        phonemes, _ = g2p[gb](prepare(text))
        audio, _ = kokoro.create(phonemes, voice=voice, speed=speed, lang="en-gb" if gb else "en-us", is_phonemes=True)
        audio = np.asarray(audio, dtype=np.float32)
        loud = np.where(np.abs(audio) > 0.012)[0]
        if len(loud):
            pad = int(0.06 * SR)
            audio = audio[max(0, loud[0] - pad) : min(len(audio), loud[-1] + pad * 2)]
        rms = float(np.sqrt(np.mean(audio**2)) or 1)
        audio = audio * min(0.1 / rms, 0.95 / (float(np.abs(audio).max()) or 1))
        fade = int(0.008 * SR)
        audio[:fade] *= np.linspace(0, 1, fade)
        audio[-fade:] *= np.linspace(1, 0, fade)
        return audio

    for n, plan in enumerate(plans):
        pieces, cues, t = [np.zeros(int(0.12 * SR), np.float32)], [], 0.12
        for seg in plan["segments"]:
            audio = speak(seg["text"], seg["voice"], seg.get("speed", 1.0))
            cues.append([round(t, 2), round(t + len(audio) / SR, 2)])
            gap = np.zeros(int(seg["gap"] * SR), np.float32)
            pieces += [audio, gap]
            t += (len(audio) + len(gap)) / SR
        path = os.path.join(out_dir, plan["id"] + ".mp3")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        sf.write(path, np.concatenate(pieces), SR, format="MP3", bitrate_mode="CONSTANT", compression_level=0.8)
        with open(timings_path, "a", encoding="utf8") as f:
            f.write(json.dumps({"id": plan["id"], "hash": plan["hash"], "dur": round(t, 2), "cues": cues}) + "\n")
        print(f"[{shard}] {n + 1}/{len(plans)} {plan['id']} {t:.0f}s", flush=True)


main()
