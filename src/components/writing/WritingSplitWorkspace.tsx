import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Save, Sparkles, History, Eye, EyeOff, ArrowRight } from "lucide-react";
import type { WritingTask1Item, WritingTask2Item } from "@shared/schemas/content";
import type {
  WritingTask1Translation,
  WritingTask2Translation,
} from "@shared/schemas/bilingual";
import type { WritingTask2IdeaMap } from "@shared/schemas/visuals";
import type { WritingReviewPayload } from "@shared/schemas/ai";
import { countIeltsWords, diffWords } from "@shared/utils/text";
import { apiGet, apiPost } from "../../lib/api";
import { useItemTranslation } from "../../lib/translations";
import {
  BilingualModeBar,
  BilingualTextBlock,
  TopErrorList,
} from "../bilingual/BilingualEngine";
import { AlertBanner, BandBadge, BookmarkButton, Button, Card, DifficultyTag, Tabs, Timer } from "../ui/Primitives";
import { Task1Visual } from "../charts/Task1Visual";
import { IdeaBuilderPanel } from "./IdeaBuilderPanel";
import { ManualGeminiUltraModal } from "./ManualGeminiUltraModal";
import { PlaybookWritingAssistant } from "../playbook/PlaybookWritingAssistant";
import { useAppContext } from "../../context/AppContext";

type WritingItem = WritingTask1Item | (WritingTask2Item & { ideaMap?: WritingTask2IdeaMap | null });

const TASK1_GUIDED_MODES: { id: string; label: string; guideVi: string }[] = [
  { id: "read_chart", label: "Đọc biểu đồ trước khi viết", guideVi: "Xác định đơn vị đo, mốc thời gian (quá khứ hay tương lai để chọn thì), đối tượng cao nhất/thấp nhất trước khi gõ một chữ nào." },
  { id: "key_features", label: "Chọn số liệu nổi bật", guideVi: "Chỉ chọn khoảng 30 đến 40 phần trăm con số tiêu biểu nhất (đỉnh, đáy, điểm đảo chiều, chênh lệch lớn nhất), bỏ qua số trung bình ít biến động." },
  { id: "overview", label: "Viết Overview", guideVi: "Bắt đầu bằng Overall. Tóm tắt 2 đặc điểm lớn nhất (xu hướng tăng giảm và đối tượng dẫn đầu) trong 2 câu. Tuyệt đối chưa đưa số liệu chi tiết vào đây." },
  { id: "grouping", label: "Nhóm số liệu", guideVi: "Chia nhóm thông minh thành 2 đoạn Body: nhóm tăng cùng chiều hoặc giá trị cao vào Body 1, nhóm còn lại vào Body 2." },
  { id: "body1", label: "Viết Body 1", guideVi: "Mở đầu Body 1 bằng đối tượng nổi bật nhất, nêu số đầu kỳ, mốc biến động chính và số cuối kỳ kèm phép so sánh cụ thể." },
  { id: "body2", label: "Viết Body 2", guideVi: "Mở đầu Body 2 bằng từ chuyển hướng phù hợp (By contrast / Turning to...), mô tả nhóm còn lại và chỉ ra mối liên hệ với Body 1." },
  { id: "full_essay", label: "Viết toàn bài", guideVi: "Kết hợp 4 đoạn: Introduction (2 câu trở lại), Overview (2 câu), Body 1 (3 đến 4 câu), Body 2 (3 đến 4 câu). Đạt tối thiểu 150 từ." },
  { id: "fix_flaws", label: "Sửa bài mẫu lỗi", guideVi: "Kiểm tra lại xem bạn có viết nhầm từ sang thể bị động cho động từ tăng giảm (was increased -> increased) hoặc thiếu đơn vị phần trăm/năm hay chưa." },
];

