import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";
import type { SentenceLabExercise } from "@shared/schemas/visuals";
import { normalizeAnswer } from "@shared/utils/text";
import { apiGet, apiPost } from "../lib/api";
import { AlertBanner, Button, Card, DifficultyTag, Tabs } from "../components/ui/Primitives";

interface PersonalErrorRow {
  id: string;
  original_text: string;
  category: string;
  correction: string;
  explanation_vi: string;
  skill: string;
}

const LAB_CATEGORIES: { id: string; label: string }[] = [
  { id: "all", label: "Tất cả (195)" },
  { id: "simple_sentence", label: "Câu đơn vững chắc" },
  { id: "compound_sentence", label: "Câu ghép mạch lạc" },
  { id: "complex_sentence", label: "Câu phức chuẩn xác" },
  { id: "error_correction", label: "Sửa lỗi điển hình" },
  { id: "vi_to_en", label: "Dịch Việt sang Anh" },
  { id: "sentence_combining", label: "Nối hai câu rời" },
  { id: "sentence_rewrite", label: "Viết lại giữ nguyên nghĩa" },
  { id: "paraphrase", label: "Paraphrase tự nhiên" },
  { id: "argument_expansion", label: "Mở rộng ý từ câu ngắn" },
  { id: "topic_sentence", label: "Viết Topic Sentence" },
  { id: "explanation_sentence", label: "Viết câu giải thích vì sao" },
  { id: "example_sentence", label: "Viết câu ví dụ gắn kết" },
  { id: "full_paragraph", label: "Hoàn thiện cả đoạn" },
];

