import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, EyeOff, RotateCcw } from "lucide-react";
import { apiGet, apiPut } from "../lib/api";
import { AlertBanner, Button, Card, DifficultyTag } from "../components/ui/Primitives";

interface CatalogItem {
  id: string;
  skill: "writing_task_1" | "writing_task_2" | "reading" | "speaking";
  formatType: string;
  title: string;
  promptPreview: string;
  topic: string;
  difficulty: string;
  estimatedMinutes: number;
  route: string;
  weakReasonVi: string | null;
}

interface CatalogResponse {
  total: number;
  skippedTypes: string[];
  topics: string[];
  formatTypes: string[];
  recommended: CatalogItem[];
  items: CatalogItem[];
}

const SKILL_LABELS: Record<string, string> = {
  all: "Tất cả kỹ năng",
  writing_task_1: "Writing Task 1",
  writing_task_2: "Writing Task 2",
  reading: "Reading",
  speaking: "Speaking",
};

export function SmartPracticePage() {
  const [params, setParams] = useSearchParams();
  const [skill, setSkill] = useState(params.get("skill") ?? "all");
  const [minutes, setMinutes] = useState<number>(Number(params.get("minutes") ?? 0));
  const [difficulty, setDifficulty] = useState(params.get("difficulty") ?? "all");
  const [topic, setTopic] = useState("all");
  const [formatType, setFormatType] = useState(params.get("type") ?? "all");
  const [practiceMode, setPracticeMode] = useState<"study" | "independent" | "exam">("study");
  const [includeSkipped, setIncludeSkipped] = useState(false);
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);

  const loadCatalog = useCallback(async () => {
    const query = new URLSearchParams({
      skill,
      difficulty,
      topic,
      type: formatType,
      minutes: String(minutes),
      includeSkipped: String(includeSkipped),
    });
    const res = await apiGet<CatalogResponse>(`/api/learning/practice-catalog?${query.toString()}`);
    setCatalog(res);
  }, [skill, difficulty, topic, formatType, minutes, includeSkipped]);

  useEffect(() => {
    loadCatalog().catch(() => undefined);
  }, [loadCatalog]);

  function updateMinuteFilter(min: number) {
    const next = minutes === min ? 0 : min;
    setMinutes(next);
    const nextParams = new URLSearchParams(params);
    if (next > 0) nextParams.set("minutes", String(next));
    else nextParams.delete("minutes");
    setParams(nextParams, { replace: true });
  }

  async function toggleSkipFormat(fmt: string) {
    if (!catalog) return;
    const exists = catalog.skippedTypes.includes(fmt);
    const nextSkipped = exists
      ? catalog.skippedTypes.filter((x) => x !== fmt)
      : [...catalog.skippedTypes, fmt];
    await apiPut("/api/user/preferences", { skippedTypes: nextSkipped });
    await loadCatalog();
  }

  function buildModeRoute(baseRoute: string): string {
    const joiner = baseRoute.includes("?") ? "&" : "?";
    return `${baseRoute}${joiner}mode=${practiceMode}`;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Luyện đề thông minh</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Chọn thời lượng rảnh, chế độ luyện và dạng bài cần nâng điểm để vào thẳng phòng làm bài.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/playbook" className="text-xs font-semibold text-[var(--accent-primary)] hover:underline">
            Mở My Playbook &rarr;
          </Link>
          <Link to="/mock-tests" className="text-xs font-semibold text-[var(--accent-primary)] hover:underline">
            Mở khu Thi thử 3 kỹ năng &rarr;
          </Link>
        </div>
      </div>

      {/* Quick Duration & Practice Mode */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--ink-secondary)]">Thời gian rảnh:</span>
          {[0, 5, 10, 15, 20, 30, 60].map((min) => (
            <button
              key={min}
              type="button"
              onClick={() => updateMinuteFilter(min)}
              className={`min-h-[38px] px-3 py-1.5 text-xs rounded border cursor-pointer font-mono-num ${
                minutes === min
                  ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                  : "bg-[var(--bg-canvas)] border-[var(--border-subtle)]"
              }`}
            >
              {min === 0 ? "Mọi thời lượng" : `${min} phút`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--ink-secondary)]">Chế độ làm bài:</span>
          {[
            { id: "study", label: "Luyện có hướng dẫn" },
            { id: "independent", label: "Luyện độc lập" },
            { id: "exam", label: "Thi thử tính giờ" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPracticeMode(m.id as typeof practiceMode)}
              className={`min-h-[38px] px-3 py-1.5 text-xs rounded border cursor-pointer ${
                practiceMode === m.id
                  ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                  : "bg-[var(--bg-canvas)] border-[var(--border-subtle)]"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <select
            aria-label="Lọc kỹ năng"
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            className="min-h-[40px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          >
            {Object.entries(SKILL_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc độ khó"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="min-h-[40px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          >
            <option value="all">Mọi độ khó</option>
            {["5.5", "6.0", "6.5", "7.0", "7.5"].map((b) => (
              <option key={b} value={b}>
                Band {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc dạng đề"
            value={formatType}
            onChange={(e) => setFormatType(e.target.value)}
            className="min-h-[40px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          >
            <option value="all">Tất cả dạng bài</option>
            {(catalog?.formatTypes ?? []).map((ft) => (
              <option key={ft} value={ft}>
                {ft}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc chủ đề"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="min-h-[40px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          >
            <option value="all">Tất cả chủ đề</option>
            {(catalog?.topics ?? []).map((tp) => (
              <option key={tp} value={tp}>
                {tp}
              </option>
            ))}
          </select>
        </div>

        {catalog && catalog.skippedTypes.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <span className="text-[var(--ink-muted)]">
              Đang ẩn {catalog.skippedTypes.length} dạng đã đánh dấu thành thạo:{" "}
              {catalog.skippedTypes.join(", ")}
            </span>
            <Button variant="ghost" size="sm" onClick={() => setIncludeSkipped((v) => !v)}>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{includeSkipped ? "Ẩn lại các dạng đã thành thạo" : "Hiện cả dạng đã bỏ qua"}</span>
            </Button>
          </div>
        )}
      </Card>

      {!catalog ? (
        <div className="p-6 text-sm text-[var(--ink-secondary)]">Đang lọc đề luyện tập...</div>
      ) : (
        <>
          {catalog.recommended.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-base font-bold text-[var(--accent-primary)]">
                Đề xuất ưu tiên theo điểm yếu của bạn
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {catalog.recommended.map((item) => (
                  <Card key={`rec-${item.skill}-${item.id}`} className="border-[var(--accent-primary)] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-num text-[var(--accent-primary)] font-semibold">
                        {SKILL_LABELS[item.skill]} | {item.formatType} | {item.estimatedMinutes}p
                      </span>
                      <DifficultyTag band={item.difficulty} />
                    </div>
                    <div className="font-bold text-sm">{item.title}</div>
                    {item.weakReasonVi && (
                      <div className="text-xs text-[var(--semantic-warn)]">{item.weakReasonVi}</div>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => toggleSkipFormat(item.formatType)}
                        className="text-xs text-[var(--ink-muted)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Bỏ qua dạng {item.formatType}</span>
                      </button>
                      <Link
                        to={buildModeRoute(item.route)}
                        className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
                      >
                        <span>Luyện ngay</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <div className="text-xs text-[var(--ink-muted)]">
              Tìm thấy {catalog.total} bài khớp bộ lọc
            </div>
            {catalog.items.length === 0 ? (
              <AlertBanner tone="info">
                Không có bài khớp tất cả bộ lọc hiện tại. Hãy nới thời lượng hoặc bỏ bớt bộ lọc chủ đề.
              </AlertBanner>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {catalog.items.map((item) => {
                  const isSkipped = catalog.skippedTypes.includes(item.formatType);
                  return (
                    <Card key={`${item.skill}-${item.id}`} className="flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono-num text-[var(--accent-primary)]">
                            {SKILL_LABELS[item.skill]} | {item.formatType}
                          </span>
                          <DifficultyTag band={item.difficulty} />
                        </div>
                        <h3 className="text-sm font-bold">{item.title}</h3>
                        <p className="text-xs text-[var(--ink-secondary)] line-clamp-2">{item.promptPreview}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                        <button
                          type="button"
                          onClick={() => toggleSkipFormat(item.formatType)}
                          className="text-xs text-[var(--ink-muted)] hover:underline cursor-pointer"
                        >
                          {isSkipped ? `Khôi phục ${item.formatType}` : `Bỏ qua ${item.formatType}`}
                        </button>
                        <Link
                          to={buildModeRoute(item.route)}
                          className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
                        >
                          <span>Mở bài ({item.estimatedMinutes}p)</span>
                        </Link>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
