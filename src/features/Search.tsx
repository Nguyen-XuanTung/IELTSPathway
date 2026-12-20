import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { lemmaCandidates } from "@shared/domain/morph";
import { stripVietnameseDiacritics } from "@shared/utils/vietnameseSearch";
import { useData } from "@/lib/data";
import { useLookup } from "@/ui/Lookup";

interface Item {
  t: string;
  s: string;
  k: string;
  to: string;
}
const fold = (s: string) => stripVietnameseDiacritics(s).toLowerCase();

export function searchItems(items: (Item & { f: string; g: string })[], query: string, limit = 14): Item[] {
  const q = fold(query.trim());
  if (!q) return [];
  const words = q.split(/\s+/);
  const scored: [number, Item][] = [];
  for (const i of items) {
    let score = 0;
    if (i.f === q) score = 100;
    else if (i.f.startsWith(q)) score = 70;
    else if (` ${i.f}`.includes(` ${q}`)) score = 55;
    else if (words.every((w) => i.f.includes(w))) score = 40;
    else if (` ${i.g}`.includes(` ${q}`)) score = 30;
    else if (words.length > 1 && words.every((w) => ` ${i.f} ${i.g}`.includes(` ${w}`))) score = 15;
    if (score) scored.push([score - Math.min(9, i.t.length / 12), i]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(([, i]) => i);
}

export function SearchDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const { data, error, retry } = useData<Item[]>("search.json");
  const go = useNavigate();
  const lookup = useLookup();
  const items = useMemo(() => (data ?? []).map((i) => ({ ...i, f: fold(i.t), g: fold(i.s) })), [data]);
  const hits = useMemo(() => searchItems(items, q), [items, q]);
  const word = /^[a-z][a-z'-]*$/i.test(q.trim()) ? q.trim() : "";

  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
  }, []);
  const pick = (i: Item) => {
    onClose();
    go(i.to);
  };
  return (
    <dialog ref={ref} onClose={onClose} aria-label="Tìm kiếm" className="m-0 mx-auto mt-0 h-dvh max-h-none w-full max-w-xl bg-surface p-4 text-ink backdrop:bg-black/50 sm:mt-[10vh] sm:h-auto sm:max-h-[75vh] sm:rounded-2xl">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (hits[at]) pick(hits[at]);
        }}
      >
        <input
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus type="search" className="field text-lg" value={q} placeholder="Tìm từ, bài học, ngữ pháp…" aria-label="Tìm kiếm"
          onChange={(e) => { setQ(e.target.value); setAt(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setAt((n) => Math.max(0, Math.min(hits.length - 1, n + (e.key === "ArrowDown" ? 1 : -1))));
            }
          }}
        />
        <button type="button" className="btn btn-text" onClick={onClose}>Đóng</button>
      </form>
      {error ? <p className="mt-4" role="alert">Chưa tải được danh sách tìm kiếm. <button type="button" className="link" onClick={retry}>Thử lại</button></p> : null}
      <ul className="rows mt-3">
        {hits.map((h, i) => (
          <li key={h.to + h.t}>
            <button type="button" className={`row-link w-full rounded px-2 text-left ${i === at ? "bg-accent-soft" : ""}`} onMouseEnter={() => setAt(i)} onClick={() => pick(h)}>
              <span className="min-w-0 flex-1"><span className="row-title block font-semibold">{h.t}</span><span className="block truncate text-soft">{h.s}</span></span>
              <span className="shrink-0 text-sm text-soft">{h.k}</span>
            </button>
          </li>
        ))}
      </ul>
      {word && data ? (
        <button type="button" className="btn btn-text mt-2" onClick={() => { onClose(); lookup({ word: lemmaCandidates(word)[0] ?? word }); }}>Tra nghĩa của “{word}”</button>
      ) : q.trim() && data && hits.length === 0 ? <p className="mt-4 text-soft">Không thấy gì khớp với “{q}”. Thử gõ ít chữ hơn.</p> : null}
    </dialog>
  );
}
