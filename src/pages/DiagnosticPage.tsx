import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiGet, apiPost } from "../lib/api";
import { AlertBanner, BandBadge, Button, Card, Tabs } from "../components/ui/Primitives";
import { Task1Visual } from "../components/charts/Task1Visual";
import { SpeakingRecorder } from "../components/speaking/SpeakingRecorder";
import type { DiagnosticPack } from "@shared/schemas/content";
import type { DiagnosticTranslation } from "@shared/schemas/bilingual";
import type { DiagnosticResult } from "@shared/schemas/user";
import { useAppContext } from "../context/AppContext";
import { useItemTranslation } from "../lib/translations";
import { BilingualModeBar, BilingualTextBlock } from "../components/bilingual/BilingualEngine";

const SUBSKILL_LABELS: Record<string, string> = {
  wt1_overview: "Writing Task 1 Overview",
  wt1_data_accuracy: "Writing Task 1 số liệu",
  wt2_argument: "Writing Task 2 phát triển ý",
  wt2_cohesion: "Writing Task 2 liên kết ý",
  reading_tfng: "Reading True/False/Not Given",
  reading_paraphrase: "Reading nhận diện Paraphrase",
  speaking_extension: "Speaking mở rộng câu trả lời",
  grammar_tenses: "Grammar chia thì",
  grammar_articles: "Grammar mạo từ",
  grammar_clauses: "Grammar câu phức",
  vocab_collocation: "Vocabulary collocations",
};

