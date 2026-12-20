import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { BookmarkCheck, BookmarkPlus } from "lucide-react";
import { lemmaCandidates } from "@shared/domain/morph";
import type { CardExample } from "@shared/domain/cards";
import { saveCard, useCard, wordCardId } from "@/lib/cards";
import { loadData } from "@/lib/data";
import { usePrefs } from "@/lib/prefs";
import { Say, Sheet } from "./kit";

export interface DictEntry {
  p: string;
  v: string;
  u?: string;
  k?: string;
  x?: [string, string][];
  l?: string;
  r?: number;
}

interface Request {
  word: string;
  context?: CardExample;
  el?: HTMLElement;
}
const LookupContext = createContext<(r: Request) => void>(() => undefined);
export const useLookup = () => useContext(LookupContext);

export const POS_VI: Record<string, string> = {
  n: "danh từ", v: "động từ", adj: "tính từ", adv: "trạng từ", prep: "giới từ", conj: "liên từ", pron: "đại từ",
  det: "từ hạn định", modal: "động từ khuyết thiếu", art: "mạo từ", num: "số", excl: "từ cảm thán",
  noun: "danh từ", verb: "động từ", adjective: "tính từ", adverb: "trạng từ", "phrasal verb": "cụm động từ",
  "noun phrase": "cụm danh từ", "verb phrase": "cụm động từ", collocation: "cụm từ", phr: "cụm từ", idiom: "thành ngữ",
};

async function find(word: string): Promise<{ lemma: string; entry: DictEntry }[]> {
  const out: { lemma: string; entry: DictEntry }[] = [];
  for (const c of lemmaCandidates(word)) {
    const letter = c[0];
    if (!letter || !/[a-z]/.test(letter)) continue;
    const dict = await loadData<Record<string, DictEntry>>(`dict/${letter}.json`);
    const entry = dict[c];
    if (entry) out.push({ lemma: c, entry });
  }
  return out;
}

export function LookupProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<Request | null>(null);
  const marked = useRef<HTMLElement | null>(null);
  const { pathname } = useLocation();
  const clear = useCallback(() => {
    if (marked.current) delete marked.current.dataset.on;
    marked.current = null;
    setReq(null);
  }, []);
  const open = useCallback((r: Request) => {
    if (marked.current) delete marked.current.dataset.on;
    if (r.el) {
      r.el.dataset.on = "true";
      marked.current = r.el;
      // Bảng tra nằm ở nửa dưới màn hình điện thoại: kéo câu lên để chữ đang tra không bị che.
      const box = r.el.getBoundingClientRect();
      if (window.innerWidth < 768 && box.bottom > window.innerHeight * 0.42) {
        window.scrollBy({ top: box.top - window.innerHeight * 0.25, behavior: "smooth" });
      }
    }
    setReq(r);
  }, []);
  useEffect(clear, [pathname, clear]);
  return (
    <LookupContext.Provider value={open}>
      {children}
      {req ? <LookupSheet key={req.word} req={req} onClose={clear} /> : null}
    </LookupContext.Provider>
  );
}

function LookupSheet({ req, onClose }: { req: Request; onClose: () => void }) {
  const [state, setState] = useState<{ hits: { lemma: string; entry: DictEntry }[] } | "loading" | "error">("loading");
  const [index, setIndex] = useState(0);
  useEffect(() => {
    let alive = true;
    find(req.word).then((hits) => alive && setState({ hits }), () => alive && setState("error"));
    return () => {
      alive = false;
    };
  }, [req.word]);
  const hits = typeof state === "object" ? state.hits : [];
  const hit = hits[index];
  return (
    <Sheet label={`Nghĩa của ${req.word}`} onClose={onClose} title={<p className="en text-2xl font-semibold">{hit?.lemma ?? req.word}</p>}>
      {state === "loading" ? <p className="text-soft" role="status">Đang tra…</p> : null}
      {state === "error" ? <p role="alert">Chưa tải được từ điển. Kiểm tra mạng rồi chạm lại vào từ.</p> : null}
      {typeof state === "object" && !hit ? (
        <p className="text-soft">
          Từ này chưa có trong từ điển của ứng dụng.{" "}
          <a className="link" target="_blank" rel="noreferrer" href={`https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(req.word.toLowerCase())}`}>Xem ở Cambridge Dictionary</a>
        </p>
      ) : null}
      {hit ? <Entry key={hit.lemma} lemma={hit.lemma} entry={hit.entry} context={req.context} /> : null}
      {hits.length > 1 ? (
        <p className="mt-3 border-t border-line pt-3 text-soft">
          Có thể là dạng của:{" "}
          {hits.map((h, i) => (i === index ? null : (
            <button key={h.lemma} type="button" className="link en mr-3 min-h-9" onClick={() => setIndex(i)}>{h.lemma}</button>
          )))}
        </p>
      ) : null}
    </Sheet>
  );
}

function Entry({ lemma, entry, context }: { lemma: string; entry: DictEntry; context?: CardExample }) {
  const [prefs] = usePrefs();
  const id = wordCardId(lemma);
  const { card } = useCard(id);
  const ipa = prefs.accent === "uk" ? (entry.k ?? entry.u) : (entry.u ?? entry.k);
  const examples = entry.x ?? [];
  return (
    <div>
      <p className="flex items-center gap-1 text-soft">
        <span>{POS_VI[entry.p] ?? entry.p}</span>
        {ipa ? <span className="ml-1">/{ipa}/</span> : null}
        <Say text={lemma} size="sm" />
      </p>
      <p className="mt-1 text-lg font-semibold">{entry.v}</p>
      {examples.slice(0, 2).map(([en, vi]) => (
        <div key={en} className="mt-2.5">
          <p className="en">{en}</p>
          <p className="text-soft">{vi}</p>
        </div>
      ))}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {card ? (
          <span className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-good"><BookmarkCheck size={18} aria-hidden /> Đã lưu để ôn</span>
        ) : (
          <button
            type="button"
            className="btn btn-main"
            onClick={() =>
              saveCard(id, {
                type: "item", en: lemma, vi: entry.v, ...(ipa ? { ipa } : {}),
                examples: [...(context ? [context] : []), ...examples.map(([en, vi]) => ({ en, vi }))],
                ...(entry.l ? { link: entry.l } : {}),
              })
            }
          >
            <BookmarkPlus size={18} aria-hidden /> Lưu để ôn
          </button>
        )}
        {entry.l ? <Link to={entry.l} className="btn btn-line">Xem kỹ từ này</Link> : null}
      </div>
    </div>
  );
}

const TOKEN = /([A-Za-z]+(?:['’-][A-Za-z]+)*)/;

/** Chữ tiếng Anh chạm vào từ nào cũng tra được, ngay tại chỗ đang đọc. */
export function En({ children, vi, src, t, className = "" }: { children: string; vi?: string; src?: string; t?: [number, number]; className?: string }) {
  const open = useLookup();
  const parts = useMemo(() => children.split(TOKEN), [children]);
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <span
      lang="en"
      className={`en ${className}`}
      onClick={(e) => {
        const el = e.target as HTMLElement;
        if (!el.classList.contains("w") || window.getSelection()?.toString()) return;
        e.stopPropagation();
        open({ word: el.textContent ?? "", el, ...(vi ? { context: { en: children, vi, ...(src && t ? { src, t } : {}) } } : {}) });
      }}
    >
      {parts.map((p, i) => (i % 2 ? <span key={i} className="w">{p}</span> : p))}
    </span>
  );
}
