import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import { BilingualModeBar, BilingualTextBlock } from "../components/bilingual/BilingualEngine";
import { ArrowRight } from "lucide-react";
import { apiGet } from "../lib/api";
import type { BandBoosterStrategy, PlateauBottleneck } from "@shared/domain/bandImprovement";
import { AlertBanner, Card } from "../components/ui/Primitives";

export function BandBoosterPage() {
  const { bilingualMode, setBilingualMode, beginnerSupport, setBeginnerSupport } = useAppContext();
  const [bottlenecks, setBottlenecks] = useState<PlateauBottleneck[]>([]);
  const [strategies, setStrategies] = useState<BandBoosterStrategy[]>([]);
  const [skillFilter, setSkillFilter] = useState("all");
  const [criterionFilter, setCriterionFilter] = useState("all");
  const [answers, setAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    apiGet<{
      bottlenecks: PlateauBottleneck[];
      strategies: BandBoosterStrategy[];
    }>("/api/learning/band-improvement").then((res) => {
      setBottlenecks(res.bottlenecks ?? []);
      setStrategies(res.strategies ?? []);
    });
  }, []);

  const visibleStrategies = strategies.filter((st) => {
    if (skillFilter !== "all" && st.skill !== skillFilter) return false;
    if (criterionFilter !== "all" && st.criterion !== criterionFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="pb-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Band Booster từ 5.5 lên 7.5+</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Tổng hợp chiến thuật thực chiến theo từng kỹ năng và tiêu chí chấm điểm để gỡ đúng điểm làm mất band.
          </p>
        </div>
        <Link
          to="/playbook"
          className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[var(--accent-primary)] text-[var(--accent-primary)] text-xs font-semibold hover:bg-[var(--bg-subtle)]"
        >
          <span>Mở My Playbook & Bộ khung</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <AlertBanner tone="info">
        Không có từ vựng hiếm, câu mẫu học thuộc hay mẹo đơn lẻ nào bảo đảm tăng band. Điểm số tăng khi bạn bỏ đúng lỗi đang mất điểm và luyện viết lại hoặc nói lại trên đề thật.
      </AlertBanner>

      <BilingualModeBar
        mode={bilingualMode}
        onModeChange={setBilingualMode}
        beginnerSupport={beginnerSupport}
        onBeginnerSupportChange={setBeginnerSupport}
      />

      {bottlenecks.length > 0 && (
        <Card className="space-y-3 border-[var(--accent-primary)]">
          <h2 className="text-base font-bold text-[var(--semantic-warn)]">
            Điểm nghẽn từ bài làm gần đây của bạn ({bottlenecks.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {bottlenecks.map((bn) => (
              <div key={bn.id} className="p-3 rounded bg-[var(--bg-subtle)] space-y-1.5">
                <div className="font-semibold text-sm">{bn.titleVi}</div>
                <p className="text-[var(--ink-secondary)]">{bn.evidenceVi}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {bn.chain.slice(0, 3).map((step) => (
                    <Link
                      key={step.stepNumber}
                      to={step.route}
                      className="px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--accent-primary)] font-medium"
                    >
                      {step.labelVi}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { id: "all", label: "Tất cả kỹ năng" },
            { id: "writing_task_1", label: "Writing Task 1" },
            { id: "writing_task_2", label: "Writing Task 2" },
            { id: "reading", label: "Reading" },
            { id: "speaking", label: "Speaking" },
          ].map((sk) => (
            <button
              key={sk.id}
              type="button"
              onClick={() => setSkillFilter(sk.id)}
              className={`min-h-[38px] px-3 py-1 rounded border cursor-pointer ${
                skillFilter === sk.id
                  ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                  : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
              }`}
            >
              {sk.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Lọc tiêu chí"
          value={criterionFilter}
          onChange={(e) => setCriterionFilter(e.target.value)}
          className="min-h-[38px] px-3 py-1 text-xs rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
        >
          <option value="all">Mọi tiêu chí chấm</option>
          <option value="TA">Task Achievement (TA)</option>
          <option value="TR">Task Response (TR)</option>
          <option value="CC">Coherence &amp; Cohesion (CC)</option>
          <option value="LR">Lexical Resource (LR)</option>
          <option value="GRA">Grammatical Range (GRA)</option>
          <option value="FC">Fluency &amp; Coherence (FC)</option>
          <option value="Reading">Reading Accuracy</option>
        </select>
      </div>

      <div className="space-y-4">
        {visibleStrategies.map((st) => {
          const chosen = answers[st.id] ?? "";
          const isOk = chosen !== "" && chosen === st.quickCheck.correctAnswer;
          return (
            <Card key={st.id} className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono-num text-[var(--accent-primary)] font-semibold">
                  {st.criterion} | {st.bandJump}
                </div>
                <Link
                  to={st.practiceRoute}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  <span>{st.practiceLabelVi}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <h2 className="text-base font-bold">{st.titleVi}</h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                <div className="p-2.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  <div className="font-semibold text-[var(--semantic-error)] mb-1">Vấn đề thường gặp</div>
                  <div className="text-[var(--ink-secondary)]">{st.problemVi}</div>
                </div>
                <div className="p-2.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  <div className="font-semibold text-[var(--semantic-warn)] mb-1">Vì sao ảnh hưởng điểm</div>
                  <div className="text-[var(--ink-secondary)]">{st.whyImpactVi}</div>
                </div>
                <div className="p-2.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  <div className="font-semibold text-[var(--semantic-ok)] mb-1">Cách khắc phục ngay</div>
                  <div className="text-[var(--ink-secondary)]">{st.howToFixVi}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded bg-[var(--bg-subtle)] border-l-4 border-[var(--semantic-error)] space-y-1.5">
                  <div className="font-semibold">Trước khi sửa</div>
                  <BilingualTextBlock
                    en={st.beforeEn}
                    vi={st.beforeVi}
                    mode={bilingualMode}
                    beginnerSupport={beginnerSupport}
                    contextLabel={`Band Booster: ${st.titleVi}`}
                    enClassName="font-editorial text-xs leading-relaxed"
                  />
                </div>
                <div className="p-2.5 rounded bg-[var(--bg-subtle)] border-l-4 border-[var(--semantic-ok)] space-y-1.5">
                  <div className="font-semibold">Sau khi sửa</div>
                  <BilingualTextBlock
                    en={st.afterEn}
                    vi={st.afterVi}
                    mode={bilingualMode}
                    beginnerSupport={beginnerSupport}
                    contextLabel={`Band Booster: ${st.titleVi}`}
                    enClassName="font-editorial text-xs leading-relaxed"
                  />
                </div>
              </div>

              <div className="p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs space-y-2">
                <div className="font-semibold">Bài tập áp dụng nhanh: {st.quickCheck.promptVi}</div>
                <div className="flex flex-wrap gap-2">
                  {st.quickCheck.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswers((p) => ({ ...p, [st.id]: opt }))}
                      className={`min-h-[38px] px-3 py-1.5 rounded border text-left cursor-pointer ${
                        chosen === opt
                          ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                          : "bg-[var(--bg-surface)] border-[var(--border-strong)]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {chosen && (
                  <div className={isOk ? "text-[var(--semantic-ok)]" : "text-[var(--semantic-error)]"}>
                    <strong>{isOk ? "Chính xác. " : `Đáp án đúng: ${st.quickCheck.correctAnswer}. `}</strong>
                    {st.quickCheck.explanationVi}
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
