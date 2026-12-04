import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  BookOpen,
  HelpCircle,
  Eye,
  AlertTriangle,
  Sparkles,
  Dumbbell,
} from "lucide-react";
import type { GrammarLesson } from "@shared/schemas/content";
import type { GrammarTranslation } from "@shared/schemas/bilingual";
import type { GrammarVisualSpec } from "@shared/schemas/visuals";
import { getLessonKnowledgeNode } from "@shared/domain/knowledgeMap";
import { normalizeAnswer } from "@shared/utils/text";
import { apiGet, apiPost } from "../../lib/api";
import { useItemTranslation } from "../../lib/translations";
import { BilingualModeBar, BilingualTextBlock } from "../bilingual/BilingualEngine";
import { GrammarVisualSvg } from "../visuals/GrammarVisualSvg";
import { AlertBanner, Button, Card } from "../ui/Primitives";
import { useAppContext } from "../../context/AppContext";

const CONCEPT_GLOSSARY: { term: string; meaningVi: string; exampleVi: string }[] = [
  {
    term: "Thesis statement (Câu luận điểm tổng)",
    meaningVi: "Là câu cuối của phần Mở bài Task 2, nói rõ em đứng về phía nào hoặc bài viết sẽ bàn hai ý gì.",
    exampleVi: "Ví dụ: While online learning saves travel time, face-to-face classes build stronger communication habits.",
  },
  {
    term: "Topic sentence (Câu chủ đề đoạn văn)",
    meaningVi: "Là câu đầu tiên của mỗi đoạn thân bài, tóm tắt đúng một ý chính của cả đoạn đó.",
    exampleVi: "Ví dụ: One primary drawback of car dependency is severe air pollution in urban centres.",
  },
  {
    term: "Relative clause (Mệnh đề quan hệ)",
    meaningVi: "Là cụm đi sau danh từ, bắt đầu bằng who, which, that, where để nói rõ hơn người hoặc vật vừa nhắc tới mà không phải tách thành câu rời.",
    exampleVi: "Ví dụ: Policies that subsidise solar panels help households cut electricity bills.",
  },
  {
    term: "Finite verb (Động từ chia thì làm nòng cốt câu)",
    meaningVi: "Là động từ chính của câu phải chia theo chủ ngữ và thời gian (quá khứ, hiện tại, bị động), giúp câu đứng vững đúng ngữ pháp.",
    exampleVi: "Sai: Students living in dormitories facing noise. Đúng: Students living in dormitories face noise.",
  },
  {
    term: "Transitive vs Intransitive verb (Động từ có tân ngữ và không tân ngữ)",
    meaningVi: "Động từ có tân ngữ đi thẳng tới đối tượng (discuss the issue, NOT discuss about). Động từ không tân ngữ tự đứng một mình (increase, rise) nên không bao giờ chia bị động.",
    exampleVi: "Sai: Prices were increased sharply. Đúng: Prices increased sharply.",
  },
  {
    term: "Coherence & Cohesion (Mạch lạc và liên kết)",
    meaningVi: "Coherence là ý nối tiếp hợp lý để người đọc hiểu ngay; Cohesion là cách dùng từ nối, đại từ (they, this, such policies) để câu trước dính với câu sau tự nhiên.",
    exampleVi: "Không phải nhồi thật nhiều từ nối nặng như Furthermore, Moreover ở mọi đầu câu.",
  },
  {
    term: "Paraphrase (Diễn đạt lại cùng ý)",
    meaningVi: "Giữ nguyên ý nghĩa câu gốc nhưng thay bằng cấu trúc hoặc cụm từ tự nhiên khác, không thay từng chữ theo kiểu từ đồng nghĩa gượng gạo.",
    exampleVi: "Gốc: young children spend too much time on screens -> Diễn đạt lại: excessive screen use among young children.",
  },
  {
    term: "Collocation (Cụm từ đi chung tự nhiên)",
    meaningVi: "Những cặp từ người bản ngữ luôn ghép với nhau, không dịch từng chữ tiếng Việt.",
    exampleVi: "Nói commit a crime, heavy traffic, pose a threat; không nói do a crime hay strong traffic.",
  },
  {
    term: "Inference (Suy luận từ chi tiết bài đọc)",
    meaningVi: "Điều không viết nguyên văn từng chữ nhưng chắc chắn suy ra được từ bằng chứng ngay trong đoạn văn Reading.",
    exampleVi: "Đoạn văn nói dự án bị hoãn ba lần vì thiếu vốn -> suy ra khó khăn tài chính làm chậm tiến độ.",
  },
  {
    term: "Overview (Đoạn tổng quan Task 1)",
    meaningVi: "Đoạn tóm tắt xu hướng tăng giảm và điểm nổi bật nhất của biểu đồ, tuyệt đối chưa đưa con số chi tiết.",
    exampleVi: "Ví dụ: Overall, solar output rose steadily while coal consumption declined across the period.",
  },
];

