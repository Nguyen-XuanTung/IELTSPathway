import { Link } from "react-router-dom";
import { Say } from "./kit";
import { En } from "./Lookup";

/** Trục thời gian. Vị trí từ 0 đến 100, hiện tại thường ở 78. `marks` là thời điểm, `spans` là khoảng kéo dài. */
export interface TimelineSpec {
  now?: number;
  marks?: { at: number; en: string; tone?: "a" | "b"; /** nhiều lần lặp lại */ times?: number }[];
  spans?: { from: number; to: number; en: string; tone?: "a" | "b"; /** còn tiếp diễn về phía sau */ open?: boolean }[];
}

const TONE = { a: "var(--accent)", b: "var(--bad)" };
const X = (n: number) => 14 + n * 3.72;

export function Timeline({ spec, label }: { spec: TimelineSpec; label: string }) {
  const { now, marks = [], spans = [] } = spec;
  return (
    <svg viewBox="0 0 400 118" role="img" aria-label={label} className="w-full max-w-lg" style={{ fontFamily: "var(--font-en)", fontSize: 16 }}>
      <line x1="10" y1="78" x2="386" y2="78" stroke="var(--ink)" strokeWidth="2" />
      <path d="M380 72l9 6-9 6" fill="none" stroke="var(--ink)" strokeWidth="2" />
      {now === undefined ? null : <g><line x1={X(now)} y1="66" x2={X(now)} y2="90" stroke="var(--ink)" strokeWidth="2" /><text x={X(now)} y="108" textAnchor="middle" fill="var(--soft)" style={{ fontFamily: "var(--font-sans)", fontSize: 15 }}>bây giờ</text></g>}
      {spans.map((s) => {
        const c = TONE[s.tone ?? "a"];
        return (
          <g key={s.en}>
            <line x1={X(s.from)} y1="78" x2={X(s.to)} y2="78" stroke={c} strokeWidth="9" strokeLinecap="round" opacity="0.45" />
            {s.open ? <path d={`M${X(s.to) + 8} 72l7 6-7 6`} fill="none" stroke={c} strokeWidth="2.5" /> : null}
            <text x={(X(s.from) + X(s.to)) / 2} y={s.tone === "b" ? 22 : 52} textAnchor="middle" fill={c} fontWeight="600">{s.en}</text>
          </g>
        );
      })}
      {marks.map((m) => {
        const c = TONE[m.tone ?? "a"];
        const n = m.times ?? 1;
        const y = m.tone === "b" ? 22 : 52;
        return (
          <g key={m.en}>
            {Array.from({ length: n }, (_, i) => <circle key={i} cx={X(m.at + (i - (n - 1) / 2) * 9)} cy="78" r="7" fill={c} stroke="var(--page)" strokeWidth="2" />)}
            <line x1={X(m.at)} y1={y + 6} x2={X(m.at)} y2="69" stroke={c} strokeWidth="1.5" strokeDasharray="3 3" />
            <text x={X(m.at)} y={y} textAnchor="middle" fill={c} fontWeight="600">{m.en}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Ví dụ ở trang chủ: việc xảy ra trước dùng had + V3. */
export function HadLeft() {
  const en = "The bus had left when I arrived.";
  return (
    <div>
      <Timeline label="Trên trục thời gian, xe buýt đi trước, rồi tôi mới tới" spec={{ now: 92, marks: [{ at: 30, en: "had left", tone: "b" }, { at: 62, en: "arrived" }] }} />
      <p className="mt-2 flex items-start gap-1 text-[1.08rem]"><span className="-ml-2 -mt-1.5"><Say text={en} size="sm" /></span><span><En vi="Lúc tôi tới thì xe buýt đã đi mất.">{en}</En><span className="block text-base text-soft">Lúc tôi tới thì xe buýt đã đi mất.</span></span></p>
      <Link to="/grammar" className="btn btn-text min-h-11 px-0">74 mục ngữ pháp</Link>
    </div>
  );
}
