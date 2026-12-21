"""Nghe lại từng file bằng Whisper (chạy trên máy) và so với lời gốc, in ra chỗ khác nhau.

Dùng:  python verify.py <all-plan.json> <public/audio> [luồng] [danh sách id đã kiểm tra.txt]
Khác nhau không chắc là máy đọc sai: Whisper cũng nghe nhầm tên riêng và từ đồng âm. Cần người đọc lại kết quả.
"""
import difflib, json, os, re, sys
import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel

plans = json.load(open(sys.argv[1], encoding="utf8"))
root = sys.argv[2]
threads = int(sys.argv[3]) if len(sys.argv) > 3 else 8
seen_path = sys.argv[4] if len(sys.argv) > 4 else None
seen = set(open(seen_path).read().split()) if seen_path and os.path.exists(seen_path) else set()
model = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=threads)
NUM = dict(zip("zero one two three four five six seven eight nine ten eleven twelve".split(), map(str, range(13))))


def words(text: str) -> list[str]:
    text = text.lower().replace("’", "'").replace("-", " ")
    return [NUM.get(w, w) for w in re.findall(r"[a-z0-9']+", text)]


def load(path: str) -> np.ndarray:
    a, sr = sf.read(path, dtype="float32")
    n = int(len(a) * 16000 / sr)
    return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype("float32")


bad = total = 0
for p in plans:
    key = f"{p['id']}:{p['hash']}"
    path = os.path.join(root, p["id"] + ".mp3")
    if key in seen or not os.path.exists(path):
        continue
    want = words(" ".join(s["text"] for s in p["segments"]))
    parts, _ = model.transcribe(load(path), language="en", beam_size=1, condition_on_previous_text=False)
    got = words(" ".join(x.text for x in parts))
    total += len(want)
    diffs = []
    for op, a, b, c, d in difflib.SequenceMatcher(None, want, got, autojunk=False).get_opcodes():
        if op != "equal" and "".join(want[a:b]).replace("'", "") != "".join(got[c:d]).replace("'", ""):
            diffs.append(f"{' '.join(want[a:b]) or '∅'} → {' '.join(got[c:d]) or '∅'}")
            bad += max(b - a, d - c)
    print(f"{p['id']} ({len(want)} từ): {'; '.join(diffs) if diffs else 'khớp'}", flush=True)
    if seen_path:
        open(seen_path, "a").write(key + "\n")
print(f"Tổng {total} từ, {bad} từ khác ({100 * bad / max(1, total):.1f}%)")
