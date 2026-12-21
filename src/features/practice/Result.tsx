import { Link } from "react-router-dom";
import type { QuestionGroup, QType } from "@shared/schemas/practice";
import { estimateBand, markAnswer, scoreGroups } from "@shared/domain/practice";
import { QTYPES } from "@shared/domain/qtypes";
import { hms } from "@/lib/attempts";
import type { Answers } from "./Questions";

export function tally(groups: QuestionGroup[], answers: Answers): { wrong: Record<string, number>; seen: Record<string, number> } {
  const wrong: Record<string, number> = {};
  const seen: Record<string, number> = {};
  for (const g of groups)
    for (const q of g.qs) {
      const m = markAnswer(g, q, answers[q.id]);
      if (m === "blank") continue;
      seen[g.type] = (seen[g.type] ?? 0) + 1;
      if (m !== "right") wrong[g.type] = (wrong[g.type] ?? 0) + 1;
    }
  return { wrong, seen };
}

/** Kết quả nói đúng những gì đo được. Không có band khi bài bỏ trống hoặc không đủ 40 câu. */
export function Result({ skill, groups, answers, secs, retry }: { skill: "reading" | "listening"; groups: QuestionGroup[]; answers: Answers; secs?: number; retry: () => void }) {
  const s = scoreGroups(groups, answers);
  const band = estimateBand(skill, s);
  const { wrong, seen } = tally(groups, answers);
  const weak = (Object.keys(wrong) as QType[]).sort((a, b) => wrong[b]! / seen[b]! - wrong[a]! / seen[a]!);
  return (
    <section aria-labelledby="result" className="rounded-2xl bg-surface p-5 shadow-lift sm:p-6" role="status">
      <h2 id="result" className="text-2xl">{s.answered === 0 ? "Bạn chưa trả lời câu nào" : `Đúng ${s.right} trên ${s.total} câu`}</h2>
      {s.answered === 0 ? (
        <p className="mt-1">Chưa có gì để chấm. Đáp án và giải thích ở bên dưới, hoặc làm lại từ đầu.</p>
      ) : (
        <>
          <p className="mt-1 text-soft">{secs ? `Thời gian ${hms(secs)}. ` : ""}{s.answered < s.total ? `Bỏ trống ${s.total - s.answered} câu. ` : ""}<Link className="link" to="/saved/so-loi">Câu sai đã vào Sổ lỗi</Link></p>
          {s.total === 40 ? (
            band === null ? (
              <p className="mt-3">Chưa đủ câu trả lời để ước lượng band. Cần làm ít nhất 30 câu và đúng từ 10 câu.</p>
            ) : (
              <p className="mt-3 text-lg">Nếu đây là đề thật, số câu này ứng với khoảng <strong>band {band.toFixed(1)}</strong>. <span className="text-soft">Đề tự soạn chưa được chuẩn hóa độ khó{skill === "listening" ? ", lời thoại lại ngắn hơn bài thi thật" : ""}, nên chỉ xem như mốc tham khảo.</span></p>
            )
          ) : null}
          {weak.length ? (
            <>
              <h3 className="mt-5 text-lg">Nên xem lại</h3>
              <ul className="rows">
                {weak.slice(0, 3).map((t) => (
                  <li key={t} className="flex flex-wrap items-center justify-between gap-x-4 py-2">
                    <span><strong>{QTYPES[t].en}</strong>: sai {wrong[t]} trên {seen[t]} câu</span>
                    <Link className="link" to={`/${skill}/dang/${t}`}>Luyện riêng dạng này</Link>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="mt-3 font-semibold text-good">Những câu đã làm đều đúng.</p>}
        </>
      )}
      <button type="button" className="btn btn-line mt-5" onClick={retry}>Làm lại từ đầu</button>
    </section>
  );
}
