import { useState } from "react";
import { findLanguageHints, LANGUAGE_RULE_IDS, type LanguageHint } from "@shared/domain/languageCheck";
import { write } from "@/lib/store";

export interface Mistake {
  wrong: string;
  right: string;
  why: string;
  sentence: string;
  from: string;
  at: string;
}

const sentenceAround = (text: string, h: LanguageHint) => {
  const start = Math.max(text.lastIndexOf(".", h.start - 1), text.lastIndexOf("\n", h.start - 1), text.lastIndexOf("?", h.start - 1), text.lastIndexOf("!", h.start - 1)) + 1;
  const tail = text.slice(h.end).search(/[.!?\n]/);
  return text.slice(start, tail < 0 ? undefined : h.end + tail + 1).trim();
};

/** Gợi ý ngôn ngữ chạy trên máy. Chỉ lưu vào sổ lỗi khi người học tự xác nhận. */
export function LanguageHints({ text, from }: { text: string; from: string }) {
  const [checkedText, setCheckedText] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const key = (h: LanguageHint) => `${h.ruleId}:${h.text.toLowerCase()}`;
  const hints = checkedText === null ? [] : findLanguageHints(checkedText).filter((h) => !skipped.includes(key(h)));
  return (
    <div>
      <button type="button" className="btn btn-line" disabled={text.trim().length < 8} onClick={() => { setCheckedText(text); setSkipped([]); }}>Tìm lỗi hay gặp</button>
      {checkedText !== null ? (
        <div className="mt-3" role="status">
          {hints.length === 0 ? (
            <p>Không thấy lỗi nào trong nhóm lỗi công cụ này nhận ra.</p>
          ) : (
            <>
              <p className="font-semibold">{hints.length} chỗ nên xem lại</p>
              <ul className="rows">
                {hints.map((h) => (
                  <li key={`${key(h)}${h.start}`} className="py-3">
                    <p className="en" lang="en">{h.suggestion ? <><span className="text-bad line-through">{h.text}</span> → <strong>{h.suggestion}</strong></> : <mark className="rounded bg-bad-soft px-1 text-bad">{h.text}</mark>}</p>
                    <p className="text-soft">{h.reasonVi}</p>
                    <div className="flex flex-wrap gap-x-2">
                      {saved.includes(key(h)) ? <span className="inline-flex min-h-11 items-center font-semibold text-good">Đã ghi vào sổ lỗi</span> : (
                        <button type="button" className="btn btn-text -ml-2" onClick={() => {
                          write<Mistake>("mistake", `${h.ruleId}-${Date.now()}`, { wrong: h.text, right: h.suggestion ?? "", why: h.reasonVi, sentence: sentenceAround(checkedText, h), from, at: new Date().toISOString() });
                          setSaved([...saved, key(h)]);
                        }}>Đúng là lỗi của mình, ghi lại</button>
                      )}
                      <button type="button" className="btn btn-text" onClick={() => setSkipped([...skipped, key(h)])}>Câu này đúng, bỏ qua</button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-2 text-sm text-soft">Công cụ này chỉ dò {LANGUAGE_RULE_IDS.length} kiểu lỗi người Việt hay gặp và chỉ sửa đúng phần được đánh dấu. Nó không hiểu nội dung bài, nên phần còn lại của câu bạn vẫn phải tự đọc lại.</p>
        </div>
      ) : null}
    </div>
  );
}
