import { BookmarkCheck, BookmarkPlus } from "lucide-react";
import { saveCard, useCards, wordCardId } from "@/lib/cards";
import { Say } from "@/ui/kit";
import { En } from "@/ui/Lookup";

export interface PhraseItem {
  en: string;
  vi: string;
  note?: string;
  ex?: string;
  exVi?: string;
}

/** Danh sách cụm từ có thể nghe, tra và lưu để ôn. */
export function Phrases({ items, link }: { items: PhraseItem[]; link: string }) {
  const saved = new Set(useCards().map((c) => c.id));
  return (
    <ul className="rows mt-2">
      {items.map((p) => {
        const id = wordCardId(p.en);
        return (
          <li key={p.en} className="flex items-start gap-2 py-3">
            <span className="-ml-2 -mt-1.5"><Say text={p.en} size="sm" /></span>
            <div className="min-w-0 flex-1">
              <p><En className="text-lg font-semibold">{p.en}</En> <span className="text-soft">{p.vi}</span></p>
              {p.note ? <p className="text-soft">{p.note}</p> : null}
              {p.ex ? <p className="mt-1"><En vi={p.exVi ?? ""}>{p.ex}</En>{p.exVi ? <span className="block text-soft">{p.exVi}</span> : null}</p> : null}
            </div>
            <button
              type="button" aria-pressed={saved.has(id)} aria-label={saved.has(id) ? `Đã lưu ${p.en}` : `Lưu ${p.en} để ôn`} className={`inline-flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-sunken ${saved.has(id) ? "text-good" : "text-accent"}`}
              onClick={() => saveCard(id, { type: "item", en: p.en, vi: p.vi, ...(p.note ? { note: p.note } : {}), examples: p.ex ? [{ en: p.ex, vi: p.exVi ?? "" }] : [], link })}
            >
              {saved.has(id) ? <BookmarkCheck size={20} aria-hidden /> : <BookmarkPlus size={20} aria-hidden />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
