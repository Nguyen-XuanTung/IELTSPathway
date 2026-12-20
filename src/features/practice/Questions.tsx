import { useId, type ReactNode } from "react";
import type { Question, QuestionGroup } from "@shared/schemas/practice";
import { markAnswer, type Mark } from "@shared/domain/practice";
import { QTYPES } from "@shared/domain/qtypes";
import { En } from "@/ui/Lookup";

export type Answers = Record<string, string>;
export const REASONS = ["Không tìm ra chỗ cần đọc", "Hiểu sai câu trong bài", "Tự suy diễn thêm", "Không biết từ", "Đọc vội"] as const;
export const LISTEN_REASONS = ["Không nghe kịp", "Nghe ra nhưng viết sai", "Bị thông tin nhiễu", "Không biết từ", "Mất dấu đang ở câu nào"] as const;

interface Props {
  groups: QuestionGroup[];
  answers: Answers;
  onAnswer: (id: string, value: string) => void;
  /** Nhóm nào đã chấm. */
  checked: (group: number) => boolean;
  /** Chỉ hiện khi luyện: nút chấm riêng từng nhóm. */
  onCheck?: (group: number) => void;
  onEvidence?: (q: Question) => void;
  evidenceLabel?: string;
  reasons?: Record<string, string>;
  onReason?: (id: string, reason: string) => void;
  reasonList?: readonly string[];
  renderMap?: (src: string) => ReactNode;
}

export function Questions(p: Props) {
  return (
    <div className="space-y-11">
      {p.groups.map((g, i) => <Group key={i} g={g} i={i} {...p} />)}
    </div>
  );
}

const STATE: Record<Mark, string> = { right: "Đúng", wrong: "Chưa đúng", blank: "Bỏ trống", limit: "Quá số từ cho phép", spelling: "Sai chính tả" };

