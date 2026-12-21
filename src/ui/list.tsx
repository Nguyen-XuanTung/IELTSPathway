import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";

/** Một hàng dẫn tới nội dung. Cả hàng là vùng bấm. `line`: tự kẻ viền dưới khi xếp trong lưới nhiều cột. */
export function Row({ to, title, sub, side, en = false, line = false, pic }: { to: string; title: ReactNode; sub?: ReactNode; side?: ReactNode; en?: boolean; line?: boolean; /** Hình nhỏ đứng đầu hàng. */ pic?: ReactNode }) {
  return (
    <li className={line ? "border-b border-line" : undefined}>
      <Link to={to} className="row-link">
        {pic}
        <span className="min-w-0 flex-1">
          <span className={`row-title block text-[1.08rem] font-semibold leading-snug ${en ? "en" : ""}`} {...(en ? { lang: "en" } : {})}>{title}</span>
          {sub ? <span className="mt-0.5 block text-soft">{sub}</span> : null}
        </span>
        {side ? <span className="shrink-0 text-right text-soft">{side}</span> : null}
        <ChevronRight size={18} aria-hidden className="row-go shrink-0 text-soft" />
      </Link>
    </li>
  );
}

export function Pick({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <label className="min-w-0 flex-1 sm:flex-none">
      <span className="sr-only">{label}</span>
      <select className="field sm:w-auto" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
}

/** Danh sách dài hiện dần, để trang nhẹ và không thành một bức tường chữ. */
export function Long<T>({ items, step = 24, children, className = "rows", empty = "Không có mục nào khớp." }: { items: T[]; step?: number; children: (item: T, i: number) => ReactNode; className?: string; empty?: string }) {
  const [n, setN] = useState(step);
  if (!items.length) return <p className="py-6 text-soft">{empty}</p>;
  return (
    <>
      <ul className={className}>{items.slice(0, n).map(children)}</ul>
      {items.length > n ? <button type="button" className="btn btn-line mt-5" onClick={() => setN(n + step * 2)}>Xem thêm ({items.length - n})</button> : null}
    </>
  );
}

/** Một phần thi có số thứ tự: số lớn, tên, một dòng mô tả. */
export function Part({ to, n, title, sub, side }: { to: string; n: number; title: string; sub: string; side?: ReactNode }) {
  return (
    <li className="border-t border-line first:border-t-0 md:border-t-0 md:border-l md:pl-5 md:first:border-l-0 md:first:pl-0">
      <Link to={to} className="row-link h-full items-start gap-4 md:flex-col md:gap-2.5">
        <span className="numeral w-9 shrink-0 md:w-auto" aria-hidden>{n}</span>
        <span className="min-w-0 flex-1">
          <span className="row-title block text-[1.15rem] font-semibold leading-snug">{title}</span>
          <span className="mt-0.5 block text-soft">{sub}</span>
          {side ? <span className="mt-1 block font-semibold text-soft">{side}</span> : null}
        </span>
      </Link>
    </li>
  );
}

/** Mục trong trang: tiêu đề, một dòng giải thích khi cần, rồi nội dung. */
export function Block({ title, note, children, id, className = "mt-11" }: { title: ReactNode; note?: ReactNode; children: ReactNode; id: string; className?: string }) {
  return (
    <section aria-labelledby={id} className={className}>
      <h2 id={id} className="scroll-mt-24 text-2xl">{title}</h2>
      {note ? <p className="mt-1 max-w-2xl text-soft">{note}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** Phần gập lại, mở khi cần. Xếp liền nhau thành một danh sách. */
export function Fold({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="group border-t border-line" open={open}>
      <summary className="flex min-h-13 list-none items-center justify-between gap-3 py-3 text-[1.08rem] font-semibold hover:text-accent [&::-webkit-details-marker]:hidden">{title}<ChevronDown size={19} aria-hidden className="shrink-0 text-soft transition-transform group-open:rotate-180" /></summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}