export function SentenceParagraphLabPage() {
  const [searchParams] = useSearchParams();
  const initialCat = searchParams.get("category");
  const validInitialCat =
    initialCat && LAB_CATEGORIES.some((c) => c.id === initialCat) ? initialCat : "all";
  const [tab, setTab] = useState<"lab" | "errors">("lab");
  const [category, setCategory] = useState(validInitialCat);
  const [items, setItems] = useState<SentenceLabExercise[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [userDraft, setUserDraft] = useState("");
  const [showCompare, setShowCompare] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<string>("");

  const [personalErrors, setPersonalErrors] = useState<PersonalErrorRow[]>([]);
  const [errorDrafts, setErrorDrafts] = useState<Record<string, string>>({});
  const [errorChecked, setErrorChecked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    apiGet<{ items: SentenceLabExercise[] }>(`/api/content/writing-lab?category=${encodeURIComponent(category)}`)
      .then((res) => {
        setItems(res.items ?? []);
        setSelectedIdx(0);
        setUserDraft("");
        setShowCompare(false);
        setSubmitStatus("");
      })
      .catch(() => setItems([]));
  }, [category]);

  useEffect(() => {
    apiGet<{ items: PersonalErrorRow[] }>("/api/errors")
      .then((res) => setPersonalErrors(res.items ?? []))
      .catch(() => setPersonalErrors([]));
  }, []);

  const current = items[selectedIdx];

  async function handleSubmitLab() {
    if (!current || !userDraft.trim()) return;
    const normUser = normalizeAnswer(userDraft);
    const matchesModel =
      current.acceptableAnswers.some((ans) => normalizeAnswer(ans) === normUser) ||
      normUser === normalizeAnswer(current.clearExampleEn) ||
      normUser === normalizeAnswer(current.flexibleExampleEn);
    const hasReasonableLength = userDraft.trim().split(/\s+/).length >= Math.max(5, Math.floor(current.clearExampleEn.split(/\s+/).length * 0.5));
    const passed = matchesModel || hasReasonableLength;

    setShowCompare(true);
    try {
      await apiPost("/api/writing/sentence-lab/attempt", {
        exerciseId: current.id,
        exerciseType: current.category,
        userText: userDraft.trim(),
        passed,
      });
      setSubmitStatus(
        matchesModel
          ? "Câu của bạn khớp sát với bản chuẩn học thuật và đã được lưu vào hồ sơ luyện tập."
          : "Đã lưu bài viết lại của bạn. Hãy đối chiếu từng cụm từ với mức Rõ ràng và Linh hoạt bên dưới.",
      );
    } catch {
      setSubmitStatus("Đã hiển thị phần đối chiếu bên dưới.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="pb-3 border-b border-[var(--border-subtle)] space-y-1">
        <h1 className="text-2xl font-bold">Phòng luyện câu và đoạn văn (Sentence &amp; Paragraph Lab)</h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          Rèn từ câu đơn vững ngữ pháp, nối ý mạch lạc đến hoàn chỉnh đoạn văn học thuật trước khi viết bài dài.
        </p>
      </div>

      <Tabs
        tabs={[
          { id: "lab", label: "Luyện viết theo 13 dạng bài" },
          { id: "errors", label: `Sửa lại lỗi của chính bạn (${personalErrors.length})` },
        ]}
        active={tab}
        onChange={(id) => setTab(id as "lab" | "errors")}
      />

      {tab === "lab" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {LAB_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`text-xs px-2.5 py-1 rounded border cursor-pointer ${
                  category === c.id
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)] font-medium"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {!current ? (
            <AlertBanner tone="info">Đang tải bài tập luyện câu trong nhóm đã chọn...</AlertBanner>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-4 space-y-2 max-h-[540px] overflow-y-auto pr-1">
                {items.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedIdx(idx);
                      setUserDraft("");
                      setShowCompare(false);
                      setSubmitStatus("");
                    }}
                    className={`w-full text-left p-3 rounded border text-xs space-y-1 cursor-pointer ${
                      idx === selectedIdx
                        ? "bg-[var(--bg-subtle)] border-[var(--accent-primary)]"
                        : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--ink-primary)]">{item.title}</span>
                      <DifficultyTag band={item.difficulty} />
                    </div>
                    <div className="text-[var(--ink-muted)] line-clamp-2">{item.promptInput}</div>
                  </button>
                ))}
              </div>

              <Card className="lg:col-span-8 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                  <div>
                    <div className="text-xs font-semibold text-[var(--accent-primary)]">{current.category}</div>
                    <h2 className="text-lg font-bold">{current.title}</h2>
                  </div>
                  <DifficultyTag band={current.difficulty} />
                </div>

                <div className="p-3 rounded bg-[var(--bg-subtle)] text-sm space-y-1">
                  <div className="font-semibold">Nhiệm vụ của bạn:</div>
                  <div>{current.instructionVi}</div>
                  <div className="font-editorial text-base text-[var(--ink-primary)] pt-1 border-t border-[var(--border-subtle)]">
                    {current.promptInput}
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="sentence-lab-input" className="block text-xs font-semibold">
                    Tự viết lại phiên bản rõ ràng và chính xác của bạn:
                  </label>
                  <textarea
                    id="sentence-lab-input"
                    rows={3}
                    value={userDraft}
                    onChange={(e) => setUserDraft(e.target.value)}
                    placeholder="Gõ câu hoặc đoạn tiếng Anh của bạn tại đây..."
                    className="w-full p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={handleSubmitLab}>Kiểm tra và lưu bài viết lại</Button>
                    <Button variant="secondary" onClick={() => setShowCompare((s) => !s)}>
                      {showCompare ? "Ẩn bảng so sánh 3 mức" : "Xem bảng so sánh 3 mức"}
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={selectedIdx >= items.length - 1}
                      onClick={() => {
                        setSelectedIdx((i) => Math.min(items.length - 1, i + 1));
                        setUserDraft("");
                        setShowCompare(false);
                        setSubmitStatus("");
                      }}
                    >
                      <span>Bài tiếp theo</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {submitStatus && <AlertBanner tone="ok">{submitStatus}</AlertBanner>}

                {showCompare && (
                  <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)] text-sm">
                    <div className="grid md:grid-cols-3 gap-3">
                      <div className="p-3 rounded border border-[var(--semantic-error)]/40 bg-[var(--bg-subtle)] space-y-1">
                        <div className="text-xs font-semibold text-[var(--semantic-error)]">
                          Mức 1: Câu yếu (hay gặp ở 5.5)
                        </div>
                        <div className="font-editorial">{current.weakExampleEn}</div>
                      </div>
                      <div className="p-3 rounded border border-[var(--accent-secondary)]/40 bg-[var(--bg-subtle)] space-y-1">
                        <div className="text-xs font-semibold text-[var(--accent-secondary)]">
                          Mức 2: Rõ ràng, đúng ngữ pháp (6.5)
                        </div>
                        <div className="font-editorial">{current.clearExampleEn}</div>
                      </div>
                      <div className="p-3 rounded border border-[var(--semantic-ok)]/50 bg-[var(--bg-subtle)] space-y-1">
                        <div className="text-xs font-semibold text-[var(--semantic-ok)]">
                          Mức 3: Tự nhiên, linh hoạt (7.5)
                        </div>
                        <div className="font-editorial">{current.flexibleExampleEn}</div>
                      </div>
                    </div>
                    <div className="p-3 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--ink-primary)]">
                      <strong>Tại sao cách viết mới tốt hơn:</strong> {current.whyBetterVi}
                    </div>
                  </div>
                )}
              </Card>
            </div>
          )}
        </div>
      )}

      {tab === "errors" && (
        <div className="space-y-3">
          {personalErrors.length === 0 ? (
            <AlertBanner tone="info">
              Bạn chưa có lỗi nào trong Sổ lỗi sai. Khi luyện Writing, Grammar hoặc Reading và làm sai câu nào, lỗi sẽ tự động xuất hiện ở đây để bạn viết lại thành câu đúng.
            </AlertBanner>
          ) : (
            personalErrors.slice(0, 20).map((err) => {
              const draft = errorDrafts[err.id] ?? "";
              const checked = errorChecked[err.id] ?? false;
              const ok = normalizeAnswer(draft) === normalizeAnswer(err.correction);
              return (
                <Card key={err.id} className="space-y-2 text-sm">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--semantic-error)]">
                      Lỗi gốc ({err.category} - {err.skill})
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setErrorDrafts((p) => ({ ...p, [err.id]: "" }));
                        setErrorChecked((p) => ({ ...p, [err.id]: false }));
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Viết lại lần nữa</span>
                    </Button>
                  </div>
                  <div className="text-[var(--semantic-error)]">{err.original_text}</div>
                  <div className="text-xs text-[var(--ink-secondary)]">{err.explanation_vi}</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setErrorDrafts((p) => ({ ...p, [err.id]: e.target.value }))}
                      placeholder="Gõ lại câu đã sửa hoàn chỉnh..."
                      className="flex-1 px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        setErrorChecked((p) => ({ ...p, [err.id]: true }));
                        await apiPost("/api/writing/sentence-lab/attempt", {
                          exerciseId: `err-${err.id}`,
                          exerciseType: "error_correction",
                          userText: draft,
                          passed: ok,
                        }).catch(() => {});
                      }}
                    >
                      Kiểm tra
                    </Button>
                  </div>
                  {checked && (
                    <div className={ok ? "text-xs text-[var(--semantic-ok)] flex items-center gap-1" : "text-xs text-[var(--ink-primary)]"}>
                      {ok && <CheckCircle2 className="w-4 h-4" />}
                      <span>
                        {ok ? "Chính xác hoàn toàn. " : "Đối chiếu câu sửa chuẩn: "}
                        <strong>{err.correction}</strong>
                      </span>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