const STEP_LABELS = [
  "1. Giải thích từ gốc",
  "2. Ví dụ đơn giản",
  "3. Phân tích ví dụ",
  "4. Bài tập có hướng dẫn",
  "5. Kiểm tra mức hiểu",
  "6. Chữa lỗi chi tiết",
  "7. Tự làm lại câu sai",
  "8. Bài mới cùng cấu trúc",
  "9. Vận dụng độc lập",
  "10. Lịch ôn tập",
];

export function MasteryLessonRunner({
  lesson,
  onFinished,
}: {
  lesson: GrammarLesson;
  onFinished?: (masteryScore: number) => void;
}) {
  const { openTutor, bilingualMode, setBilingualMode, beginnerSupport, setBeginnerSupport } =
    useAppContext();
  const { data: grammarTr } = useItemTranslation<GrammarTranslation>(lesson.id);
  const [step, setStep] = useState(1);
  const [guidedInputs, setGuidedInputs] = useState<Record<string, string>>({});
  const [guidedChecked, setGuidedChecked] = useState(false);

  const [conceptAnswers, setConceptAnswers] = useState<Record<string, string>>({});
  const [conceptChecked, setConceptChecked] = useState(false);

  const [errorInputs, setErrorInputs] = useState<Record<string, string>>({});
  const [errorChecked, setErrorChecked] = useState(false);
  const [redoInputs, setRedoInputs] = useState<Record<string, string>>({});

  const [similarInputs, setSimilarInputs] = useState<Record<string, string>>({});
  const [similarChecked, setSimilarChecked] = useState(false);

  const [independentText, setIndependentText] = useState("");
  const [independentChecked, setIndependentChecked] = useState(false);
  const [masteryScore, setMasteryScore] = useState<number | null>(null);

  const [helpPanel, setHelpPanel] = useState<
    "none" | "not_understood" | "from_scratch" | "simpler_example" | "visual" | "why_wrong" | "apply_ielts" | "glossary"
  >("none");
  const [visualSpecs, setVisualSpecs] = useState<GrammarVisualSpec[]>([]);
  const [visualLoading, setVisualLoading] = useState(false);
  const [visualCheckAns, setVisualCheckAns] = useState<Record<string, string>>({});

  useEffect(() => {
    setVisualSpecs([]);
    setHelpPanel("none");
  }, [lesson.id]);

  async function openVisualAid() {
    if (helpPanel === "visual") {
      setHelpPanel("none");
      return;
    }
    setHelpPanel("visual");
    if (visualSpecs.length === 0) {
      setVisualLoading(true);
      try {
        const res = await apiGet<{ items: GrammarVisualSpec[] }>(
          `/api/content/visuals/grammar?lessonId=${encodeURIComponent(lesson.id)}`,
        );
        setVisualSpecs(res.items ?? []);
      } catch {
        setVisualSpecs([]);
      } finally {
        setVisualLoading(false);
      }
    }
  }

  async function persistProgress(targetStep: number, completed: boolean, score: number) {
    try {
      await apiPost("/api/learning/lesson-progress", {
        lessonId: lesson.id,
        skill: "grammar",
        currentStep: targetStep,
        completed,
        masteryScore: score,
      });
    } catch {
      // keep smooth local progression
    }
  }

  async function logMissedError(original: string, correction: string, explanation: string, cat: string) {
    try {
      await apiPost("/api/errors", {
        originalText: original,
        category: cat || "other",
        correction,
        explanationVi: explanation,
        context: `Grammar: ${lesson.title}`,
        skill: "grammar",
        severity: "medium",
      });
    } catch {
      // non-blocking
    }
  }

  function handleCheckConcept() {
    setConceptChecked(true);
    for (const q of lesson.conceptChecks) {
      const ans = conceptAnswers[q.id] ?? "";
      if (normalizeAnswer(ans) !== normalizeAnswer(q.correctAnswer)) {
        logMissedError(
          `${q.questionVi} (chọn: ${ans || "trống"})`,
          q.correctAnswer,
          q.explanationVi,
          "other",
        );
      }
    }
  }

  function handleCheckErrors() {
    setErrorChecked(true);
    for (const item of lesson.errorFixes) {
      const ans = errorInputs[item.id] ?? "";
      if (normalizeAnswer(ans) !== normalizeAnswer(item.correctedSentence)) {
        logMissedError(item.faultySentence, item.correctedSentence, item.explanationVi, item.errorCategory);
      }
    }
  }

  async function completeMasteryCheck() {
    setIndependentChecked(true);
    let hits = 0;
    let total = 0;

    for (const g of lesson.guidedExercises) {
      total++;
      if (normalizeAnswer(guidedInputs[g.id] ?? "") === normalizeAnswer(g.correctAnswer)) hits++;
    }
    for (const c of lesson.conceptChecks) {
      total++;
      if (normalizeAnswer(conceptAnswers[c.id] ?? "") === normalizeAnswer(c.correctAnswer)) hits++;
    }
    for (const e of lesson.errorFixes) {
      total++;
      const attempt = redoInputs[e.id] || errorInputs[e.id] || "";
      if (normalizeAnswer(attempt) === normalizeAnswer(e.correctedSentence)) hits++;
    }
    for (const s of lesson.similarDrills) {
      total++;
      const ans = normalizeAnswer(similarInputs[s.id] ?? "");
      if (s.acceptableEnglish.some((acc) => normalizeAnswer(acc) === ans)) hits++;
    }

    const lowerIndep = independentText.toLowerCase();
    const kwMatched = lesson.independentKeywords.some((kw) => lowerIndep.includes(kw.toLowerCase()));
    total++;
    if (independentText.trim().length >= 25 && kwMatched) hits++;

    const score = Math.round((hits / Math.max(1, total)) * 100);
    setMasteryScore(score);
    await persistProgress(10, score >= 75, score);
    onFinished?.(score);
  }

  function goStep(next: number) {
    setStep(next);
    persistProgress(next, false, masteryScore ?? Math.min(60, next * 6));
  }

  const knowledgeNode = getLessonKnowledgeNode(lesson.id, lesson.category);

  const actualWrongItems: { label: string; userAnswer: string; expected: string; explanation: string }[] = [];
  for (const g of lesson.guidedExercises) {
    const val = (guidedInputs[g.id] ?? "").trim();
    if ((guidedChecked || val !== "") && normalizeAnswer(val) !== normalizeAnswer(g.correctAnswer)) {
      actualWrongItems.push({
        label: `Bước 4 (${g.promptVi})`,
        userAnswer: val || "Chưa điền",
        expected: g.correctAnswer,
        explanation: g.explanationVi,
      });
    }
  }
  for (const c of lesson.conceptChecks) {
    const val = (conceptAnswers[c.id] ?? "").trim();
    if ((conceptChecked || val !== "") && normalizeAnswer(val) !== normalizeAnswer(c.correctAnswer)) {
      actualWrongItems.push({
        label: `Bước 5 (${c.questionVi})`,
        userAnswer: val || "Chưa chọn",
        expected: c.correctAnswer,
        explanation: c.explanationVi,
      });
    }
  }
  for (const e of lesson.errorFixes) {
    const val = (errorInputs[e.id] ?? "").trim();
    if ((errorChecked || val !== "") && normalizeAnswer(val) !== normalizeAnswer(e.correctedSentence)) {
      actualWrongItems.push({
        label: `Bước 6 (${e.faultySentence})`,
        userAnswer: val || "Chưa sửa",
        expected: e.correctedSentence,
        explanation: e.explanationVi,
      });
    }
  }

  return (
    <div className="space-y-4">
      <BilingualModeBar
        mode={bilingualMode}
        onModeChange={setBilingualMode}
        beginnerSupport={beginnerSupport}
        onBeginnerSupportChange={setBeginnerSupport}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
        <div className="flex flex-wrap gap-1">
          {STEP_LABELS.map((label, idx) => {
            const num = idx + 1;
            const active = num === step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => goStep(num)}
                className={`text-xs px-2.5 py-1 rounded border cursor-pointer ${
                  active
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)] font-medium"
                    : num < step
                      ? "bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-strong)]"
                      : "bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--border-subtle)]"
                }`}
              >
                {num}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setHelpPanel((p) => (p === "glossary" ? "none" : "glossary"))}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Giải thích thuật ngữ IELTS</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              openTutor({
                skill: "grammar",
                itemId: lesson.id,
                itemTitle: lesson.title,
              })
            }
          >
            Hỏi gia sư về bước này
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 p-2.5 rounded-md bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
        <Button
          variant={helpPanel === "not_understood" ? "secondary" : "ghost"}
          size="sm"
          onClick={() => setHelpPanel((p) => (p === "not_understood" ? "none" : "not_understood"))}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Tôi chưa hiểu</span>
        </Button>
        <Button
          variant={helpPanel === "from_scratch" ? "secondary" : "ghost"}
          size="sm"
          onClick={() => setHelpPanel((p) => (p === "from_scratch" ? "none" : "from_scratch"))}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Giải thích lại từ đầu</span>
        </Button>
        <Button
          variant={helpPanel === "simpler_example" ? "secondary" : "ghost"}
          size="sm"
          onClick={() => setHelpPanel((p) => (p === "simpler_example" ? "none" : "simpler_example"))}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Cho ví dụ dễ hơn</span>
        </Button>
        <Button
          variant={helpPanel === "visual" ? "secondary" : "ghost"}
          size="sm"
          onClick={openVisualAid}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Giải thích bằng hình ảnh</span>
        </Button>
        <Button
          variant={helpPanel === "why_wrong" ? "secondary" : "ghost"}
          size="sm"
          onClick={() => setHelpPanel((p) => (p === "why_wrong" ? "none" : "why_wrong"))}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Tại sao tôi sai?</span>
        </Button>
        <Link
          to={`/writing/sentence-lab?category=${encodeURIComponent(knowledgeNode.sentenceLabCategory)}`}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-surface)] border border-transparent hover:border-[var(--border-subtle)]"
        >
          <Dumbbell className="w-3.5 h-3.5" />
          <span>Luyện thêm dạng này</span>
        </Link>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setConceptAnswers({});
            setConceptChecked(false);
            setHelpPanel("none");
            goStep(5);
          }}
        >
          <span>Kiểm tra lại kiến thức</span>
        </Button>
        <Button
          variant={helpPanel === "apply_ielts" ? "secondary" : "ghost"}
          size="sm"
          onClick={() => setHelpPanel((p) => (p === "apply_ielts" ? "none" : "apply_ielts"))}
        >
          <span>Áp dụng vào đề IELTS</span>
        </Button>
      </div>

      {helpPanel === "glossary" && (
        <Card className="bg-[var(--bg-subtle)] space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm">Từ điển thuật ngữ tiếng Việt dễ hiểu (cho người band 5.5)</h4>
            <Button variant="ghost" size="sm" onClick={() => setHelpPanel("none")}>
              Đóng
            </Button>
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {CONCEPT_GLOSSARY.map((item) => (
              <div key={item.term} className="p-2.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs space-y-1">
                <div className="font-semibold text-[var(--accent-primary)]">{item.term}</div>
                <div className="text-[var(--ink-primary)]">{item.meaningVi}</div>
                <div className="text-[var(--ink-muted)]">{item.exampleVi}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {helpPanel === "not_understood" && (
        <Card className="bg-[var(--bg-subtle)] space-y-2.5 text-sm">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold">Nhìn ví dụ đơn giản trước rồi mới suy ra quy tắc</h4>
            <Button variant="ghost" size="sm" onClick={() => setHelpPanel("none")}>
              Đóng
            </Button>
          </div>
          <div className="p-3 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2 text-xs">
            <div className="font-editorial text-sm font-semibold text-[var(--accent-primary)]">
              Ví dụ cụ thể: {knowledgeNode.simpleExampleFirst.exampleEn}
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[var(--ink-primary)] m-0">
              {knowledgeNode.simpleExampleFirst.partsVi.map((part) => (
                <li key={part}>{part}</li>
              ))}
            </ul>
            <div className="pt-1 border-t border-[var(--border-subtle)] text-[var(--ink-secondary)]">
              <strong>Tóm gọn quy tắc sau khi nhìn ví dụ:</strong> {knowledgeNode.simpleExampleFirst.ruleTakeawayVi}
            </div>
          </div>
        </Card>
      )}

      {helpPanel === "from_scratch" && (
        <Card className="bg-[var(--bg-subtle)] space-y-2.5 text-sm">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold">Đi lại từ gốc kiến thức nền (Bản đồ 6 bước)</h4>
            <Button variant="ghost" size="sm" onClick={() => setHelpPanel("none")}>
              Đóng
            </Button>
          </div>
          <div className="p-3 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2 text-xs">
            <div>
              <strong>Nếu thấy hổng nền, hãy mở lại các bài gốc sau:</strong>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {knowledgeNode.rootLessonIds.map((rl) => (
                  <Link
                    key={rl.id}
                    to={`/grammar/${rl.id}`}
                    className="px-2 py-1 rounded border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    {rl.id}: {rl.titleVi}
                  </Link>
                ))}
              </div>
            </div>
            <ol className="list-decimal pl-5 space-y-1 text-[var(--ink-primary)] m-0">
              {knowledgeNode.reteachSixStepsVi.map((stepText) => (
                <li key={stepText}>{stepText}</li>
              ))}
            </ol>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setHelpPanel("none");
                goStep(1);
              }}
            >
              Về Bước 1 của bài này
            </Button>
          </div>
        </Card>
      )}

      {helpPanel === "simpler_example" && (
        <Card className="bg-[var(--bg-subtle)] space-y-2.5 text-sm">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold">Ví dụ đơn giản nhất để nhìn là hiểu ngay</h4>
            <Button variant="ghost" size="sm" onClick={() => setHelpPanel("none")}>
              Đóng
            </Button>
          </div>
          {lesson.examples.slice(0, 2).map((ex, i) => (
            <div key={i} className="p-3 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1 text-xs">
              <div className="text-[var(--semantic-ok)]">
                <strong>Câu đúng đơn giản:</strong> {ex.correct}
              </div>
              <div className="text-[var(--semantic-error)]">
                <strong>Câu hay viết sai:</strong> {ex.incorrect}
              </div>
              <div className="text-[var(--ink-secondary)]">{ex.analysisVi}</div>
            </div>
          ))}
        </Card>
      )}

      {helpPanel === "visual" && (
        <Card className="bg-[var(--bg-subtle)] space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold">Sơ đồ minh họa ngữ pháp</h4>
            <Button variant="ghost" size="sm" onClick={() => setHelpPanel("none")}>
              Đóng
            </Button>
          </div>
          {visualLoading ? (
            <div className="text-xs text-[var(--ink-muted)]">Đang tải sơ đồ minh họa...</div>
          ) : visualSpecs.length === 0 ? (
            <div className="text-xs text-[var(--ink-secondary)]">
              Chưa có sơ đồ riêng cho bài này. Em có thể xem lại phần đối chiếu câu đúng và sai ở Bước 2 và Bước 3.
            </div>
          ) : (
            <div className="space-y-4">
              {visualSpecs.map((spec) => {
                const chosen = visualCheckAns[spec.id] ?? "";
                const checkedOk = chosen !== "" && chosen === spec.miniCheck.correctAnswer;
                return (
                  <div key={spec.id} className="space-y-2">
                    <GrammarVisualSvg spec={spec} />
                    <div className="p-2.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs space-y-2">
                      <div className="text-[var(--ink-secondary)]">{spec.explanationVi}</div>
                      <div className="font-medium text-[var(--ink-primary)]">{spec.miniCheck.questionVi}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {spec.miniCheck.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setVisualCheckAns((p) => ({ ...p, [spec.id]: opt }))}
                            className={`px-2.5 py-1 rounded border cursor-pointer ${
                              chosen === opt
                                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                                : "bg-[var(--bg-canvas)] border-[var(--border-strong)]"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {chosen && (
                        <div className={checkedOk ? "text-[var(--semantic-ok)]" : "text-[var(--semantic-error)]"}>
                          {checkedOk ? "Chính xác. " : `Chưa đúng, đáp án là: ${spec.miniCheck.correctAnswer}. `}
                          {spec.miniCheck.explanationVi}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {helpPanel === "why_wrong" && (
        <Card className="bg-[var(--bg-subtle)] space-y-2.5 text-sm">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold">Phân tích đúng chỗ bạn vừa làm sai</h4>
            <Button variant="ghost" size="sm" onClick={() => setHelpPanel("none")}>
              Đóng
            </Button>
          </div>
          {actualWrongItems.length > 0 ? (
            <div className="space-y-2">
              {actualWrongItems.map((w, idx) => (
                <div key={idx} className="p-2.5 rounded bg-[var(--bg-surface)] border border-[var(--semantic-error)] text-xs space-y-1">
                  <div className="font-semibold">{w.label}</div>
                  <div>
                    <span className="text-[var(--semantic-error)]">Bạn nhập: {w.userAnswer}</span> {"->"}{" "}
                    <span className="text-[var(--semantic-ok)] font-medium">Đúng là: {w.expected}</span>
                  </div>
                  <div className="text-[var(--ink-secondary)]">{w.explanation}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-[var(--ink-secondary)]">
              Bạn chưa làm sai câu nào ở phiên hiện tại. Bên dưới là các bẫy phổ biến của người Việt với chủ điểm này:
            </div>
          )}
          <ul className="list-disc pl-5 text-xs space-y-1 text-[var(--ink-primary)]">
            {lesson.vietnameseTrapsVi.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
          {lesson.errorFixes.slice(0, 2).map((ef) => (
            <div key={ef.id} className="p-2.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs space-y-1">
              <div className="text-[var(--semantic-error)]">
                <strong>Lỗi điển hình:</strong> {ef.faultySentence}
              </div>
              <div className="text-[var(--semantic-ok)]">
                <strong>Sửa đúng:</strong> {ef.correctedSentence}
              </div>
              <div className="text-[var(--ink-secondary)]">{ef.explanationVi}</div>
            </div>
          ))}
        </Card>
      )}

      {helpPanel === "apply_ielts" && (
        <Card className="bg-[var(--bg-subtle)] space-y-2.5 text-sm">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold">Đưa kiến thức này vào bài thi IELTS thật</h4>
            <Button variant="ghost" size="sm" onClick={() => setHelpPanel("none")}>
              Đóng
            </Button>
          </div>
          <p className="text-xs text-[var(--ink-primary)]">{lesson.usageContextVi}</p>
          <div className="flex flex-wrap gap-2">
            {knowledgeNode.relatedIeltsRoutes.map((rt) => (
              <Link
                key={rt.route}
                to={rt.route}
                className="px-2.5 py-1 rounded bg-[var(--bg-surface)] border border-[var(--accent-primary)] text-xs text-[var(--accent-primary)]"
              >
                {rt.labelVi}
              </Link>
            ))}
            <Button
              size="sm"
              onClick={() => {
                setHelpPanel("none");
                goStep(9);
              }}
            >
              Mở Bước 9 tự viết câu vận dụng ngay
            </Button>
          </div>
        </Card>
      )}

      <Card>
        <div className="text-xs font-semibold text-[var(--accent-primary)] mb-2">
          {STEP_LABELS[step - 1]}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Bản chất kiến thức và hoàn cảnh sử dụng</h3>
            <p className="whitespace-pre-line text-[var(--ink-primary)]">{lesson.explanationVi}</p>
            <div className="p-3.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-sm">
              <div className="font-semibold mb-1">Khi nào dùng trong IELTS:</div>
              <div>{lesson.usageContextVi}</div>
            </div>
            <div className="space-y-1.5">
              <div className="text-sm font-semibold">Lỗi người Việt hay mắc:</div>
              <ul className="list-disc pl-5 text-sm text-[var(--ink-secondary)] space-y-1">
                {lesson.vietnameseTrapsVi.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold">Ví dụ đối chiếu đúng và sai</h3>
            {lesson.examples.map((ex, i) => {
              const exTr = grammarTr?.examples[i];
              return (
                <div key={i} className="p-3.5 border border-[var(--border-subtle)] rounded space-y-2 text-sm">
                  <div className="text-[var(--semantic-ok)]">
                    <strong>Đúng:</strong>
                    <BilingualTextBlock
                      en={ex.correct}
                      vi={exTr?.vi}
                      mode={bilingualMode}
                      beginnerSupport={beginnerSupport}
                      contextLabel={`Grammar ${lesson.id}`}
                      enClassName="text-[var(--semantic-ok)] font-medium mt-0.5"
                    />
                  </div>
                  <div className="text-[var(--semantic-error)]">
                    <strong>Sai:</strong> {ex.incorrect}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold">Phân tích chi tiết từng ví dụ</h3>
            {lesson.examples.map((ex, i) => {
              const exTr = grammarTr?.examples[i];
              return (
                <div key={i} className="p-3.5 border border-[var(--border-subtle)] rounded space-y-2 text-sm">
                  <BilingualTextBlock
                    en={ex.correct}
                    vi={exTr?.vi}
                    mode={bilingualMode}
                    beginnerSupport={beginnerSupport}
                    contextLabel={`Grammar ${lesson.id}`}
                    enClassName="font-medium"
                  />
                  <div className="text-[var(--ink-secondary)]">{ex.analysisVi}</div>
                </div>
              );
            })}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Bài tập có hướng dẫn từng bước</h3>
            {lesson.guidedExercises.map((g, i) => {
              const userVal = guidedInputs[g.id] ?? "";
              const isOk = normalizeAnswer(userVal) === normalizeAnswer(g.correctAnswer);
              const geTr = grammarTr?.guidedExercises.find((item) => item.id === g.id);
              return (
                <div key={g.id} className="p-3.5 border border-[var(--border-subtle)] rounded space-y-2 text-sm">
                  <div className="font-medium">
                    Câu {i + 1}: {g.promptVi}
                  </div>
                  {g.sentenceEn && g.sentenceEn !== "___" ? (
                    <div className="bg-[var(--bg-subtle)] p-2.5 rounded">
                      <BilingualTextBlock
                        en={g.sentenceEn}
                        vi={geTr?.sentenceVi}
                        mode={bilingualMode}
                        beginnerSupport={beginnerSupport}
                        isSubmitted={guidedChecked}
                        contextLabel={`Grammar Exercise ${g.id}`}
                        enClassName="font-mono text-xs"
                      />
                    </div>
                  ) : (
                    geTr?.sentenceVi &&
                    (bilingualMode === "bilingual" || guidedChecked) && (
                      <div className="text-xs text-[var(--ink-secondary)] bg-[var(--bg-subtle)] p-2 rounded">
                        Nghĩa câu chuẩn: {geTr.sentenceVi}
                      </div>
                    )
                  )}
                  <div className="text-xs text-[var(--ink-muted)]">Gợi ý: {g.hintVi}</div>
                  {g.options ? (
                    <div className="flex flex-wrap gap-2">
                      {g.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setGuidedInputs((p) => ({ ...p, [g.id]: opt }))}
                          className={`px-3 py-1 rounded border text-sm text-left cursor-pointer ${
                            userVal === opt
                              ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                              : "bg-[var(--bg-canvas)] border-[var(--border-strong)]"
                          }`}
                        >
                          <span>{opt}</span>
                          {bilingualMode === "bilingual" && geTr?.optionsVi?.[opt] && (
                            <span className="block text-[11px] opacity-85">{geTr.optionsVi[opt]}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={userVal}
                      onChange={(e) => setGuidedInputs((p) => ({ ...p, [g.id]: e.target.value }))}
                      placeholder="Nhập đáp án..."
                      className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                    />
                  )}
                  {guidedChecked && (
                    <div className={isOk ? "text-[var(--semantic-ok)]" : "text-[var(--semantic-error)]"}>
                      {isOk ? "Chính xác. " : `Đáp án đúng: ${g.correctAnswer}. `}
                      {g.explanationVi}
                    </div>
                  )}
                </div>
              );
            })}
            <Button variant="secondary" size="sm" onClick={() => setGuidedChecked(true)}>
              Kiểm tra bài tập hướng dẫn
            </Button>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Kiểm tra mức độ hiểu bản chất</h3>
            {lesson.conceptChecks.map((q, i) => {
              const chosen = conceptAnswers[q.id] ?? "";
              const isOk = normalizeAnswer(chosen) === normalizeAnswer(q.correctAnswer);
              return (
                <div key={q.id} className="p-3.5 border border-[var(--border-subtle)] rounded space-y-2 text-sm">
                  <div className="font-medium">
                    Câu {i + 1}: {q.questionVi}
                  </div>
                  <div className="space-y-1.5">
                    {q.options.map((opt) => (
                      <label key={opt} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name={q.id}
                          checked={chosen === opt}
                          onChange={() => setConceptAnswers((p) => ({ ...p, [q.id]: opt }))}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                  {conceptChecked && (
                    <div className={isOk ? "text-[var(--semantic-ok)]" : "text-[var(--semantic-error)]"}>
                      {isOk ? "Đúng. " : `Chưa đúng (đáp án: ${q.correctAnswer}). `}
                      {q.explanationVi}
                    </div>
                  )}
                </div>
              );
            })}
            <Button variant="secondary" size="sm" onClick={handleCheckConcept}>
              Kiểm tra đáp án
            </Button>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Tìm và sửa lỗi sai thường gặp</h3>
            {lesson.errorFixes.map((ef, i) => {
              const val = errorInputs[ef.id] ?? "";
              const ok = normalizeAnswer(val) === normalizeAnswer(ef.correctedSentence);
              const efTr = grammarTr?.errorFixes.find((item) => item.id === ef.id);
              return (
                <div key={ef.id} className="p-3.5 border border-[var(--border-subtle)] rounded space-y-2 text-sm">
                  <div className="space-y-1">
                    <strong>Câu sai {i + 1}:</strong>{" "}
                    <span className="text-[var(--semantic-error)]">{ef.faultySentence}</span>
                    {efTr?.wrongMeaningVi && (bilingualMode === "bilingual" || errorChecked) && (
                      <div className="text-xs text-[var(--ink-secondary)]">
                        Vấn đề: {efTr.wrongMeaningVi}
                      </div>
                    )}
                  </div>
                  <input
                    type="text"
                    value={val}
                    onChange={(e) => setErrorInputs((p) => ({ ...p, [ef.id]: e.target.value }))}
                    placeholder="Viết lại câu đã sửa đúng..."
                    className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                  />
                  {errorChecked && (
                    <div className={ok ? "text-[var(--semantic-ok)] space-y-1" : "text-[var(--semantic-error)] space-y-1"}>
                      <div>
                        <strong>Câu đúng:</strong> {ef.correctedSentence}
                      </div>
                      {efTr?.rightVi && (
                        <div className="text-xs text-[var(--ink-primary)]">
                          <strong>Nghĩa câu đúng:</strong> {efTr.rightVi}
                        </div>
                      )}
                      <div className="text-[var(--ink-secondary)]">{ef.explanationVi}</div>
                    </div>
                  )}
                </div>
              );
            })}
            <Button variant="secondary" size="sm" onClick={handleCheckErrors}>
              Chữa lỗi chi tiết
            </Button>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Tự viết lại hoàn chỉnh không nhìn gợi ý</h3>
            <p className="text-sm text-[var(--ink-secondary)]">
              Hãy tự gõ lại toàn bộ các câu đã sửa ở Bước 6 từ trí nhớ để củng cố phản xạ chính xác.
            </p>
            {lesson.errorFixes.map((ef) => {
              const val = redoInputs[ef.id] ?? "";
              const ok = normalizeAnswer(val) === normalizeAnswer(ef.correctedSentence);
              return (
                <div key={ef.id} className="p-3.5 border border-[var(--border-subtle)] rounded space-y-2 text-sm">
                  <div className="text-xs text-[var(--ink-muted)]">Câu gốc có lỗi: {ef.faultySentence}</div>
                  <input
                    type="text"
                    value={val}
                    onChange={(e) => setRedoInputs((p) => ({ ...p, [ef.id]: e.target.value }))}
                    placeholder="Tự viết lại câu đúng..."
                    className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                  />
                  {val.trim() !== "" && (
                    <div className={ok ? "text-[var(--semantic-ok)] text-xs" : "text-[var(--ink-muted)] text-xs"}>
                      {ok ? "Khớp chuẩn xác." : "Kiểm tra kỹ lại dấu câu, mạo từ hoặc thì động từ."}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {step === 8 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Bài tập mới cùng cấu trúc (Dịch Việt sang Anh)</h3>
            {lesson.similarDrills.map((sd, i) => {
              const val = similarInputs[sd.id] ?? "";
              const ok = sd.acceptableEnglish.some((acc) => normalizeAnswer(acc) === normalizeAnswer(val));
              return (
                <div key={sd.id} className="p-3.5 border border-[var(--border-subtle)] rounded space-y-2 text-sm">
                  <div className="font-medium">
                    Câu {i + 1}: {sd.vietnamese}
                  </div>
                  <input
                    type="text"
                    value={val}
                    onChange={(e) => setSimilarInputs((p) => ({ ...p, [sd.id]: e.target.value }))}
                    placeholder="Dịch sang tiếng Anh học thuật..."
                    className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                  />
                  {similarChecked && (
                    <div className={ok ? "text-[var(--semantic-ok)]" : "text-[var(--ink-secondary)]"}>
                      <div>
                        <strong>Đáp án tham khảo:</strong> {sd.acceptableEnglish[0]}
                      </div>
                      <div className="text-xs">{sd.keyStructureNoteVi}</div>
                    </div>
                  )}
                </div>
              );
            })}
            <Button variant="secondary" size="sm" onClick={() => setSimilarChecked(true)}>
              Đối chiếu bản dịch
            </Button>
          </div>
        )}

        {step === 9 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Kiểm tra vận dụng độc lập vào IELTS</h3>
            <p className="text-sm">{lesson.independentPromptVi}</p>
            <textarea
              rows={4}
              value={independentText}
              onChange={(e) => setIndependentText(e.target.value)}
              placeholder="Viết câu hoặc đoạn ngắn bằng tiếng Anh của bạn..."
              className="w-full p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
            />
            <div className="flex items-center gap-3">
              <Button onClick={completeMasteryCheck}>Chấm mức thành thạo bài học</Button>
            </div>
            {independentChecked && (
              <div className="space-y-3 pt-2">
                <AlertBanner tone={masteryScore !== null && masteryScore >= 75 ? "ok" : "warn"}>
                  Mức độ thành thạo đo được: <strong className="font-mono-num">{masteryScore ?? 0}%</strong>.{" "}
                  {masteryScore !== null && masteryScore >= 75
                    ? "Bạn đã nắm chắc cấu trúc này và có thể chuyển sang bài tiếp theo."
                    : "Điểm vận dụng còn dưới 75%. Bạn vẫn có thể tự do học bài khác, nhưng nên làm lại Bước 6 và 8 trước khi đánh dấu thành thạo."}
                </AlertBanner>
                <div className="p-3 rounded bg-[var(--bg-subtle)] text-sm">
                  <strong>Câu mẫu đối chiếu:</strong> {lesson.independentModelEn}
                </div>
              </div>
            )}
          </div>
        )}

        {step === 10 && (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[var(--semantic-ok)]" />
              Đã lên lịch ôn tập và ghi nhận hồ sơ
            </h3>
            <p className="text-sm text-[var(--ink-secondary)]">
              Tiến độ bài học và mức thành thạo ({masteryScore ?? "chưa kiểm tra cuối bài"}%) đã được lưu vào cơ sở dữ liệu. Hệ thống sẽ nhắc bạn ôn lại sau {lesson.reviewIntervalDays} ngày và các câu làm sai ở Bước 5/6 đã được đưa vào Sổ lỗi sai.
            </p>
            <Button variant="secondary" size="sm" onClick={() => setStep(1)}>
              <RotateCcw className="w-4 h-4" />
              <span>Học lại từ Bước 1</span>
            </Button>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
          <Button variant="ghost" disabled={step <= 1} onClick={() => goStep(step - 1)}>
            Quay lại bước trước
          </Button>
          {step < 10 && (
            <Button onClick={() => goStep(step + 1)}>
              <span>Bước tiếp theo</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