function Group({ g, i, answers, onAnswer, checked, onCheck, onEvidence, evidenceLabel, reasons, onReason, reasonList = REASONS, renderMap }: Props & { g: QuestionGroup; i: number }) {
  const done = checked(i);
  const name = useId();
  const first = g.qs[0]!.n;
  const last = g.qs.at(-1)!.n;
  const answered = g.qs.filter((q) => answers[q.id]?.trim()).length;
  return (
    <section aria-label={`Câu ${first} đến ${last}`}>
      <h3 className="text-xl">Questions {first}{last > first ? `–${last}` : ""}</h3>
      <p className="en mt-1 font-semibold" lang="en">{g.en}</p>
      <p className="text-soft">{g.viNote}</p>
      {g.title ? <p className="en mt-4 text-lg font-semibold" lang="en">{g.title}</p> : null}
      {g.map && renderMap ? <div className="mt-4">{renderMap(g.map)}</div> : null}
      {g.options?.some((o) => o.t) ? (
        <ul className="mt-4 rounded-lg border border-line bg-surface px-4 py-2.5">
          {g.options.map((o) => <li key={o.k} className="flex gap-3 py-1"><strong className="w-7 shrink-0">{o.k}</strong><span className="en" lang="en">{o.t}</span></li>)}
        </ul>
      ) : null}
      <ol className="mt-4 space-y-5">
        {g.qs.map((q, k) => {
          const mark = done ? markAnswer(g, q, answers[q.id]) : null;
          const same = k > 0 && JSON.stringify(g.qs[k - 1]!.ctx) === JSON.stringify(q.ctx);
          return (
            <li key={q.id} id={`q-${q.id}`} className="scroll-mt-32">
              {q.ctx && !same ? <p className="en mb-1 text-soft" lang="en">{q.ctx.join(" · ")}</p> : null}
              <div className="flex gap-3">
                <span className={`mt-0.5 inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded px-1 font-semibold ${mark === "right" ? "bg-good text-page" : mark ? "bg-bad text-page" : "bg-sunken"}`}>{q.n}</span>
                <div className="min-w-0 flex-1">
                  <Field g={g} q={q} name={`${name}-${k}`} value={answers[q.id] ?? ""} disabled={done} onChange={(v) => onAnswer(q.id, v)} />
                  {mark ? <Feedback g={g} q={q} mark={mark} given={answers[q.id]} onEvidence={onEvidence} evidenceLabel={evidenceLabel} reason={reasons?.[q.id]} onReason={onReason} list={reasonList} /> : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {onCheck && !done ? (
        <button type="button" className="btn btn-line mt-5" disabled={!answered} onClick={() => onCheck(i)}>{answered < g.qs.length && answered ? `Chấm nhóm này (còn ${g.qs.length - answered} câu trống)` : "Chấm nhóm này"}</button>
      ) : null}
    </section>
  );
}

function Field({ g, q, name, value, disabled, onChange }: { g: QuestionGroup; q: Question; name: string; value: string; disabled: boolean; onChange: (v: string) => void }) {
  const kind = QTYPES[g.type].kind;
  if (kind === "text") {
    const input = (
      <input
        className="field en inline-block h-10 min-h-10 w-44 max-w-full px-2.5 py-1 align-middle disabled:opacity-100" lang="en" autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false}
        aria-label={`Câu ${q.n}`} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
      />
    );
    const parts = q.prompt.split("____");
    if (parts.length < 2) return <div><p className="en mb-2" lang="en">{q.prompt}</p>{input}</div>;
    return <p className="en leading-[2.6rem]" lang="en">{parts[0]}{input}{parts.slice(1).join("…")}</p>;
  }
  if (g.options) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="en min-w-[12rem] flex-1" lang="en">{q.prompt}</p>
        <select className="field w-auto min-w-24 font-semibold disabled:opacity-100" aria-label={`Câu ${q.n}: ${q.prompt}`} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
          <option value="">Chọn</option>
          {g.options.map((o) => <option key={o.k} value={o.k}>{o.k}</option>)}
        </select>
      </div>
    );
  }
  const options = q.options ?? (g.type === "ynng" ? ["YES", "NO", "NOT GIVEN"] : ["TRUE", "FALSE", "NOT GIVEN"]).map((k) => ({ k, t: "" }));
  const compact = !q.options;
  return (
    <fieldset disabled={disabled}>
      <legend className="en mb-2.5" lang="en">{q.prompt}</legend>
      <div className={compact ? "flex flex-wrap gap-2" : "space-y-2"}>
        {options.map((o) => {
          const on = value === o.k;
          const right = disabled && q.accepted.includes(o.k);
          return (
            <label key={o.k} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border-[1.5px] px-3.5 py-2 has-focus-visible:outline-3 has-focus-visible:outline-accent ${right ? "border-good bg-good-soft" : on && disabled ? "border-bad bg-bad-soft" : on ? "border-accent bg-accent-soft" : "border-line bg-surface"} ${disabled ? "cursor-default" : "hover:border-accent"}`}>
              <input type="radio" className="sr-only" name={name} value={o.k} checked={on} onChange={() => onChange(o.k)} />
              <strong className={compact ? "text-[0.95rem]" : "w-4"}>{o.k}</strong>{o.t ? <span className="en" lang="en">{o.t}</span> : null}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Feedback({ g, q, mark, given, onEvidence, evidenceLabel, reason, onReason, list }: { g: QuestionGroup; q: Question; mark: Mark; given?: string; onEvidence?: (q: Question) => void; evidenceLabel?: string; reason?: string; onReason?: (id: string, r: string) => void; list: readonly string[] }) {
  const opt = (q.options ?? g.options)?.find((o) => o.k === q.accepted[0]);
  const answer = QTYPES[g.type].kind === "text" ? q.accepted.join(" hoặc ") : `${q.accepted[0]}${opt?.t ? `. ${opt.t}` : ""}`;
  return (
    <div className="mt-2.5 border-l-4 border-mark pl-3.5">
      <p>
        <strong className={mark === "right" ? "text-good" : "text-bad"}>{STATE[mark]}.</strong>{" "}
        {mark === "right" ? null : <>Đáp án: <strong className="en" lang="en">{answer}</strong>.{mark === "spelling" ? ` Bạn viết “${given}”, trong thi thật câu này mất điểm.` : mark === "limit" ? " Thừa một từ cũng mất điểm." : ""}</>}
      </p>
      <p className="mt-1">{q.why}</p>
      {q.pairs?.length ? (
        <ul className="mt-2 space-y-1">
          {q.pairs.map(([a, b]) => <li key={a + b}><span className="text-soft">Diễn đạt lại:</span> <En className="font-semibold">{a}</En> <span aria-label="trong bài là">↔</span> <En className="font-semibold">{b}</En></li>)}
        </ul>
      ) : null}
      {q.trap ? <p className="mt-2"><span className="font-semibold">Chỗ dễ nhầm:</span> {q.trap}</p> : null}
      {q.vi ? <p className="mt-1 text-soft">Câu hỏi: {q.vi}</p> : null}
      <div className="mt-1 flex flex-wrap items-center gap-x-4">
        {onEvidence && (q.quote || q.para || q.line !== undefined) ? <button type="button" className="btn btn-text -ml-2" onClick={() => onEvidence(q)}>{evidenceLabel ?? `Xem trong đoạn ${q.para ?? ""}`}</button> : null}
        {mark !== "right" && onReason ? (
          <label className="text-soft">
            <span className="sr-only">Vì sao sai câu {q.n}</span>
            <select className="field min-h-10 w-auto py-1" value={reason ?? ""} onChange={(e) => onReason(q.id, e.target.value)}>
              <option value="">Mình sai vì…</option>
              {list.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
        ) : null}
      </div>
    </div>
  );
}
