"""Độ lớn âm thanh của từng file, để vẽ sóng âm thật trên trình phát. Mỗi giây tám mẫu, mỗi mẫu một chữ số hệ 36.

Dùng:  python peaks.py <thư mục public/audio> <peaks.json> [l u ...]
"""
import json, os, sys
import numpy as np
import soundfile as sf

root, out = sys.argv[1:3]
D = "0123456789abcdefghijklmnopqrstuvwxyz"
result = {}
for d in sys.argv[3:] or ["l", "u"]:
    for f in sorted(os.listdir(os.path.join(root, d))):
        if not f.endswith(".mp3"):
            continue
        x, sr = sf.read(os.path.join(root, d, f), dtype="float32")
        x = x if x.ndim == 1 else x.mean(axis=1)
        n = sr // 8
        x = x[: len(x) // n * n].reshape(-1, n)
        v = np.sqrt((x**2).mean(axis=1))
        v = np.clip(v / (np.percentile(v, 97) + 1e-9), 0, 1) ** 0.7
        result[f"{d}/{f[:-4]}"] = "".join(D[int(round(p * 35))] for p in v)
json.dump(result, open(out, "w", encoding="utf8"), indent=0)
print(len(result), "file")
