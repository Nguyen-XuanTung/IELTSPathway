import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet, apiPost } from "../lib/api";
import type { ErrorNotebookEntry } from "@shared/schemas/user";
import type { ReadingFullTest } from "@shared/schemas/content";
import type { TutorMode } from "@shared/schemas/ai";
import type { BandStageProfile, PlateauBottleneck } from "@shared/domain/bandImprovement";
import type { ReadinessReport } from "@shared/domain/readiness";
import { AlertBanner, BandBadge, Button, Card, EmptyState, Tabs } from "../components/ui/Primitives";
import { calculateOverallBand, calculateWritingCombinedBand } from "@shared/domain/ieltsScoring";
import { getErrorRemediationPath } from "@shared/domain/knowledgeMap";
import { InteractiveEnglishText } from "../components/bilingual/BilingualEngine";

export function MockTestsPage() {
  const [tests, setTests] = useState<ReadingFullTest[]>([]);
  const [history, setHistory] = useState<{ id: string; title: string; mock_type: string; reading_band: number | null; writing_band: number | null; speaking_band: number | null; listening_manual_band: number | null; overall_estimated_band: number | null; created_at: string }[]>([]);
  const [readingB, setReadingB] = useState("6.5");
  const [t1B, setT1B] = useState("6.0");
  const [t2B, setT2B] = useState("6.5");
  const [speakingB, setSpeakingB] = useState("6.0");
  const [listeningB, setListeningB] = useState("6.5");

  const load = useCallback(async () => {
    const r1 = await apiGet<{ tests: ReadingFullTest[] }>("/api/content/reading");
    setTests(r1.tests);
    const r2 = await apiGet<{ items: typeof history; manualListeningBand: number | null }>("/api/mocks");
    setHistory(r2.items);
    if (r2.manualListeningBand !== null) setListeningB(String(r2.manualListeningBand));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const previewWriting = calculateWritingCombinedBand(Number(t1B) || 0, Number(t2B) || 0);
  const previewOverall = calculateOverallBand({
    listening: Number(listeningB) || 0,
    reading: Number(readingB) || 0,
    writing: previewWriting,
    speaking: Number(speakingB) || 0,
  });

  async function recordSimulation(e: React.FormEvent) {
    e.preventDefault();
    await apiPost("/api/mocks/record", {
      mockType: "three_skill_simulation",
      title: "Mô phỏng 3 kỹ năng (Reading + Writing + Speaking)",
      readingBand: Number(readingB),
      writingTask1Band: Number(t1B),
      writingTask2Band: Number(t2B),
      speakingBand: Number(speakingB),
      listeningManualBand: Number(listeningB),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b border-[var(--border-subtle)] space-y-1">
        <h1 className="text-2xl font-bold">Trung tâm thi thử và tính điểm Overall</h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          Bài thi thử 3 kỹ năng trên web không được gọi là IELTS Full Test hoàn chỉnh vì thiếu Listening. Hãy nhập điểm Listening tự luyện để theo dõi Overall Band chuẩn xác.
        </p>
      </div>

      <Card className="space-y-2 border-[var(--accent-primary)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono-num uppercase text-[var(--accent-primary)]">
              Tập đánh giá độc lập chưa từng xuất hiện trong giáo trình
            </div>
            <h2 className="text-lg font-bold">Kiểm tra Reading thực lực (40 câu mới hoàn toàn)</h2>
          </div>
          <Link
            to="/reading/workspace/unseen-rt-01"
            className="px-3.5 py-2 rounded bg-[var(--accent-primary)] text-white text-sm font-medium"
          >
            Làm bài Reading đánh giá độc lập
          </Link>
        </div>
        <p className="text-xs text-[var(--ink-secondary)]">
          Gồm 3 bài đọc phân tầng độ khó tăng dần (Band 6.0, 6.5, 7.5) không nằm trong 120 bài luyện tập để đo khả năng đọc hiểu trên văn bản mới, tránh ảo giác điểm từ việc làm lại đề quen.
        </p>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="space-y-2">
          <h2 className="text-base font-bold">Reading Full Test (60 phút / 40 câu)</h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            {tests.length} bộ đề 3 bài đọc chấm tự động theo đáp án và bằng chứng nguyên văn.
          </p>
          {tests[0] && (
            <Link
              to={`/reading/workspace/${tests[0].id}`}
              className="inline-block px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
            >
              Mở bộ Reading Full Test đầu tiên
            </Link>
          )}
        </Card>
        <Card className="space-y-2">
          <h2 className="text-base font-bold">Writing Mock (60 phút: Task 1 + Task 2)</h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Áp dụng đúng trọng số Task 2 gấp đôi Task 1. Điểm viết là điểm ước lượng.
          </p>
          <Link
            to="/writing/task-1"
            className="inline-block px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
          >
            Chọn đề Writing thi thử
          </Link>
        </Card>
        <Card className="space-y-2">
          <h2 className="text-base font-bold">Speaking Mock (3 phần, 11 đến 14 phút)</h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Chế độ thi không ngắt lời, nối tiếp Part 1, Part 2 và Part 3 trong Speaking Studio.
          </p>
          <Link
            to="/speaking/studio"
            className="inline-block px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
          >
            Vào Speaking Studio
          </Link>
        </Card>
      </div>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">Ghi nhận kết quả mô phỏng 3 kỹ năng + Listening thủ công</h2>
        <form onSubmit={recordSimulation} className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm">
          <label className="space-y-1">
            <span className="text-xs text-[var(--ink-secondary)] block">Reading</span>
            <input type="number" step="0.5" min="0" max="9" value={readingB} onChange={(e) => setReadingB(e.target.value)} className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-num" />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[var(--ink-secondary)] block">Writing Task 1</span>
            <input type="number" step="0.5" min="0" max="9" value={t1B} onChange={(e) => setT1B(e.target.value)} className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-num" />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[var(--ink-secondary)] block">Writing Task 2</span>
            <input type="number" step="0.5" min="0" max="9" value={t2B} onChange={(e) => setT2B(e.target.value)} className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-num" />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[var(--ink-secondary)] block">Speaking</span>
            <input type="number" step="0.5" min="0" max="9" value={speakingB} onChange={(e) => setSpeakingB(e.target.value)} className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-num" />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[var(--ink-secondary)] block">Listening (tự nhập)</span>
            <input type="number" step="0.5" min="0" max="9" value={listeningB} onChange={(e) => setListeningB(e.target.value)} className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-num" />
          </label>
          <div className="col-span-full flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex gap-2">
              <BandBadge label="Writing gộp (2:1)" band={previewWriting} estimated />
              <BandBadge label="Overall làm tròn" band={previewOverall} estimated />
            </div>
            <Button type="submit" size="sm">Lưu kỳ thi mô phỏng</Button>
          </div>
        </form>
      </Card>

      {history.length > 0 && (
        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">Lịch sử thi thử ({history.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-strong)] text-left text-xs text-[var(--ink-muted)]">
                  <th className="py-2 pr-3">Bài thi</th>
                  <th className="py-2 pr-3">Reading</th>
                  <th className="py-2 pr-3">Writing</th>
                  <th className="py-2 pr-3">Speaking</th>
                  <th className="py-2 pr-3">Listening</th>
                  <th className="py-2">Overall ước lượng</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-b border-[var(--border-subtle)] font-mono-num">
                    <td className="py-2 pr-3 font-sans">{h.title}</td>
                    <td className="py-2 pr-3">{h.reading_band ?? "-"}</td>
                    <td className="py-2 pr-3">{h.writing_band ?? "-"}</td>
                    <td className="py-2 pr-3">{h.speaking_band ?? "-"}</td>
                    <td className="py-2 pr-3">{h.listening_manual_band ?? "-"}</td>
                    <td className="py-2 font-bold">{h.overall_estimated_band ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

interface SmartReviewCard {
  id: string;
  domain: string;
  sourceErrorId: string | null;
  knowledgeTag: string;
  promptVi: string;
  stimulusEn: string;
  acceptedAnswers: string[];
  explanationVi: string;
  scheduledDays: number;
  reps: number;
  state: string;
  dueAt: string;
  transferPassed: boolean;
}

const SMART_DOMAIN_LABELS: Record<string, string> = {
  all: "Tất cả",
  grammar: "Ngữ pháp",
  collocation: "Collocation",
  paraphrase: "Paraphrase",
  writing_error: "Lỗi Writing",
  speaking_error: "Lỗi Speaking",
  reading_trap: "Bẫy Reading",
  argument_dev: "Phát triển lập luận",
  overview: "Overview Task 1",
  sentence_structure: "Cấu trúc câu",
  pronunciation: "Phát âm",
};

export function ErrorNotebookPage() {
  const [tab, setTab] = useState<"smart" | "notebook">("smart");
  const [items, setItems] = useState<ErrorNotebookEntry[]>([]);
  const [showAllErrors, setShowAllErrors] = useState(false);
  const [byCategory, setByCategory] = useState<Record<string, { active: number; totalRecurrences: number }>>({});
  const [category, setCategory] = useState("all");
  const [drills, setDrills] = useState<{ errorId: string; promptVi: string; faultyText: string; expectedCorrection: string; explanationVi: string }[]>([]);
  const [drillInputs, setDrillInputs] = useState<Record<string, string>>({});

  const [smartDomain, setSmartDomain] = useState("all");
  const [smartDomains, setSmartDomains] = useState<string[]>([]);
  const [smartCounts, setSmartCounts] = useState<Record<string, number>>({});
  const [smartItems, setSmartItems] = useState<SmartReviewCard[]>([]);
  const [smartInputs, setSmartInputs] = useState<Record<string, string>>({});
  const [smartResults, setSmartResults] = useState<
    Record<string, { isCorrect: boolean; acceptedAnswers: string[]; explanationVi: string; scheduledDays: number; transferPassed: boolean }>
  >({});

  const loadSmart = useCallback(async (dom: string) => {
    await apiPost("/api/smart-review/sync", {}).catch(() => {});
    const res = await apiGet<{
      domains: string[];
      countsByDomain: Record<string, number>;
      items: SmartReviewCard[];
    }>(`/api/smart-review/due?domain=${encodeURIComponent(dom)}`);
    setSmartDomains(res.domains ?? []);
    setSmartCounts(res.countsByDomain ?? {});
    setSmartItems(res.items ?? []);
  }, []);

  const load = useCallback(async () => {
    const res = await apiGet<{ items: ErrorNotebookEntry[]; byCategory: typeof byCategory }>(
      `/api/errors?category=${category}`,
    );
    setItems(res.items);
    setByCategory(res.byCategory);
    const dr = await apiGet<{ drills: typeof drills }>("/api/errors/remediation-drill");
    setDrills(dr.drills);
  }, [category]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadSmart(smartDomain);
  }, [loadSmart, smartDomain]);

  async function submitSmart(item: SmartReviewCard) {
    const answerText = smartInputs[item.id] ?? "";
    const res = await apiPost<{
      isCorrect: boolean;
      acceptedAnswers: string[];
      explanationVi: string;
      scheduledDays: number;
      transferPassed: boolean;
    }>(`/api/smart-review/${item.id}/submit`, { answerText });
    setSmartResults((p) => ({ ...p, [item.id]: res }));
  }

  async function markReview(id: string, success: boolean) {
    await apiPost(`/api/errors/${id}/review`, { success });
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Ôn tập thông minh 10 nhóm lỗi & Sổ lỗi sai</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Lấy lỗi thật từ Writing, Reading, Speaking và Grammar để tạo bài chuyển hóa sang ngữ cảnh mới qua FSRS.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/playbook/practice"
            className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--accent-primary)] text-[var(--accent-primary)] text-xs font-semibold hover:bg-[var(--bg-subtle)]"
          >
            Kiểm tra dùng khung Playbook
          </Link>
          <Tabs
            tabs={[
              { id: "smart", label: `Ôn tập thông minh (${smartItems.length} đến hạn)` },
              { id: "notebook", label: `Sổ lỗi sai chi tiết (${items.length})` },
            ]}
            active={tab}
            onChange={(t) => setTab(t as "smart" | "notebook")}
          />
        </div>
      </div>

      {tab === "smart" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSmartDomain("all")}
                className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                  smartDomain === "all"
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                }`}
              >
                Tất cả nhóm
              </button>
              {smartDomains.map((dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => setSmartDomain(dom)}
                  className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                    smartDomain === dom
                      ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                      : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                  }`}
                >
                  {SMART_DOMAIN_LABELS[dom] ?? dom} ({smartCounts[dom] ?? 0})
                </button>
              ))}
            </div>
            <Button variant="secondary" size="sm" onClick={() => loadSmart(smartDomain)}>
              Đồng bộ lỗi mới
            </Button>
          </div>

          {smartItems.length === 0 ? (
            <EmptyState
              title="Chưa có thẻ chuyển hóa lỗi đến hạn ở nhóm này"
              description="Khi bạn mắc lỗi mới trong Writing, Grammar, Reading hoặc Speaking, bấm Đồng bộ lỗi mới để tạo bài luyện sang ngữ cảnh khác."
            />
          ) : (
            <div className="space-y-3">
              {smartItems.map((sr) => {
                const res = smartResults[sr.id];
                return (
                  <Card key={sr.id} className="space-y-2.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono-num text-[var(--accent-primary)] font-semibold">
                        {SMART_DOMAIN_LABELS[sr.domain] ?? sr.domain} | Nhóm lỗi: {sr.knowledgeTag}
                      </span>
                      <span className="text-[var(--ink-muted)] font-mono-num">
                        Reps: {sr.reps} | {sr.transferPassed ? "Đã chuyển hóa tốt" : "Cần chứng minh chuyển hóa >= 2 lần"}
                      </span>
                    </div>
                    <div className="font-medium">{sr.promptVi}</div>
                    <div className="p-2.5 rounded bg-[var(--bg-subtle)] font-editorial">{sr.stimulusEn}</div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={smartInputs[sr.id] ?? ""}
                        onChange={(e) => setSmartInputs((p) => ({ ...p, [sr.id]: e.target.value }))}
                        placeholder="Nhập câu hoặc cụm đã sửa đúng trong ngữ cảnh mới..."
                        className="flex-1 px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                      />
                      <Button size="sm" onClick={() => submitSmart(sr)}>
                        Kiểm tra và lên lịch FSRS
                      </Button>
                    </div>
                    {res && (
                      <div className={`text-xs p-2 rounded ${res.isCorrect ? "bg-[#E6F2EC] text-[#274C3D]" : "bg-[#FBEAE8] text-[#A33327]"}`}>
                        <strong>{res.isCorrect ? "Chính xác. " : `Chưa khớp (gợi ý: ${res.acceptedAnswers[0]}). `}</strong>
                        {res.explanationVi} (Hẹn ôn sau {res.scheduledDays} ngày).
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "notebook" && (
        <div className="space-y-5">

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={`px-3 py-1 text-xs rounded border cursor-pointer ${
            category === "all"
              ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
              : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
          }`}
        >
          Tất cả nhóm lỗi
        </button>
        {Object.entries(byCategory).map(([cat, stat]) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1 text-xs rounded border cursor-pointer ${
              category === cat
                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
            }`}
          >
            {cat} ({stat.active} mở | {stat.totalRecurrences} lần)
          </button>
        ))}
      </div>

      {drills.length > 0 && (
        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">Bài tập ôn trực tiếp từ lỗi của bạn</h2>
          <div className="space-y-3 text-sm">
            {drills.map((d) => (
              <div key={d.errorId} className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-2">
                <div className="font-medium">{d.promptVi}</div>
                <div className="text-[var(--semantic-error)]">{d.faultyText}</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={drillInputs[d.errorId] ?? ""}
                    onChange={(e) => setDrillInputs((p) => ({ ...p, [d.errorId]: e.target.value }))}
                    placeholder="Nhập lại phương án sửa đúng..."
                    className="flex-1 px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
                  />
                  <Button size="sm" onClick={() => markReview(d.errorId, true)}>
                    Đã nhớ cách sửa
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => markReview(d.errorId, false)}>
                    Ôn lại mai
                  </Button>
                </div>
                <div className="text-xs text-[var(--ink-secondary)]">
                  Đáp án sửa: <strong>{d.expectedCorrection}</strong> | {d.explanationVi}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {items.length === 0 ? (
        <EmptyState
          title="Sổ lỗi sai đang trống"
          description="Khi làm bài và có lỗi cần khắc phục, lỗi sẽ tự động xuất hiện ở đây theo từng nhóm kiến thức."
        />
      ) : (
        <div className="space-y-2.5">
          {(showAllErrors ? items : items.slice(0, 3)).map((err) => {
            const remPath = getErrorRemediationPath(err.category);
            return (
              <Card key={err.id} className="space-y-2.5 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="text-xs font-mono-num text-[var(--ink-muted)]">
                      {err.skill} | {err.category} | Lặp {err.recurrenceCount} lần | Chu kỳ ôn {err.intervalDays} ngày | Lịch kế tiếp {err.nextReviewAt.slice(0, 10)} |{" "}
                      {err.resolved ? "Đã khắc phục" : "Đang theo dõi"}
                    </div>
                    {err.context && (
                      <div className="text-xs text-[var(--ink-muted)]">Ngữ cảnh gốc: {err.context}</div>
                    )}
                    <div className="space-y-1">
                      <div className="text-[var(--semantic-error)]">
                        <InteractiveEnglishText text={err.originalText} contextLabel={`Lỗi: ${err.category}`} />
                      </div>
                      <div className="text-[var(--semantic-ok)] font-medium">
                        <InteractiveEnglishText text={err.correction} contextLabel={`Bản sửa: ${err.category}`} />
                      </div>
                    </div>
                    <div className="text-xs text-[var(--ink-secondary)]">{err.explanationVi}</div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => markReview(err.id, true)}>
                    Ôn đạt
                  </Button>
                </div>

                {/* Focused micro-theory directly tied to the error */}
                <div className="p-2.5 rounded bg-[var(--bg-subtle)] text-xs space-y-1">
                  <div className="font-semibold text-[var(--accent-primary)]">
                    Lý thuyết ngắn đúng trọng tâm: {remPath.node.simpleExampleFirst.ruleTakeawayVi}
                  </div>
                  <div className="font-editorial text-[var(--ink-primary)]">
                    <span>Ví dụ: </span>
                    <InteractiveEnglishText
                      text={remPath.node.simpleExampleFirst.exampleEn}
                      contextLabel={`Lý thuyết ${err.category}`}
                      className="inline font-editorial"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 text-xs">
                  <Link
                    to={`/writing/sentence-lab?category=${encodeURIComponent(remPath.node.sentenceLabCategory)}`}
                    className="text-[var(--accent-primary)] font-semibold hover:underline"
                  >
                    Làm vài câu luyện tương tự ngay
                  </Link>
                  <Link
                    to={`/grammar/${remPath.rootLessonId}`}
                    className="text-[var(--ink-muted)] hover:underline"
                  >
                    Xem bài lý thuyết đầy đủ ({remPath.rootLessonId})
                  </Link>
                </div>
              </Card>
            );
          })}

          {items.length > 3 && (
            <div className="flex justify-center pt-1">
              <Button variant="ghost" size="sm" onClick={() => setShowAllErrors((v) => !v)}>
                {showAllErrors
                  ? "Thu gọn chỉ xem 3 lỗi ưu tiên"
                  : `Xem toàn bộ ${items.length} lỗi trong sổ`}
              </Button>
            </div>
          )}
        </div>
      )}
        </div>
      )}
    </div>
  );
}

export function AiTutorPage() {
  const [mode, setMode] = useState<TutorMode>("re_explain");
  const [question, setQuestion] = useState("");
  const [userInput, setUserInput] = useState("");
  const [reply, setReply] = useState<{ text: string; provider: string; model: string } | null>(null);

  async function askTutor(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiPost<{ reply: { text: string; provider: string; model: string } }>(
      "/api/tutor/ask",
      {
        mode,
        userInput,
        learnerQuestion: question,
        preferLive: true,
      },
    );
    setReply(res.reply);
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="pb-3 border-b border-[var(--border-subtle)] space-y-1">
        <h1 className="text-2xl font-bold">Gia sư AI cá nhân hóa</h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          Hỗ trợ 13 chế độ giảng bài thích ứng với điểm yếu hiện tại. Hoạt động cả khi không có API key hoặc dùng với Gemini API key cấu hình ở Settings.
        </p>
      </div>

      <Card>
        <form onSubmit={askTutor} className="space-y-3 text-sm">
          <div>
            <label htmlFor="tutor-mode-select" className="text-xs font-semibold block mb-1">
              Chọn chế độ hướng dẫn
            </label>
            <select
              id="tutor-mode-select"
              value={mode}
              onChange={(e) => setMode(e.target.value as TutorMode)}
              className="px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              <option value="re_explain">Giải thích lại kiến thức</option>
              <option value="simplify">Giải thích đơn giản hơn</option>
              <option value="another_example">Đưa ví dụ khác</option>
              <option value="hint">Gợi ý không lộ đáp án</option>
              <option value="quiz">Kiểm tra hiểu bài</option>
              <option value="teach_vocab">Dạy từ vựng theo ngữ cảnh</option>
              <option value="teach_grammar">Dạy ngữ pháp trọng tâm</option>
              <option value="analyze_prompt">Phân tích đề Writing</option>
              <option value="reflex_drill">Luyện phản xạ Speaking</option>
              <option value="speaking_interview">Phỏng vấn Speaking</option>
              <option value="generate_similar">Tạo bài tập tương tự</option>
              <option value="review_old_errors">Ôn lỗi cũ hay lặp</option>
            </select>
          </div>
          <textarea
            rows={4}
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            placeholder="Dán đoạn văn, câu viết hoặc câu trả lời bạn muốn gia sư xem cùng (không bắt buộc)..."
            className="w-full p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          />
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Nhập câu hỏi cụ thể cho gia sư..."
            className="w-full px-3 py-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          />
          <Button type="submit">Nhận hướng dẫn từ gia sư</Button>
        </form>
      </Card>

      {reply && (
        <Card className="space-y-2 text-sm">
          <div className="text-xs font-mono-num text-[var(--ink-muted)]">
            Nguồn: {reply.provider} ({reply.model})
          </div>
          <div className="whitespace-pre-line leading-relaxed">{reply.text}</div>
        </Card>
      )}
    </div>
  );
}

export function ProgressAnalyticsPage() {
  const [data, setData] = useState<{
    mastery: { lessonsOpenedOrCompleted: number; lessonsActuallyMastered: number; vocabStudied: number; vocabMasteredPassive: number; vocabMasteredActive: number };
    recentTrends: { writing: { estimated_band: number | null; created_at: string }[]; reading: { raw_score: number | null; total_questions: number; updated_at: string }[] };
    weakSubskills: { key: string; rating: string }[];
  } | null>(null);
  const [bandEngine, setBandEngine] = useState<{
    stages: BandStageProfile[];
    bottlenecks: PlateauBottleneck[];
    hasDiagnostic: boolean;
  } | null>(null);
  const [readiness, setReadiness] = useState<ReadinessReport | null>(null);

  useEffect(() => {
    apiGet<typeof data>("/api/learning/dashboard").then(setData);
    apiGet<NonNullable<typeof bandEngine>>("/api/learning/band-improvement")
      .then(setBandEngine)
      .catch(() => setBandEngine(null));
    apiGet<{ readiness: ReadinessReport }>("/api/learning/readiness")
      .then((r) => setReadiness(r.readiness))
      .catch(() => setReadiness(null));
  }, []);

  if (!data) return <div className="p-6 text-sm">Đang tải số liệu phân tích...</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
        <h1 className="text-2xl font-bold">Phân tích tiến độ và điểm nghẽn tăng band</h1>
        <Link
          to="/band-booster"
          className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
        >
          Mở Band Booster (chiến thuật tăng band)
        </Link>
      </div>
      <AlertBanner tone="info">
        Mọi số liệu dưới đây đọc trực tiếp từ kết quả làm bài thật trong SQLite, không có dữ liệu mẫu giả lập.
      </AlertBanner>

      {readiness && (
        <Card className="space-y-3 border-[var(--accent-primary)] text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-mono-num text-[var(--accent-primary)] uppercase">
                Đánh giá mức sẵn sàng thi IELTS (Readiness) | Mục tiêu {readiness.targetBand.toFixed(1)}
              </div>
              <h2 className="text-lg font-bold">{readiness.statusLabelVi}</h2>
            </div>
            <BandBadge label="Overall ước lượng" band={readiness.estimatedOverallBand} estimated />
          </div>
          <div className="text-xs text-[var(--ink-secondary)]">
            <strong>Độ tin cậy dữ liệu hiện tại:</strong> {readiness.confidenceLabelVi}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-1">
              <div className="font-semibold">Căn cứ đo lường đã thu thập</div>
              <ul className="list-disc pl-4 space-y-0.5 m-0">
                {readiness.evidenceBasisVi.map((ev) => (
                  <li key={ev}>{ev}</li>
                ))}
              </ul>
            </div>
            <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-1">
              <div className="font-semibold">Bằng chứng còn thiếu &amp; việc cần làm tiếp</div>
              {readiness.missingSkillsVi.length > 0 && (
                <ul className="list-disc pl-4 space-y-0.5 text-[var(--semantic-warn)] m-0">
                  {readiness.missingSkillsVi.map((ms) => (
                    <li key={ms}>{ms}</li>
                  ))}
                </ul>
              )}
              <ul className="list-disc pl-4 space-y-0.5 text-[var(--ink-primary)] m-0">
                {readiness.nextActionsVi.map((act) => (
                  <li key={act}>{act}</li>
                ))}
              </ul>
            </div>
          </div>
          <AlertBanner tone="warn">{readiness.disclaimerVi}</AlertBanner>
        </Card>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <Card className="space-y-2">
          <h2 className="text-lg font-semibold">Lịch sử đánh giá Writing gần đây</h2>
          {data.recentTrends.writing.length === 0 ? (
            <p className="text-[var(--ink-secondary)]">Chưa có bài Writing được chấm.</p>
          ) : (
            <ul className="space-y-1 font-mono-num">
              {data.recentTrends.writing.map((w, i) => (
                <li key={i}>
                  {w.estimated_band !== null ? `Band ${w.estimated_band.toFixed(1)}` : "Chưa ước lượng band (rule offline)"} ({w.created_at.slice(0, 10)})
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="space-y-2">
          <h2 className="text-lg font-semibold">Lịch sử bài đọc Reading gần đây</h2>
          {data.recentTrends.reading.length === 0 ? (
            <p className="text-[var(--ink-secondary)]">Chưa có bài Reading đã nộp.</p>
          ) : (
            <ul className="space-y-1 font-mono-num">
              {data.recentTrends.reading.map((r, i) => (
                <li key={i}>
                  {r.raw_score ?? 0}/{r.total_questions} câu đúng ({r.updated_at.slice(0, 10)})
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {bandEngine && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold">Điểm nghẽn cần gỡ để vượt ngưỡng kẹt band ({bandEngine.bottlenecks.length})</h2>
          {bandEngine.bottlenecks.length === 0 ? (
            <Card className="text-sm text-[var(--ink-secondary)]">
              Chưa phát hiện điểm nghẽn nổi cộm từ lịch sử bài làm. Hãy hoàn thành bài kiểm tra đầu vào hoặc luyện thêm để hệ thống phân tích chuỗi khắc phục 6 bước.
            </Card>
          ) : (
            <div className="space-y-3">
              {bandEngine.bottlenecks.map((bn) => (
                <Card key={bn.id} className="space-y-2.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-[var(--semantic-warn)]">{bn.titleVi}</h3>
                    <span className="text-xs font-mono-num uppercase text-[var(--ink-muted)]">{bn.skill} | {bn.severity}</span>
                  </div>
                  <div className="text-xs text-[var(--ink-secondary)]">{bn.evidenceVi}</div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                    {bn.chain.map((step) => (
                      <Link
                        key={step.stepNumber}
                        to={step.route}
                        className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-xs space-y-0.5 block"
                      >
                        <div className="font-semibold text-[var(--accent-primary)]">
                          Bước {step.stepNumber}: {step.labelVi}
                        </div>
                        <div className="text-[var(--ink-secondary)]">{step.actionVi}</div>
                      </Link>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
