import type { Check } from "@shared/schemas/learn";

/** Câu hỏi hiểu bài. Chọn xong thấy ngay vì sao, kèm câu làm bằng chứng. */
export function Quiz({ checks, picks, onPick, evidence }: { checks: Check[]; picks: Record<string, number>; onPick: (i: number, choice: number) => void; evidence?: (line: number) => { en: string } | undefined }) {
  return (
    <ol className="space-y-7">
      {checks.map((c, i) => {
        const pick = picks[i];
        const done = pick !== undefined;
        const proof = done && c.line !== undefined ? evidence?.(c.line) : undefined;
        return (
          <li key={i}>
            <fieldset>
              <legend className="en mb-2 text-lg font-semibold" lang="en">{c.q}</legend>
              <div className="space-y-2">
                {c.options.map((o, k) => {
                  const right = done && k === c.answer;
                  const wrong = done && k === pick && k !== c.answer;
                  return (
                    <button key={k} type="button" disabled={done} onClick={() => onPick(i, k)} lang="en"
                      className={`en block min-h-11 w-full rounded-lg border-[1.5px] px-3.5 py-2.5 text-left disabled:cursor-default ${right ? "border-good bg-good-soft" : wrong ? "border-bad bg-bad-soft" : "border-line bg-surface enabled:hover:border-accent"}`}>
                      {o}
                      {right ? <span className="sr-only"> (đáp án đúng)</span> : wrong ? <span className="sr-only"> (bạn chọn, chưa đúng)</span> : null}
                    </button>
                  );
                })}
              </div>
              {done ? (
                <div className="mt-2.5" role="status">
                  <p><strong className={pick === c.answer ? "text-good" : "text-bad"}>{pick === c.answer ? "Đúng." : "Chưa đúng."}</strong> {c.why}</p>
                  {proof ? <p className="en mt-1 border-l-4 border-mark pl-3 text-soft" lang="en">{proof.en}</p> : null}
                </div>
              ) : null}
            </fieldset>
          </li>
        );
      })}
    </ol>
  );
}