export function DiagnosticPage() {
  const { bilingualMode, setBilingualMode, beginnerSupport, setBeginnerSupport } = useAppContext();
  const { data: diagTranslation } = useItemTranslation<DiagnosticTranslation>("diagnostic-v1");
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<"quick" | "full">(
    searchParams.get("mode") === "quick" ? "quick" : "full",
  );
  const [pack, setPack] = useState<DiagnosticPack | null>(null);
  const [latest, setLatest] = useState<DiagnosticResult | null>(null);
  const [readingAnswers, setReadingAnswers] = useState<Record<string, string>>({});
  const [objectiveAnswers, setObjectiveAnswers] = useState<Record<string, string>>({});
  const [wt1Text, setWt1Text] = useState("");
  const [wt2Text, setWt2Text] = useState("");
  const [speakingTranscript, setSpeakingTranscript] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    apiGet<DiagnosticPack>("/api/diagnostic/pack").then(setPack);
    apiGet<{ result: DiagnosticResult | null }>("/api/diagnostic/latest").then((r) =>
      setLatest(r.result),
    );
  }, []);

  async function submitDiagnostic() {
    setSubmitting(true);
    try {
      const res = await apiPost<{ result: DiagnosticResult }>("/api/diagnostic/submit", {
        readingAnswers,
        objectiveAnswers,
        wt1OverviewText: wt1Text,
        wt2ParagraphText: wt2Text,
        speakingTranscript,
      });
      setLatest(res.result);
    } finally {
      setSubmitting(false);
    }
  }

  if (!pack) return <div className="p-6 text-sm">Đang tải bài kiểm tra đầu vào...</div>;

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">{pack.title}</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Chọn kiểm tra nhanh 5 phút để tìm điểm yếu ngay hoặc làm bản đầy đủ cả 5 phần. Bạn luôn có thể bỏ qua để luyện đề trực tiếp.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            tabs={[
              { id: "quick", label: "Kiểm tra nhanh (5 phút)" },
              { id: "full", label: "Bản đầy đủ (5 phần)" },
            ]}
            active={mode}
            onChange={(m) => setMode(m as "quick" | "full")}
          />
          <Link
            to="/train"
            className="min-h-[38px] inline-flex items-center px-3 py-1.5 text-xs rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)]"
          >
            Bỏ qua và luyện đề ngay
          </Link>
        </div>
      </div>

      <BilingualModeBar
        mode={bilingualMode}
        onModeChange={setBilingualMode}
        beginnerSupport={beginnerSupport}
        onBeginnerSupportChange={setBeginnerSupport}
      />

      {latest && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Hồ sơ năng lực chẩn đoán mới nhất</h2>
            <div className="flex flex-wrap gap-2">
              <BandBadge label="Reading" band={latest.estimatedBands.reading} estimated />
              <BandBadge label="Writing" band={latest.estimatedBands.writing} estimated />
              <BandBadge label="Speaking" band={latest.estimatedBands.speaking} estimated />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-sm">
            {Object.entries(latest.subskillRatings).map(([key, rating]) => (
              <div
                key={key}
                className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-between"
              >
                <span>{SUBSKILL_LABELS[key] ?? key}</span>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded ${
                    rating === "yeu"
                      ? "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200"
                      : rating === "trung_binh"
                        ? "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200"
                        : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"
                  }`}
                >
                  {rating === "yeu"
                    ? "Yếu"
                    : rating === "trung_binh"
                      ? "Trung bình"
                      : rating === "kha"
                        ? "Khá"
                        : "Vững"}
                </span>
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <Button onClick={() => navigate("/study-plan")}>Xem lộ trình cá nhân vừa tạo</Button>
          </div>
        </Card>
      )}

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">Phần 1: Ngữ pháp, từ vựng chủ động và Paraphrase</h2>
        <div className="space-y-3">
          {(mode === "quick" ? pack.objectiveItems.slice(0, 6) : pack.objectiveItems).map((item, idx) => {
            const objTr = diagTranslation?.objectiveItems.find((o) => o.id === item.id);
            return (
              <div key={item.id} className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-2 text-sm">
                <div className="font-medium">
                  Câu {idx + 1}: {item.promptVi}
                </div>
                <BilingualTextBlock
                  en={item.stimulusEn}
                  vi={objTr?.stimulusVi}
                  mode={bilingualMode}
                  beginnerSupport={beginnerSupport}
                  contextLabel={`Diagnostic ${item.id}`}
                  enClassName="text-[var(--ink-secondary)] font-editorial"
                />
                <div className="flex flex-wrap gap-2">
                  {item.options.map((opt) => (
                    <label
                      key={opt}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-[var(--border-subtle)] cursor-pointer"
                    >
                      <input
                        type="radio"
                        name={`diag-obj-${item.id}`}
                        checked={objectiveAnswers[item.id] === opt}
                        onChange={() => setObjectiveAnswers((p) => ({ ...p, [item.id]: opt }))}
                      />
                      <span>
                        {opt}
                        {bilingualMode === "bilingual" && objTr?.optionsVi?.[opt]
                          ? ` (${objTr.optionsVi[opt]})`
                          : ""}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">Phần 2: Đọc hiểu Academic Reading (TFNG & chi tiết)</h2>
        <div className="reading-prose space-y-3 p-3 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
          {pack.readingPassage.paragraphs.map((p) => {
            const paraTr = diagTranslation?.readingPassage.paragraphs.find((tp) => tp.label === p.label);
            return (
              <div key={p.label} className="space-y-1">
                <div className="text-xs font-bold text-[var(--accent-primary)]">Đoạn {p.label}</div>
                <BilingualTextBlock
                  en={p.text}
                  vi={paraTr?.vi}
                  sentences={paraTr?.sentences}
                  mode={bilingualMode}
                  beginnerSupport={beginnerSupport}
                  enableSentenceToggle
                  contextLabel={`Diagnostic Đoạn ${p.label}`}
                />
              </div>
            );
          })}
        </div>
        <div className="space-y-3">
          {(mode === "quick" ? pack.readingPassage.questions.slice(0, 4) : pack.readingPassage.questions).map((q) => {
            const opts = q.options ?? (q.type === "tfng" ? ["TRUE", "FALSE", "NOT GIVEN"] : undefined);
            const qTr = diagTranslation?.readingPassage.questions.find((tq) => tq.id === q.id);
            return (
              <div key={q.id} className="p-3 rounded border border-[var(--border-subtle)] text-sm space-y-2">
                <div className="font-medium text-xs text-[var(--ink-muted)]">Câu {q.number}</div>
                <BilingualTextBlock
                  en={q.prompt}
                  vi={qTr?.promptVi}
                  mode={bilingualMode}
                  beginnerSupport={beginnerSupport}
                  contextLabel={`Diagnostic Câu ${q.number}`}
                  enClassName="font-medium text-sm"
                />
                {opts ? (
                  <div className="flex flex-wrap gap-2">
                    {opts.map((opt) => (
                      <label key={opt} className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-[var(--border-subtle)] cursor-pointer">
                        <input
                          type="radio"
                          name={`diag-rd-${q.id}`}
                          checked={readingAnswers[q.id] === opt}
                          onChange={() => setReadingAnswers((p) => ({ ...p, [q.id]: opt }))}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={readingAnswers[q.id] ?? ""}
                    onChange={(e) => setReadingAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                    placeholder="Điền đáp án..."
                    className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                  />
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {mode === "full" && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="space-y-3">
              <h2 className="text-lg font-semibold">Phần 3: Phân tích biểu đồ và viết Overview (Task 1)</h2>
              <BilingualTextBlock
                en={pack.wt1OverviewPrompt.promptEn}
                vi={diagTranslation?.wt1PromptVi}
                mode={bilingualMode}
                beginnerSupport={beginnerSupport}
                contextLabel="Diagnostic Task 1"
                enClassName="text-sm"
              />
              {diagTranslation?.wt1Visual && bilingualMode !== "exam" && (
                <div className="text-xs rounded bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-secondary)]">
                  Biểu đồ: <strong>{diagTranslation.wt1Visual.titleVi}</strong>
                </div>
              )}
              <Task1Visual spec={pack.wt1OverviewPrompt.visualSpec} />
              <textarea
                rows={5}
                value={wt1Text}
                onChange={(e) => setWt1Text(e.target.value)}
                placeholder="Viết đoạn Introduction và Overview (khoảng 40 đến 70 từ)..."
                className="w-full p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
              />
            </Card>

            <Card className="space-y-3">
              <h2 className="text-lg font-semibold">Phần 4: Phát triển một đoạn luận điểm (Task 2)</h2>
              <p className="text-sm font-medium">{pack.wt2ParagraphPrompt.promptEn}</p>
              <p className="text-xs text-[var(--ink-secondary)]">{pack.wt2ParagraphPrompt.instructionVi}</p>
              <textarea
                rows={8}
                value={wt2Text}
                onChange={(e) => setWt2Text(e.target.value)}
                placeholder="Viết một đoạn thân bài gồm câu chủ đề, giải thích nguyên nhân/hệ quả và một ví dụ..."
                className="w-full p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
              />
            </Card>
          </div>

          <Card className="space-y-3">
            <h2 className="text-lg font-semibold">Phần 5: Trả lời Speaking đầu vào (tùy chọn thu âm)</h2>
            <AlertBanner tone="info">
              Nếu chưa bật microphone, bạn có thể gõ câu trả lời tiếng Anh tự nhiên vào khung transcript để hệ thống đánh giá độ mở rộng ý.
            </AlertBanner>
            <div className="text-sm font-medium">{pack.speakingPrompts[0]?.questionEn}</div>
            <SpeakingRecorder
              promptId="diag-speaking"
              questionText={pack.speakingPrompts[0]?.questionEn ?? ""}
              onSaveTranscript={async ({ transcript }) => {
                setSpeakingTranscript(transcript);
              }}
            />
          </Card>
        </>
      )}

      <div className="flex justify-end">
        <Button onClick={submitDiagnostic} disabled={submitting}>
          {submitting ? "Đang phân tích hồ sơ..." : "Hoàn thành kiểm tra đầu vào và tạo lộ trình"}
        </Button>
      </div>
    </div>
  );
}