export function WritingSplitWorkspace({ item }: { item: WritingItem }) {
  const { openTutor, bilingualMode, setBilingualMode, beginnerSupport, setBeginnerSupport } =
    useAppContext();
  const { data: translation } = useItemTranslation<
    WritingTask1Translation | WritingTask2Translation
  >(item.id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isTask1 = item.skill === "writing_task_1";

  const initialMode = searchParams.get("mode");
  const initialSection = searchParams.get("section");
  const urlMinutes = Number(searchParams.get("minutes") ?? 0);

  const [section, setSection] = useState<"full" | "intro" | "overview" | "body">(
    initialSection === "intro" || initialSection === "overview" || initialSection === "body"
      ? initialSection
      : "full",
  );

  const minWords =
    section === "intro"
      ? 25
      : section === "overview"
        ? 40
        : section === "body"
          ? 70
          : isTask1
            ? 150
            : 250;
  const durationSec = urlMinutes > 0 ? urlMinutes * 60 : isTask1 ? 20 * 60 : 40 * 60;

  const [mode, setMode] = useState<"study" | "independent" | "exam">(
    initialMode === "exam" || initialMode === "independent" ? initialMode : "study",
  );
  const [draftId, setDraftId] = useState<string>("");
  const [firstDraft, setFirstDraft] = useState<string>("");
  const [text, setText] = useState<string>("");
  const [outline, setOutline] = useState<Record<string, string>>({
    intro: "",
    overviewOrThesis: "",
    body1: "",
    body2: "",
  });
  const [hintLevel, setHintLevel] = useState<number>(0);
  const [showModel, setShowModel] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const [showFullAnalysis, setShowFullAnalysis] = useState(false);
  const [revisions, setRevisions] = useState<{ id: string; version_number: number; word_count: number; text_snapshot: string; created_at: string }[]>([]);
  const [review, setReview] = useState<WritingReviewPayload | null>(null);
  const [savingStatus, setSavingStatus] = useState<string>("");
  const [ultraOpen, setUltraOpen] = useState(false);
  const [timerRunning, setTimerRunning] = useState(initialMode === "exam");
  const [task1GuideMode, setTask1GuideMode] = useState<string>("read_chart");
  const [mobilePane, setMobilePane] = useState<"prompt" | "editor">("prompt");

  const wordCount = countIeltsWords(text);

  useEffect(() => {
    let active = true;
    async function loadExisting() {
      try {
        const res = await apiGet<{
          draft: { id: string; first_draft: string; current_text: string; outline_json: string } | null;
          revisions: { id: string; version_number: number; word_count: number; text_snapshot: string; created_at: string }[];
          reviews: { review_json: string }[];
        }>(`/api/writing/draft/${item.id}`);
        if (!active) return;
        if (res.draft) {
          setDraftId(res.draft.id);
          setFirstDraft(res.draft.first_draft || res.draft.current_text);
          setText(res.draft.current_text);
          try {
            setOutline(JSON.parse(res.draft.outline_json || "{}"));
          } catch {
            // ignore
          }
          setRevisions(res.revisions);
          if (res.reviews[0]) {
            setReview(JSON.parse(res.reviews[0].review_json) as WritingReviewPayload);
          }
        } else {
          const localCrashGuard = localStorage.getItem(`writing-guard-${item.id}`);
          if (localCrashGuard) setText(localCrashGuard);
        }
      } catch {
        // fallback to localStorage
      }
    }
    loadExisting();
    return () => {
      active = false;
    };
  }, [item.id]);

  // Debounced autosave to SQLite + instant localStorage guard
  useEffect(() => {
    localStorage.setItem(`writing-guard-${item.id}`, text);
    if (!text.trim()) return;
    const id = window.setTimeout(async () => {
      try {
        const res = await apiPost<{ draftId: string; firstDraft: string }>("/api/writing/draft", {
          id: draftId || undefined,
          taskId: item.id,
          taskType: item.skill,
          mode: mode === "exam" ? "exam" : "study",
          outline,
          text,
          saveRevision: false,
        });
        setDraftId(res.draftId);
        if (!firstDraft) setFirstDraft(res.firstDraft);
        setSavingStatus("Đã tự lưu nháp");
      } catch {
        setSavingStatus("Đã lưu tạm trên trình duyệt");
      }
    }, 900);
    return () => window.clearTimeout(id);
  }, [text, outline, item.id, item.skill, mode, draftId, firstDraft]);

  async function saveSnapshotRevision() {
    const res = await apiPost<{ draftId: string; firstDraft: string }>("/api/writing/draft", {
      id: draftId || undefined,
      taskId: item.id,
      taskType: item.skill,
      mode: mode === "exam" ? "exam" : "study",
      outline,
      text,
      saveRevision: true,
    });
    setDraftId(res.draftId);
    setFirstDraft(res.firstDraft);
    const reloaded = await apiGet<{
      revisions: { id: string; version_number: number; word_count: number; text_snapshot: string; created_at: string }[];
    }>(`/api/writing/draft/${item.id}`);
    setRevisions(reloaded.revisions);
    setSavingStatus("Đã lưu phiên bản mới");
  }

  async function evaluateEssay() {
    const saved = await apiPost<{ draftId: string; firstDraft: string }>("/api/writing/draft", {
      id: draftId || undefined,
      taskId: item.id,
      taskType: item.skill,
      mode: mode === "exam" ? "exam" : "study",
      outline,
      text,
      saveRevision: true,
    });
    setDraftId(saved.draftId);
    const res = await apiPost<{ review: WritingReviewPayload }>("/api/writing/evaluate", {
      draftId: saved.draftId,
      taskId: item.id,
      taskType: item.skill,
      essayText: text,
      preferLive: true,
    });
    setReview(res.review);
  }

  async function openSimilarTask() {
    if (isTask1) {
      const res = await apiGet<{ items: { id: string }[] }>(
        `/api/content/writing-task-1?chartType=${encodeURIComponent(item.chartType)}`,
      );
      const next = res.items.find((x) => x.id !== item.id) ?? res.items[0];
      if (next) navigate(`/writing/workspace/task-1/${next.id}?mode=independent`);
    } else {
      const res = await apiGet<{ items: { id: string }[] }>(
        `/api/content/writing-task-2?questionType=${encodeURIComponent(item.questionType)}`,
      );
      const next = res.items.find((x) => x.id !== item.id) ?? res.items[0];
      if (next) navigate(`/writing/workspace/task-2/${next.id}?mode=independent`);
    }
  }

  const diffTokens = showDiff && firstDraft ? diffWords(firstDraft, text) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">{item.title}</h1>
            <DifficultyTag band={item.difficulty} />
          </div>
          <div className="text-xs text-[var(--ink-muted)]">
            {isTask1 ? "Academic Writing Task 1 (tối thiểu 150 từ)" : "Academic Writing Task 2 (tối thiểu 250 từ)"}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            tabs={[
              { id: "study", label: "Có hướng dẫn" },
              { id: "independent", label: "Tự luyện độc lập" },
              { id: "exam", label: "Thi thử" },
            ]}
            active={mode}
            onChange={(m) => {
              const nextMode = m as "study" | "independent" | "exam";
              setMode(nextMode);
              if (nextMode !== "study") {
                setShowModel(false);
                setHintLevel(0);
              }
              if (nextMode === "exam") {
                setTimerRunning(true);
              }
            }}
          />
          <Timer initialSeconds={durationSec} running={timerRunning} />
          <Button variant="secondary" size="sm" onClick={() => setTimerRunning((r) => !r)}>
            {timerRunning ? "Tạm dừng đồng hồ" : "Bắt đầu tính giờ"}
          </Button>
          <BookmarkButton
            itemId={item.id}
            skill={item.skill}
            title={item.title}
            route={`/writing/workspace/${item.skill === "writing_task_1" ? "task-1" : "task-2"}/${item.id}`}
          />
        </div>
      </div>

      <BilingualModeBar
        mode={bilingualMode}
        onModeChange={setBilingualMode}
        beginnerSupport={beginnerSupport}
        onBeginnerSupportChange={setBeginnerSupport}
        lockExamMode={mode === "exam"}
      />

      {/* Mobile pane toggle between prompt/chart and editor */}
      <div className="lg:hidden sticky top-14 z-20 bg-[var(--bg-canvas)]/95 backdrop-blur py-1.5 border-b border-[var(--border-subtle)] grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setMobilePane("prompt")}
          className={`min-h-[40px] px-3 py-1.5 text-sm font-medium rounded-md border cursor-pointer ${
            mobilePane === "prompt"
              ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
              : "bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--ink-secondary)]"
          }`}
        >
          {isTask1 ? "Đề và biểu đồ" : "Đề và dàn ý"}
        </button>
        <button
          type="button"
          onClick={() => setMobilePane("editor")}
          className={`min-h-[40px] px-3 py-1.5 text-sm font-medium rounded-md border cursor-pointer ${
            mobilePane === "editor"
              ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
              : "bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--ink-secondary)]"
          }`}
        >
          Bài viết ({wordCount} từ)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left pane: Prompt, visual chart, outline & study hints */}
        <div
          className={`${
            mobilePane === "prompt" ? "block" : "hidden lg:block"
          } lg:col-span-5 space-y-4`}
        >
          <Card className="space-y-3">
            <div className="text-xs font-semibold text-[var(--ink-muted)]">Đề bài chính thức</div>
            <BilingualTextBlock
              en={item.promptEn}
              vi={translation?.promptVi}
              mode={bilingualMode}
              beginnerSupport={beginnerSupport}
              isSubmitted={Boolean(review)}
              lockExamMode={mode === "exam"}
              contextLabel={`Writing ${item.id}`}
              enClassName="font-editorial text-base leading-relaxed"
            />
            {item.skill === "writing_task_1" && (
              <div className="mt-2 overflow-x-auto space-y-2.5">
                <Task1Visual spec={item.visualSpec} allowPngExport={mode === "study"} interactive={mode === "study"} />
                {mode !== "exam" &&
                  bilingualMode !== "exam" &&
                  (translation as WritingTask1Translation | null)?.visual && (
                    <div className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs space-y-1.5">
                      <div className="font-semibold text-[var(--accent-primary)]">
                        Giải nghĩa biểu đồ & thuật ngữ
                      </div>
                      <div>
                        <strong>Tiêu đề:</strong>{" "}
                        {(translation as WritingTask1Translation).visual!.titleVi}
                      </div>
                      {(translation as WritingTask1Translation).visual!.yLabelVi && (
                        <div>
                          <strong>Trục tung / Đơn vị:</strong>{" "}
                          {(translation as WritingTask1Translation).visual!.yLabelVi}
                          {(translation as WritingTask1Translation).visual!.unitVi
                            ? ` (${(translation as WritingTask1Translation).visual!.unitVi})`
                            : ""}
                        </div>
                      )}
                      {Object.keys((translation as WritingTask1Translation).visual!.seriesVi).length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {Object.entries(
                            (translation as WritingTask1Translation).visual!.seriesVi,
                          ).map(([enName, viName]) => (
                            <span
                              key={enName}
                              className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                            >
                              <strong>{enName}:</strong> {viName}
                            </span>
                          ))}
                        </div>
                      )}
                      {Object.keys((translation as WritingTask1Translation).visual!.categoriesVi).length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(
                            (translation as WritingTask1Translation).visual!.categoriesVi,
                          ).map(([enCat, viCat]) => (
                            <span
                              key={enCat}
                              className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                            >
                              <strong>{enCat}:</strong> {viCat}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
              </div>
            )}
          </Card>

          {mode === "study" ? (
            <>
              {item.skill === "writing_task_1" && (
                <Card className="space-y-2.5">
                  <div className="font-semibold text-sm text-[var(--accent-primary)]">
                    8 chế độ luyện viết Task 1 từng bước
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {TASK1_GUIDED_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setTask1GuideMode(m.id)}
                        className={`text-xs px-2.5 py-1 rounded border cursor-pointer ${
                          task1GuideMode === m.id
                            ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                            : "bg-[var(--bg-subtle)] border-[var(--border-strong)]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <div className="p-2.5 rounded bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)]">
                    {TASK1_GUIDED_MODES.find((m) => m.id === task1GuideMode)?.guideVi}
                  </div>
                </Card>
              )}

              {item.skill === "writing_task_2" && item.ideaMap && (
                <IdeaBuilderPanel
                  initialMap={item.ideaMap}
                  onInsertToEssay={(snippet) =>
                    setText((prev) => (prev.trim() ? `${prev.trim()}\n\n${snippet}` : snippet))
                  }
                />
              )}
              <Card className="space-y-3">
                <div className="font-semibold text-sm">Lập dàn ý trước khi viết</div>
                <input
                  type="text"
                  value={outline.intro ?? ""}
                  onChange={(e) => setOutline((o) => ({ ...o, intro: e.target.value }))}
                  placeholder="Introduction: Paraphrase đề..."
                  className="w-full px-3 py-1.5 text-sm rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                />
                <input
                  type="text"
                  value={outline.overviewOrThesis ?? ""}
                  onChange={(e) => setOutline((o) => ({ ...o, overviewOrThesis: e.target.value }))}
                  placeholder={isTask1 ? "Overview: 2 đặc điểm nổi bật nhất..." : "Thesis: Quan điểm chính..."}
                  className="w-full px-3 py-1.5 text-sm rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                />
                <input
                  type="text"
                  value={outline.body1 ?? ""}
                  onChange={(e) => setOutline((o) => ({ ...o, body1: e.target.value }))}
                  placeholder="Body 1: Nhóm ý chính 1..."
                  className="w-full px-3 py-1.5 text-sm rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                />
                <input
                  type="text"
                  value={outline.body2 ?? ""}
                  onChange={(e) => setOutline((o) => ({ ...o, body2: e.target.value }))}
                  placeholder="Body 2: Nhóm ý chính 2..."
                  className="w-full px-3 py-1.5 text-sm rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                />
              </Card>

              <Card className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">Gợi ý từng cấp độ ({hintLevel}/3)</span>
                  <div className="flex gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={hintLevel >= 3}
                      onClick={() => setHintLevel((h) => Math.min(3, h + 1))}
                    >
                      Mở gợi ý tiếp
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowModel((s) => !s)}
                    >
                      {showModel ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      <span>{showModel ? "Ẩn bài mẫu" : "Xem bài mẫu"}</span>
                    </Button>
                  </div>
                </div>
                {hintLevel >= 1 && (
                  <div className="text-sm p-2.5 rounded bg-[var(--bg-subtle)]">
                    <strong>Gợi ý 1:</strong> {item.hints[0]}
                  </div>
                )}
                {hintLevel >= 2 && (
                  <div className="text-sm p-2.5 rounded bg-[var(--bg-subtle)]">
                    <strong>Gợi ý 2:</strong> {item.hints[1]}
                  </div>
                )}
                {hintLevel >= 3 && (
                  <div className="text-sm p-2.5 rounded bg-[var(--bg-subtle)]">
                    <strong>Gợi ý 3:</strong> {item.hints[2]}
                  </div>
                )}
                {showModel && (
                  <div className="p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] space-y-2.5 text-sm">
                    <div className="font-semibold text-[var(--accent-primary)]">
                      Bài tham khảo (dùng để rút cấu trúc và cách diễn đạt, không học thuộc máy móc)
                    </div>
                    <div className="text-xs text-[var(--ink-secondary)] space-y-1 p-2.5 rounded bg-[var(--bg-subtle)]">
                      {isTask1 ? (
                        <>
                          <div><strong>Overview cốt lõi:</strong> {item.outlineVi.overview}</div>
                          <div><strong>Nhóm thông tin:</strong> {item.outlineVi.body1} | {item.outlineVi.body2}</div>
                        </>
                      ) : (
                        <>
                          <div><strong>Yêu cầu trọng tâm:</strong> {item.promptAnalysisVi.requirement}</div>
                          <div><strong>Tránh bẫy lạc đề:</strong> {item.promptAnalysisVi.offTopicTrapVi}</div>
                        </>
                      )}
                      <div><strong>Điểm giúp tăng chất lượng bài:</strong> {item.explanationVi}</div>
                    </div>
                    <BilingualTextBlock
                      en={item.modelBand75En}
                      vi={translation?.modelSummaryVi}
                      sentences={translation?.modelSentences}
                      mode={bilingualMode}
                      beginnerSupport={beginnerSupport}
                      isSubmitted={Boolean(review)}
                      lockExamMode={false}
                      annotations={
                        isTask1
                          ? (translation as WritingTask1Translation | null)?.usefulExpressions
                          : (translation as WritingTask2Translation | null)?.usefulCollocations
                      }
                      enableSentenceToggle
                      defaultRevealLabel="Xem nghĩa bài tham khảo"
                      contextLabel={`Bài tham khảo ${item.id}`}
                      enClassName="whitespace-pre-line font-editorial leading-relaxed pt-1"
                    />
                  </div>
                )}
              </Card>
            </>
          ) : mode === "independent" ? (
            <AlertBanner tone="info" title="Chế độ luyện độc lập">
              Gợi ý và dàn ý tạm ẩn để bạn tự phân tích đề. Khi muốn kiểm tra lại, chuyển sang Có hướng dẫn.
            </AlertBanner>
          ) : (
            <AlertBanner tone="info" title="Đang ở chế độ thi thử">
              Gợi ý từng bước và bài mẫu đã được tắt để mô phỏng điều kiện thi thật.
            </AlertBanner>
          )}

          <PlaybookWritingAssistant
            item={item}
            mode={mode}
            isSubmitted={Boolean(review)}
            outline={outline}
            essayText={text}
            onUpdateOutline={(patch) => setOutline((prev) => ({ ...prev, ...patch }))}
            onSwitchToIndependent={() => setMode("independent")}
          />
        </div>

        {/* Right pane: Essay editor, word count, actions, review & rewrite diff */}
        <div
          className={`${
            mobilePane === "editor" ? "block" : "hidden lg:block"
          } lg:col-span-7 space-y-4`}
        >
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-[var(--border-subtle)] text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Mục tiêu luyện:</span>
              {(isTask1
                ? [
                    { id: "full", label: "Toàn bài (150+ từ)" },
                    { id: "intro", label: "Introduction" },
                    { id: "overview", label: "Overview" },
                    { id: "body", label: "1 Đoạn Body" },
                  ]
                : [
                    { id: "full", label: "Toàn bài (250+ từ)" },
                    { id: "intro", label: "Mở bài + Quan điểm" },
                    { id: "body", label: "1 Đoạn thân bài" },
                  ]
              ).map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSection(sec.id as typeof section)}
                  className={`min-h-[34px] px-2.5 py-1 rounded border cursor-pointer ${
                    section === sec.id
                      ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                      : "bg-[var(--bg-canvas)] border-[var(--border-subtle)]"
                  }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-3">
                <span className="font-semibold">Trình soạn thảo</span>
                <span
                  className={`font-mono-num text-xs px-2 py-0.5 rounded border ${
                    wordCount >= minWords
                      ? "border-[var(--semantic-ok)] text-[var(--semantic-ok)]"
                      : "border-[var(--border-strong)] text-[var(--ink-secondary)]"
                  }`}
                >
                  {wordCount} / {minWords} từ
                </span>
                {savingStatus && (
                  <span className="text-xs text-[var(--ink-muted)]">{savingStatus}</span>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  openTutor({
                    skill: item.skill,
                    itemId: item.id,
                    itemTitle: item.title,
                    userInput: text,
                  })
                }
              >
                Hỏi gia sư
              </Button>
            </div>

            <label htmlFor="writing-essay-editor" className="sr-only">
              Nội dung bài viết IELTS
            </label>
            <textarea
              id="writing-essay-editor"
              rows={section === "full" ? 14 : 8}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                section === "intro"
                  ? "Viết 1 đến 2 câu paraphrase lại đề bài chính xác..."
                  : section === "overview"
                    ? "Viết đoạn Overview gồm 2 câu tóm tắt xu hướng chính và đối tượng nổi bật nhất, chưa đưa số liệu..."
                    : section === "body"
                      ? "Viết 1 đoạn thân bài tập trung 1 nhóm ý chính có giải thích và số liệu hoặc ví dụ cụ thể..."
                      : isTask1
                        ? "Bắt đầu bằng câu paraphrase đề, sau đó viết đoạn Overview nêu xu hướng tổng quan, rồi chia 2 đoạn thân bài..."
                        : "Viết mở bài nêu rõ quan điểm, sau đó 2 đoạn thân bài có giải thích từng bước và ví dụ, kết thúc bằng kết luận..."
              }
              className="w-full p-3.5 sm:p-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] font-editorial text-base leading-relaxed"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={saveSnapshotRevision} disabled={!text.trim()}>
                  <Save className="w-4 h-4" />
                  <span>Lưu phiên bản</span>
                </Button>
                <Button size="sm" onClick={evaluateEssay} disabled={wordCount < 20}>
                  <Sparkles className="w-4 h-4" />
                  <span>Nhận xét và chấm ước lượng</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={wordCount < 20}
                  onClick={() => setUltraOpen(true)}
                >
                  Dùng Gemini Ultra thủ công
                </Button>
              </div>

              {firstDraft && firstDraft !== text && (
                <Button variant="ghost" size="sm" onClick={() => setShowDiff((d) => !d)}>
                  <History className="w-4 h-4" />
                  <span>{showDiff ? "Ẩn so sánh" : "So sánh bản đầu và bản viết lại"}</span>
                </Button>
              )}
            </div>
          </Card>

          {showDiff && firstDraft && (
            <Card className="space-y-2">
              <div className="font-semibold text-sm">Đối chiếu bản viết đầu tiên và bản hiện tại</div>
              <div className="p-3 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm leading-relaxed font-editorial">
                {diffTokens.map((tok, i) => (
                  <span
                    key={i}
                    className={
                      tok.type === "added"
                        ? "bg-emerald-200/60 dark:bg-emerald-900/50 underline px-0.5 mx-0.5 rounded"
                        : tok.type === "removed"
                          ? "bg-rose-200/60 dark:bg-rose-900/50 line-through px-0.5 mx-0.5 rounded"
                          : "mx-0.5"
                    }
                  >
                    {tok.text}
                  </span>
                ))}
              </div>
            </Card>
          )}

          {review && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">
                  {review.analysisMode === "offline_rules_only"
                    ? "Chẩn đoán trọng tâm (tối đa 3 vấn đề ưu tiên)"
                    : "Đánh giá chi tiết bài viết"}
                </h2>
                <BandBadge
                  label={review.analysisMode === "offline_rules_only" ? "Chế độ ngoại tuyến" : "Điểm tổng"}
                  band={review.estimatedBand}
                  estimated={review.estimatedBand !== null}
                />
              </div>

              <AlertBanner tone="info">{review.disclaimerVi}</AlertBanner>

              {review.topErrors.length > 0 && (
                <div className="space-y-2.5 text-sm">
                  <div className="font-semibold text-[var(--semantic-error)]">
                    Các điểm quan trọng nhất cần sửa ngay (đã lưu vào Sổ lỗi sai):
                  </div>
                  <TopErrorList errors={review.topErrors} />
                </div>
              )}

              <div className="p-3 rounded border border-[var(--accent-primary)] bg-[var(--bg-canvas)] text-sm space-y-2">
                <div className="font-semibold text-[var(--accent-primary)]">
                  Lộ trình sau chấm: Luyện lại lỗi -&gt; Viết lại -&gt; Kiểm tra bằng đề tương tự
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">{review.remediationDrillVi}</p>
                <p className="text-xs text-[var(--ink-secondary)]">{review.rewriteInstructionVi}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    onClick={() => {
                      setMobilePane("editor");
                      setShowDiff(true);
                      document.getElementById("writing-essay-editor")?.focus();
                    }}
                  >
                    Viết lại ngay trên bài này
                  </Button>
                  <Button variant="secondary" size="sm" onClick={openSimilarTask}>
                    <span>Kiểm tra bằng đề tương tự</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              <div className="flex justify-start">
                <Button variant="ghost" size="sm" onClick={() => setShowFullAnalysis((v) => !v)}>
                  {showFullAnalysis
                    ? "Thu gọn phân tích chi tiết"
                    : "Xem phân tích chi tiết (4 tiêu chí, chẩn đoán từng câu, bản nâng cấp)"}
                </Button>
              </div>

              {showFullAnalysis && (
                <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {review.criteria.map((cr) => (
                      <div
                        key={cr.criterion}
                        className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] space-y-1 text-sm"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{cr.criterion}</span>
                          <span className="font-mono-num font-bold">
                            {cr.estimatedBand !== null ? cr.estimatedBand.toFixed(1) : "N/A"}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--ink-secondary)]">{cr.commentVi}</div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 text-sm">
                    <div className="font-semibold text-[var(--semantic-ok)]">Điểm đã làm tốt:</div>
                    <ul className="list-disc pl-5 space-y-1">
                      {review.strengthsVi.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  {review.sentenceDiagnostics && review.sentenceDiagnostics.length > 0 && (
                    <div className="space-y-2 text-sm">
                      <div className="font-semibold">Chẩn đoán theo từng câu:</div>
                      {review.sentenceDiagnostics.map((sd) => (
                        <div
                          key={sd.sentenceIndex}
                          className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs space-y-1"
                        >
                          <div className="font-semibold text-[var(--semantic-warn)]">
                            Câu {sd.sentenceIndex}: {sd.issueType}
                          </div>
                          <div className="font-editorial">{sd.originalSentence}</div>
                          <div className="text-[var(--ink-secondary)]">{sd.commentVi}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <div className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] space-y-1">
                      <div className="font-semibold">Bản sửa tối thiểu (giữ nguyên ý của bạn)</div>
                      <p className="whitespace-pre-line font-editorial text-xs leading-relaxed">
                        {review.minimalFixEn}
                      </p>
                    </div>
                    <div className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] space-y-1">
                      <div className="font-semibold">Bản nâng cấp tham khảo</div>
                      <p className="whitespace-pre-line font-editorial text-xs leading-relaxed">
                        {review.upgradedVersionEn}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          )}

          {revisions.length > 0 && (
            <Card className="space-y-2">
              <div className="font-semibold text-sm">Lịch sử các bản đã lưu ({revisions.length})</div>
              <div className="flex flex-wrap gap-2">
                {revisions.map((rev) => (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => setText(rev.text_snapshot)}
                    className="text-xs px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] cursor-pointer font-mono-num"
                  >
                    v{rev.version_number} ({rev.word_count} từ)
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      <ManualGeminiUltraModal
        open={ultraOpen}
        onClose={() => setUltraOpen(false)}
        draftId={draftId || `wd-temp-${item.id}`}
        taskId={item.id}
        taskType={item.skill}
        essayText={text}
        onImported={(imported) => setReview(imported)}
      />
    </div>
  );
}
