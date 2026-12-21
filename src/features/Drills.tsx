import { useState } from "react";
import type { Drill } from "@shared/schemas/learn";
import { Say } from "@/ui/kit";
import { En } from "@/ui/Lookup";

/** Đọc tình huống tiếng Việt, tự nói thành tiếng, rồi mới mở câu mẫu để đối chiếu. */
export function Drills({ items, src }: { items: Drill[]; src?: string }) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  return (
    <ol className="rows">
      {items.map((d, i) => (
        <li key={i} className="py-3.5">
          <p className="text-lg">{d.vi}</p>
          {open.has(i) ? (
            <p className="mt-1 flex items-start gap-1 text-lg" role="status">
              <span className="-mt-1.5 -ml-2"><Say text={d.en} src={src} t={d.t} size="sm" /></span>
              <En vi={d.vi} src={src} t={d.t}>{d.en}</En>
            </p>
          ) : (
            <button type="button" className="btn btn-text -ml-2" onClick={() => setOpen(new Set(open).add(i))}>Đã nói xong, xem câu mẫu</button>
          )}
        </li>
      ))}
    </ol>
  );
}
