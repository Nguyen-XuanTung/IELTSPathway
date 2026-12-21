"""
Gắn từ loại cho kho câu ví dụ bằng spaCy (en_core_web_sm) chạy trên máy, không cần mạng.
Để trang một từ chỉ lấy câu dùng đúng từ loại: trang "graduate" động từ không lấy "recent graduates".

  npx tsx scripts/lib/examples.ts sentences <câu.txt>
  <python có spaCy> -I scripts/tag-pos.py <câu.txt> content/learn/dict/sent-pos.json

Kết quả: { sha1(câu)[:10]: "NVDJ..." }, mỗi chữ cái ứng với một chữ trong câu theo đúng
biểu thức /[A-Za-z][A-Za-z'’-]*/ mà scripts/lib/examples.ts dùng.
N danh từ, V động từ, A trợ động từ, J tính từ, R trạng từ, P tiểu từ của cụm động từ (pick up), O còn lại.
"""
import hashlib
import json
import re
import sys

import spacy

TOK = re.compile(r"[A-Za-z][A-Za-z'’-]*")
MAP = {"NOUN": "N", "PROPN": "N", "VERB": "V", "AUX": "A", "ADJ": "J", "ADV": "R"}
# Mô hình nhỏ đôi khi gắn "graduates" là động từ dù nó đang làm chủ ngữ hay tân ngữ.
# Động từ chia ở hiện tại mà giữ vai của danh từ thì tính là danh từ. Dạng -ing làm chủ ngữ vẫn là động từ.
NOMINAL = {"nsubj", "nsubjpass", "dobj", "iobj", "pobj", "attr", "appos", "compound"}


def tag(t) -> str:
    if t.tag_ == "RP":
        return "P"
    if t.pos_ == "VERB" and t.tag_ in {"VB", "VBP", "VBZ"} and t.dep_ in NOMINAL:
        return "N"
    return MAP.get(t.pos_, "O")


def main(src: str, out: str) -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    nlp = spacy.load("en_core_web_sm", disable=["ner", "lemmatizer"])
    with open(src, encoding="utf-8") as f:
        sents = [line.rstrip("\n") for line in f if line.strip()]
    res = {}
    for s, doc in zip(sents, nlp.pipe(sents, batch_size=256)):
        at = {}
        for t in doc:
            for i in range(t.idx, t.idx + len(t.text)):
                at.setdefault(i, t)
        tags = "".join(tag(at[m.start()]) if m.start() in at else "O" for m in TOK.finditer(s))
        res[hashlib.sha1(s.encode("utf-8")).hexdigest()[:10]] = tags
    with open(out, "w", encoding="utf-8") as f:
        json.dump(res, f, separators=(",", ":"), sort_keys=True)
        f.write("\n")
    print(f"{len(res)} câu đã gắn từ loại")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
