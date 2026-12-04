import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FileDown, Printer } from "lucide-react";
import { apiFetchRaw, apiGet, apiPost } from "../lib/api";
import type { MicroExercise, TopicChapter } from "@shared/schemas/content";
import type { TopicVisualSpec } from "@shared/schemas/visuals";
import { AlertBanner, BookmarkButton, Button, Card, DifficultyTag, Tabs } from "../components/ui/Primitives";
import { LazyVisualImage } from "../components/visuals/LazyVisualImage";
import { normalizeAnswer } from "@shared/utils/text";

export function TopicEncyclopediaPage() {
  const [topics, setTopics] = useState<TopicChapter[]>([]);
  const [groupType, setGroupType] = useState("all");

  useEffect(() => {
    apiGet<{ items: TopicChapter[] }>(`/api/content/topics?groupType=${groupType}`).then((r) =>
      setTopics(r.items),
    );
  }, [groupType]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Topic Encyclopedia ({topics.length} chủ đề)</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Mỗi chủ đề kết nối kiến thức nền, collocations, ý tưởng, bài Reading, Speaking và Writing Task 2 liên quan.
          </p>
        </div>

        <Tabs
          tabs={[
            { id: "all", label: "Tất cả" },
            { id: "academic_core", label: "40 chủ đề học thuật" },
            { id: "everyday_speaking", label: "Chủ đề đời sống Speaking" },
          ]}
          active={groupType}
          onChange={setGroupType}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {topics.map((t) => (
          <Card key={t.id} className="flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--accent-primary)]">
                  {t.groupType === "academic_core" ? "Academic Core" : "Đời sống Speaking"}
                </span>
                <DifficultyTag band={t.difficulty} />
              </div>
              <h2 className="text-base font-bold">{t.title}</h2>
              <p className="text-xs text-[var(--ink-secondary)] line-clamp-3">{t.backgroundVi}</p>
            </div>
            <Link
              to={`/topics/${t.id}`}
              className="block text-center py-1.5 rounded bg-[var(--accent-primary)] text-white text-sm font-medium"
            >
              Mở chương học chủ đề
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function TopicDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [topic, setTopic] = useState<TopicChapter | null>(null);
  const [topicVisuals, setTopicVisuals] = useState<TopicVisualSpec[]>([]);

  useEffect(() => {
    if (!id) return;
    apiGet<TopicChapter>(`/api/content/topics/${id}`).then(setTopic);
    apiGet<{ items: TopicVisualSpec[] }>(`/api/content/visuals/topics?topicId=${encodeURIComponent(id)}`)
      .then((r) => setTopicVisuals(r.items ?? []))
      .catch(() => setTopicVisuals([]));
  }, [id]);

  if (!topic) return <div className="p-6 text-sm">Đang tải chương chủ đề...</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <Link to="/topics" className="text-xs text-[var(--accent-primary)] hover:underline">
            Quay lại Topic Encyclopedia
          </Link>
          <h1 className="text-2xl font-bold mt-1">{topic.title}</h1>
        </div>
        <BookmarkButton
          itemId={topic.id}
          skill="topics"
          title={topic.title}
          route={`/topics/${topic.id}`}
        />
      </div>

      <Card className="space-y-3 text-sm">
        <h2 className="text-lg font-semibold">Kiến thức nền tảng</h2>
        <p className="whitespace-pre-line">{topic.backgroundVi}</p>
        <div>
          <strong>Những góc đề thường gặp:</strong>
          <ul className="list-disc pl-5 mt-1 text-[var(--ink-secondary)]">
            {topic.commonExamAnglesVi.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <Card className="space-y-2">
          <h2 className="text-lg font-semibold">Collocations và cấu trúc diễn đạt</h2>
          <div className="flex flex-wrap gap-1.5">
            {topic.keyCollocations.map((c) => (
              <span key={c} className="px-2.5 py-1 rounded bg-[var(--bg-subtle)] text-xs font-medium">
                {c}
              </span>
            ))}
          </div>
          <ul className="list-disc pl-5 pt-2 text-xs font-editorial space-y-1">
            {topic.ideaBank.usefulStructuresEn.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Card>

        <Card className="space-y-2">
          <h2 className="text-lg font-semibold">Luận điểm và ví dụ minh họa</h2>
          <div>
            <strong>Luận điểm ủng hộ:</strong> {topic.ideaBank.proArgumentsVi.join("; ")}
          </div>
          <div>
            <strong>Luận điểm phản biện:</strong> {topic.ideaBank.conArgumentsVi.join("; ")}
          </div>
          <div className="space-y-1 pt-1">
            {topic.ideaBank.examples.map((ex, i) => (
              <div key={i} className="p-2 rounded bg-[var(--bg-canvas)] text-xs border border-[var(--border-subtle)]">
                <span className="font-mono-num uppercase text-[var(--accent-primary)]">
                  [{ex.kind === "real_world" ? "Ví dụ thực tế" : "Ví dụ giả định"}]
                </span>{" "}
                {ex.textEn}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {topicVisuals.length > 0 && (
        <Card className="space-y-3 text-sm">
          <h2 className="text-lg font-semibold">Sơ đồ tư duy và mối quan hệ ý tưởng ({topicVisuals.length} sơ đồ)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {topicVisuals.map((tv) => (
              <div key={tv.id} className="space-y-2 p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                <div className="font-semibold text-xs text-[var(--accent-primary)]">{tv.title}</div>
                <LazyVisualImage src={tv.svgAssetPath} alt={tv.altText} />
                <div className="text-xs text-[var(--ink-secondary)]">{tv.summaryVi}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="space-y-3 text-sm">
        <h2 className="text-lg font-semibold">Bài tập liên kết đa kỹ năng</h2>
        <div className="flex flex-wrap gap-2">
          {topic.linkedReadingIds.map((rid) => (
            <Link key={rid} to={`/reading/workspace/${rid}`} className="px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)]">
              Đọc bài Reading ({rid})
            </Link>
          ))}
          {topic.linkedWritingTask2Ids.map((wid) => (
            <Link key={wid} to={`/writing/workspace/task-2/${wid}`} className="px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)]">
              Viết Task 2 ({wid})
            </Link>
          ))}
          <Link to="/speaking/studio" className="px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)]">
            Luyện Speaking theo chủ đề
          </Link>
        </div>
        <AlertBanner tone="info" title="Nhiệm vụ tổng hợp">
          {topic.synthesisPromptVi}
        </AlertBanner>
      </Card>
    </div>
  );
}

export function PracticeBankPage() {
  const [items, setItems] = useState<MicroExercise[]>([]);
  const [total, setTotal] = useState(0);
  const [targetSkill, setTargetSkill] = useState("all");
  const [page, setPage] = useState(1);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const [pdfOpen, setPdfOpen] = useState(false);
  const [pdfSkills, setPdfSkills] = useState<string[]>(["grammar", "vocabulary", "writing_task_1"]);
  const [pdfDifficulty, setPdfDifficulty] = useState("all");
  const [pdfCount, setPdfCount] = useState(8);
  const [previewHtml, setPreviewHtml] = useState<string>("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");

  async function previewWorkbook() {
    setPdfError("");
    setPdfBusy(true);
    try {
      const res = await apiFetchRaw("/api/workbook/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skills: pdfSkills, difficulty: pdfDifficulty, count: pdfCount }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setPreviewHtml(await res.text());
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Không thể tạo bản xem trước.");
    } finally {
      setPdfBusy(false);
    }
  }

  async function downloadWorkbookPdf() {
    setPdfError("");
    setPdfBusy(true);
    try {
      const res = await apiFetchRaw("/api/workbook/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skills: pdfSkills, difficulty: pdfDifficulty, count: pdfCount }),
      });
      if (!res.ok) {
        const text = await res.text();
        let errMsg = text || `HTTP ${res.status}`;
        try {
          const parsed = JSON.parse(text) as { error?: string };
          if (parsed.error) errMsg = parsed.error;
        } catch {
          // keep raw text
        }
        throw new Error(errMsg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ielts-pathway-workbook.pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Không thể xuất PDF.");
    } finally {
      setPdfBusy(false);
    }
  }

  useEffect(() => {
    apiGet<{ total: number; items: MicroExercise[] }>(
      `/api/content/exercises?targetSkill=${targetSkill}&page=${page}&limit=20`,
    ).then((r) => {
      setTotal(r.total);
      setItems(r.items);
    });
  }, [targetSkill, page]);

  async function checkExercise(ex: MicroExercise) {
    setChecked((p) => ({ ...p, [ex.id]: true }));
    const ans = answers[ex.id] ?? "";
    const ok = ex.acceptedAnswers.some((a) => normalizeAnswer(a) === normalizeAnswer(ans));
    if (!ok && ans.trim()) {
      await apiPost("/api/errors", {
        originalText: `${ex.stimulusEn} (${ans})`,
        category: ex.errorCategory || "other",
        correction: ex.acceptedAnswers[0],
        explanationVi: ex.explanationVi,
        context: `Practice Bank: ${ex.targetSkill}`,
        skill: ex.targetSkill,
        severity: "medium",
      }).catch(() => undefined);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Ngân hàng bài tập kỹ năng nhỏ ({total} câu)</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Luyện tập từng điểm nghẽn cụ thể; câu làm sai tự động lưu vào Sổ lỗi sai.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setPdfOpen((o) => !o)}>
            <Printer className="w-4 h-4" />
            <span>{pdfOpen ? "Đóng tạo phiếu in A4" : "Tạo phiếu bài tập in A4 (PDF)"}</span>
          </Button>
          <select
            aria-label="Lọc theo kỹ năng"
            value={targetSkill}
            onChange={(e) => {
              setPage(1);
              setTargetSkill(e.target.value);
            }}
            className="px-3 py-1.5 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
          >
            <option value="all">Tất cả kỹ năng</option>
            <option value="grammar">Grammar</option>
            <option value="vocabulary">Vocabulary</option>
            <option value="paraphrasing">Paraphrasing</option>
            <option value="writing_task_1">Writing Task 1</option>
            <option value="writing_task_2">Writing Task 2</option>
            <option value="reading">Reading</option>
            <option value="speaking">Speaking</option>
          </select>
        </div>
      </div>

      {pdfOpen && (
        <Card className="space-y-3 text-sm bg-[var(--bg-subtle)]">
          <div className="font-semibold text-[var(--accent-primary)]">
            Xuất phiếu bài tập giấy A4 kèm đáp án mặt sau
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: "grammar", label: "Grammar" },
              { id: "vocabulary", label: "Vocabulary" },
              { id: "paraphrasing", label: "Paraphrasing" },
              { id: "writing_task_1", label: "Writing Task 1" },
              { id: "writing_task_2", label: "Writing Task 2" },
              { id: "argument", label: "Luyện luận điểm" },
              { id: "reading", label: "Reading" },
              { id: "speaking_cue_cards", label: "Speaking Part 2" },
              { id: "personal_errors", label: "Lỗi sai cá nhân" },
            ].map((opt) => {
              const active = pdfSkills.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setPdfSkills((prev) =>
                      active ? prev.filter((x) => x !== opt.id) : [...prev, opt.id],
                    )
                  }
                  className={`px-2.5 py-1 rounded border cursor-pointer ${
                    active
                      ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                      : "bg-[var(--bg-surface)] border-[var(--border-strong)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label htmlFor="pdf-diff">Độ khó:</label>
            <select
              id="pdf-diff"
              value={pdfDifficulty}
              onChange={(e) => setPdfDifficulty(e.target.value)}
              className="px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
            >
              <option value="all">Mọi band</option>
              <option value="5.5">Band 5.5</option>
              <option value="6.0">Band 6.0</option>
              <option value="6.5">Band 6.5</option>
              <option value="7.0">Band 7.0</option>
              <option value="7.5">Band 7.5</option>
            </select>
            <label htmlFor="pdf-count">Số lượng câu:</label>
            <input
              id="pdf-count"
              type="number"
              min={3}
              max={24}
              value={pdfCount}
              onChange={(e) => setPdfCount(Number(e.target.value) || 8)}
              className="w-16 px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
            />
            <Button variant="secondary" size="sm" disabled={pdfBusy || pdfSkills.length === 0} onClick={previewWorkbook}>
              Xem trước bản in
            </Button>
            <Button size="sm" disabled={pdfBusy || pdfSkills.length === 0} onClick={downloadWorkbookPdf}>
              <FileDown className="w-4 h-4" />
              <span>{pdfBusy ? "Đang tạo PDF..." : "Tải file PDF A4"}</span>
            </Button>
          </div>
          {pdfError && <AlertBanner tone="error">{pdfError}</AlertBanner>}
          {previewHtml && (
            <iframe
              title="Xem trước phiếu bài tập A4"
              srcDoc={previewHtml}
              className="w-full h-80 bg-white rounded border border-[var(--border-strong)]"
            />
          )}
        </Card>
      )}

      <div className="space-y-3">
        {items.map((ex) => {
          const val = answers[ex.id] ?? "";
          const isChecked = checked[ex.id];
          const ok = ex.acceptedAnswers.some((a) => normalizeAnswer(a) === normalizeAnswer(val));
          return (
            <Card key={ex.id} className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono-num text-[var(--accent-primary)]">
                  {ex.targetSkill} | {ex.exerciseType}
                </span>
                <DifficultyTag band={ex.difficulty} />
              </div>
              <div className="font-medium">{ex.promptVi}</div>
              <div className="p-2.5 rounded bg-[var(--bg-subtle)] font-editorial">{ex.stimulusEn}</div>
              {ex.options ? (
                <div className="flex flex-wrap gap-2">
                  {ex.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswers((p) => ({ ...p, [ex.id]: opt }))}
                      className={`px-3 py-1 rounded border text-xs cursor-pointer ${
                        val === opt
                          ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                          : "bg-[var(--bg-canvas)] border-[var(--border-strong)]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  value={val}
                  onChange={(e) => setAnswers((p) => ({ ...p, [ex.id]: e.target.value }))}
                  placeholder="Nhập câu trả lời..."
                  className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                />
              )}
              <div className="flex items-center justify-between">
                <Button variant="secondary" size="sm" onClick={() => checkExercise(ex)}>
                  Kiểm tra
                </Button>
                {isChecked && (
                  <span className={ok ? "text-[var(--semantic-ok)] text-xs" : "text-[var(--semantic-error)] text-xs"}>
                    {ok ? "Chính xác. " : `Đáp án đúng: ${ex.acceptedAnswers[0]}. `}
                    {ex.explanationVi}
                  </span>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-xs">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          Trang trước
        </Button>
        <span className="font-mono-num">
          Trang {page} / {Math.max(1, Math.ceil(total / 20))}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={page * 20 >= total}
          onClick={() => setPage((p) => p + 1)}
        >
          Trang sau
        </Button>
      </div>
    </div>
  );
}
