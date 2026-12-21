import type { ReactNode } from "react";
import type { QType } from "@shared/schemas/practice";

const line = (x1: number, y: number, x2: number, k = "l") => <line key={`${k}${x1}-${y}`} x1={x1} y1={y} x2={x2} y2={y} />;
const box = (x: number, y: number, on = false, s = 7) => <rect key={`b${x}-${y}`} x={x} y={y} width={s} height={s} rx="1.5" className={on ? "fill-accent stroke-accent" : ""} />;
const gap = (x1: number, y: number, x2: number) => <line key={`g${x1}-${y}`} x1={x1} y1={y} x2={x2} y2={y} className="stroke-accent" strokeWidth="3" />;

/** Hình thu nhỏ của từng dạng câu hỏi: nhìn là nhớ ra tờ đề trông thế nào. Màu nhấn là chỗ người làm bài phải điền hay chọn. */
const SHAPES: Partial<Record<QType, ReactNode>> = {
  tfng: <>{[6, 17, 28].map((y, i) => [box(4, y - 1, i === 1), line(16, y + 2.5, i === 1 ? 46 : 40)])}</>,
  ynng: <>{[6, 17, 28].map((y, i) => [box(4, y - 1, i === 0), line(16, y + 2.5, i === 2 ? 46 : 38)])}</>,
  multiple_choice: <>{line(4, 6, 48)}{[16, 24, 32].map((y, i) => [<circle key={y} cx="8" cy={y} r="3" className={i === 1 ? "fill-accent stroke-accent" : ""} />, line(15, y, i === 1 ? 44 : 38)])}</>,
  matching_headings: <>{gap(4, 5, 30)}{[12, 17].map((y) => line(4, y, 48))}<line x1="4" y1="25" x2="22" y2="25" className="stroke-accent" strokeWidth="3" strokeDasharray="3 3" />{[31, 36].map((y) => line(4, y, 48))}</>,
  matching_information: <><rect x="28" y="4" width="20" height="13" rx="2" /><rect x="28" y="23" width="20" height="13" rx="2" className="stroke-accent" strokeWidth="2.5" />{line(4, 11, 18)}<path d="M19 12l7 15" className="stroke-accent" /></>,
  matching_features: <>{[7, 20, 33].map((y) => [line(4, y, 17), <circle key={y} cx="44" cy={y} r="4" className={y === 20 ? "fill-accent stroke-accent" : ""} />])}<path d="M19 7l20 12M19 33l20-12" className="stroke-accent" /></>,
  matching_sentence_endings: <>{[9, 20, 31].map((y) => line(4, y, 22))}{[9, 20, 31].map((y) => line(32, y, 48))}<path d="M23 9l8 11M23 20l8 11" className="stroke-accent" /></>,
  matching: <>{[7, 20, 33].map((y) => [line(4, y, 20), box(40, y - 3.5, y === 7)])}<path d="M22 20l16-13" className="stroke-accent" /></>,
  map_labelling: <><path d="M4 12l14-7 15 6 15-6v23l-15 6-15-6-14 7z" /><circle cx="27" cy="20" r="4.5" className="fill-accent stroke-accent" /></>,
  form_completion: <>{[7, 18, 29].map((y) => [line(4, y, 16), y === 18 ? gap(22, y, 46) : line(22, y, 46)])}</>,
  note_completion: <>{[7, 18, 29].map((y, i) => [<circle key={y} cx="6" cy={y} r="1.6" className="fill-ink" />, line(12, y, i === 1 ? 24 : 44), i === 1 ? gap(27, y, 44) : null])}</>,
  sentence_completion: <>{line(4, 12, 24)}{gap(28, 12, 48)}{line(4, 26, 14)}{gap(18, 26, 34)}{line(38, 26, 48)}</>,
  summary_completion: <><rect x="3" y="3" width="46" height="34" rx="3" />{line(9, 12, 43)}{line(9, 20, 18)}{gap(22, 20, 36)}{line(9, 28, 38)}</>,
  table_completion: <><rect x="3" y="4" width="46" height="32" rx="2" /><path d="M3 14.5h46M3 25.5h46M20 4v32" /><rect x="24" y="17" width="20" height="6" rx="1" className="fill-accent stroke-accent" /></>,
  flow_chart_completion: <><rect x="13" y="2" width="26" height="9" rx="2" /><rect x="13" y="16" width="26" height="9" rx="2" className="fill-accent stroke-accent" /><rect x="13" y="30" width="26" height="9" rx="2" /><path d="M26 11v5M26 25v5" /></>,
  diagram_label_completion: <><circle cx="20" cy="21" r="12" /><circle cx="20" cy="21" r="4" /><path d="M24 19l12-9" className="stroke-accent" />{gap(36, 9, 49)}</>,
  short_answer: <>{line(4, 9, 42)}<path d="M46 6v5M46 14v.5" />{gap(4, 22, 26)}{line(4, 33, 36)}</>,
};

export function QGlyph({ type }: { type: QType }) {
  return <svg viewBox="0 0 52 40" width="52" height="40" aria-hidden className="shrink-0 rounded-md fill-none stroke-ink/55 stroke-[1.6]">{SHAPES[type]}</svg>;
}

/** Hình thu nhỏ của phần viết: biểu đồ, bài luận, lá thư. */
export function TaskGlyph({ kind }: { kind: "chart" | "essay" | "letter" }) {
  return (
    <svg viewBox="0 0 52 40" width="52" height="40" aria-hidden className="shrink-0 fill-none stroke-ink/55 stroke-[1.6]">
      {kind === "chart" ? <><path d="M5 4v31h43" /><path d="M9 28l10-8 9 4 8-12 10-6" className="stroke-accent" strokeWidth="2.6" /><path d="M9 31l10-3 9-6 8 2 10-5" /></> : kind === "essay" ? <>{[6, 11, 16].map((y) => line(5, y, 47))}{gap(5, 23, 30)}{[29, 34].map((y) => line(5, y, 44))}</> : <><rect x="5" y="6" width="42" height="28" rx="2.5" /><path d="M6 8l20 15L46 8" className="stroke-accent" strokeWidth="2.4" /></>}
    </svg>
  );
}
