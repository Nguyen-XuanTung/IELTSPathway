import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookMarked, BookOpen, Compass, Mic, PenTool, FileText, Timer, AlertTriangle, Zap, Play } from "lucide-react";
import { apiGet, apiPost, apiPut } from "../lib/api";
import { fetchDiscoveryBootstrap, type DiscoveryBootstrapResponse } from "../lib/discovery";
import { AlertBanner, BandBadge, Button, Card } from "../components/ui/Primitives";
import type { DailyEnglishSession } from "@shared/domain/dailySession";
import type { PlateauBottleneck } from "@shared/domain/bandImprovement";
import type { ErrorNotebookEntry, StudyPlan } from "@shared/schemas/user";

interface DashboardData {
  profile: {
    displayName: string;
    targetOverallBand: number;
    dailyMinutes: number;
    manualListeningBand: number | null;
  };
  plan: StudyPlan;
  latestDiagnostic: { createdAt: string; objectiveScore: number; objectiveTotal: number } | null;
  mastery: {
    vocabDue: number;
  };
  estimates: {
    listeningManual: number | null;
    reading: number | null;
    writing: number | null;
    speaking: number | null;
    overall: number | null;
  };
  weakSubskills: { key: string; rating: string }[];
  topBottlenecks?: PlateauBottleneck[];
  topRecurringErrors: ErrorNotebookEntry[];
  dueErrorsCount: number;
  unfinishedDrafts: { id: string; task_id: string; task_type: string; word_count: number; updated_at: string }[];
  unfinishedReading?: { id: string; passage_or_test_id: string; kind: string; total_questions: number; updated_at: string }[];
}

interface ExamPreferences {
  skippedTypes: string[];
  diagnosticSkipped: boolean;
  ratioSplit: { practice: number; fix: number; theory: number };
}

const SUBSKILL_LABELS: Record<string, string> = {
  wt1_overview: "Overview Task 1",
  wt1_data_accuracy: "Số liệu Task 1",
  wt2_argument: "Lập luận Task 2",
  wt2_cohesion: "Liên kết ý Task 2",
  reading_tfng: "Reading TFNG",
  reading_paraphrase: "Reading Paraphrase",
  speaking_extension: "Mở rộng Speaking",
  grammar_tenses: "Thì động từ",
  grammar_articles: "Mạo từ a/an/the",
  grammar_clauses: "Câu phức",
  vocab_collocation: "Collocations",
};

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [prefs, setPrefs] = useState<ExamPreferences>({
    skippedTypes: [],
    diagnosticSkipped: false,
    ratioSplit: { practice: 70, fix: 20, theory: 10 },
  });
  const [dailySession, setDailySession] = useState<DailyEnglishSession | null>(null);
  const [discoveryBoot, setDiscoveryBoot] = useState<DiscoveryBootstrapResponse | null>(null);
  const [listeningInput, setListeningInput] = useState("");
  const [msg, setMsg] = useState("");
  const [ratioEditOpen, setRatioEditOpen] = useState(false);

  async function load() {
    const [res, prefRes, dailyRes, discRes] = await Promise.all([
      apiGet<DashboardData>("/api/learning/dashboard"),
      apiGet<ExamPreferences>("/api/user/preferences").catch(() => null),
      apiGet<{ session: DailyEnglishSession }>("/api/learning/daily-session").catch(() => null),
      fetchDiscoveryBootstrap().catch(() => null),
    ]);
    setData(res);
    if (prefRes) setPrefs(prefRes);
    setDailySession(dailyRes?.session ?? null);
    setDiscoveryBoot(discRes);
    if (res.profile.manualListeningBand !== null) {
      setListeningInput(String(res.profile.manualListeningBand));
    }
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  async function skipDiagnostic() {
    const updated = await apiPut<ExamPreferences>("/api/user/preferences", {
      diagnosticSkipped: true,
    });
    setPrefs(updated);
  }

  async function applyRatioPreset(practice: number, fix: number, theory: number) {
    const updated = await apiPut<ExamPreferences>("/api/user/preferences", {
      ratioSplit: { practice, fix, theory },
    });
    setPrefs(updated);
    setRatioEditOpen(false);
  }

  async function saveListeningBand(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(listeningInput);
    await apiPost("/api/user/listening-score", { band: num });
    setMsg(`Đã cập nhật điểm Listening tự học: ${num.toFixed(1)}`);
    await load();
  }

  if (!data) {
    return <div className="p-6 text-sm text-[var(--ink-secondary)]">Đang tải không gian luyện thi...</div>;
  }

  const nextTask = data.plan.todayQueue.find((t) => !t.completed) ?? data.plan.todayQueue[0];
  const primaryBottleneck = data.topBottlenecks?.[0];
  const unfinishedReading = data.unfinishedReading ?? [];
  const continueDiscovery = discoveryBoot?.continueItems ?? [];
  const hasResume =
    data.unfinishedDrafts.length > 0 ||
    unfinishedReading.length > 0 ||
    continueDiscovery.length > 0;
  const spotlightDiscovery =
    discoveryBoot?.recommended[0] ?? discoveryBoot?.index.summaries[0] ?? null;

  return (
    <div className="space-y-5">
      {/* Compact Header: Band & Time Split */}
      <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Hôm nay luyện gì?</h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <span>
              Mục tiêu <strong className="font-mono-num text-[var(--ink-primary)]">{data.profile.targetOverallBand.toFixed(1)}+</strong>
            </span>
            <span>|</span>
            <button
              type="button"
              onClick={() => setRatioEditOpen((v) => !v)}
              className="underline cursor-pointer text-[var(--accent-primary)] font-medium"
            >
              Tỷ trọng {prefs.ratioSplit.practice}% luyện đề / {prefs.ratioSplit.fix}% sửa lỗi / {prefs.ratioSplit.theory}% lý thuyết
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <BandBadge label="Reading" band={data.estimates.reading} estimated />
          <BandBadge label="Writing" band={data.estimates.writing} estimated />
          <BandBadge label="Speaking" band={data.estimates.speaking} estimated />
          <BandBadge label="Overall" band={data.estimates.overall} estimated />
        </div>
      </div>

      {/* Clear Two-Door Choice for First-Time & Daily Clarity (Section 34) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="dashboard-two-doors">
        <Link
          to="/exam-prep"
          className="p-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] flex items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="font-bold text-base text-[var(--ink-primary)]">Tôi muốn luyện IELTS</div>
            <div className="text-xs text-[var(--ink-secondary)]">
              Reading, Writing, Speaking, My Playbook và Thi thử bám tiêu chí.
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
        </Link>

        <Link
          to="/discover"
          className="p-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] flex items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="font-bold text-base text-[var(--ink-primary)]">
              Tôi muốn học qua nội dung thú vị
            </div>
            <div className="text-xs text-[var(--ink-secondary)]">
              Xem video, đọc truyện, khám phá What If? và hiểu tiếng Anh trực tiếp theo ngữ cảnh.
            </div>
          </div>
          <Compass className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
        </Link>
      </div>

      {ratioEditOpen && (
        <Card className="space-y-2 text-xs">
          <div className="font-semibold">Điều chỉnh tỷ trọng luyện tập theo nhu cầu hiện tại:</div>
          <div className="flex flex-wrap gap-2">
            {[
              { label: "70% Luyện đề / 20% Sửa lỗi / 10% Lý thuyết (Mặc định)", p: 70, f: 20, t: 10 },
              { label: "60% Luyện đề / 30% Sửa lỗi / 10% Lý thuyết (Gỡ lỗi lặp)", p: 60, f: 30, t: 10 },
              { label: "80% Luyện đề / 15% Sửa lỗi / 5% Lý thuyết (Nước rút)", p: 80, f: 15, t: 5 },
            ].map((preset) => (
              <Button
                key={preset.label}
                variant={prefs.ratioSplit.practice === preset.p ? "primary" : "secondary"}
                size="sm"
                onClick={() => applyRatioPreset(preset.p, preset.f, preset.t)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </Card>
      )}

      {/* Optional Non-blocking Diagnostic Banner */}
      {!data.latestDiagnostic && !prefs.diagnosticSkipped && (
        <AlertBanner tone="info" title="Kiểm tra nhanh điểm yếu hoặc vào luyện ngay">
          <div className="space-y-2 mt-1">
            <p className="text-xs sm:text-sm">
              Bạn không cần làm bài dài trước khi học. Hãy kiểm tra nhanh 5 phút hoặc bỏ qua để mở thẳng đề luyện Writing, Reading và Speaking.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/diagnostic?mode=quick"
                className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
              >
                Kiểm tra nhanh 5 phút
              </Link>
              <Link
                to="/diagnostic"
                className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium"
              >
                Kiểm tra đầy đủ
              </Link>
              <Button variant="ghost" size="sm" onClick={skipDiagnostic}>
                Bỏ qua, vào luyện ngay
              </Button>
            </div>
          </div>
        </AlertBanner>
      )}

      {/* Block 1: Resume In-Progress Work (1 tap) */}
      {hasResume && (
        <Card className="space-y-3 border-[var(--accent-primary)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--accent-primary)]">Tiếp tục bài đang làm</h2>
            <span className="text-xs text-[var(--ink-muted)]">Lưu tự động</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-sm">
            {data.unfinishedDrafts.slice(0, 3).map((d) => (
              <Link
                key={d.id}
                to={`/writing/workspace/${d.task_type === "writing_task_1" ? "task-1" : "task-2"}/${d.task_id}`}
                className="p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    {d.task_type === "writing_task_1" ? "Writing Task 1" : "Writing Task 2"}
                  </div>
                  <div className="font-semibold">{d.task_id}</div>
                </div>
                <span className="text-xs font-mono-num text-[var(--accent-primary)]">
                  {d.word_count} từ &rarr;
                </span>
              </Link>
            ))}
            {unfinishedReading.slice(0, 3).map((r) => (
              <Link
                key={r.id}
                to={`/reading/workspace/${r.passage_or_test_id}`}
                className="p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">Reading đang làm dở</div>
                  <div className="font-semibold">{r.passage_or_test_id}</div>
                </div>
                <span className="text-xs font-mono-num text-[var(--accent-primary)]">
                  {r.total_questions} câu &rarr;
                </span>
              </Link>
            ))}
            {continueDiscovery.slice(0, 2).map(({ summary }) => (
              <Link
                key={summary.key}
                to={
                  summary.kind === "video"
                    ? `/discover/video/${summary.id}`
                    : summary.kind === "story"
                      ? `/discover/story/${summary.id}`
                      : summary.kind === "serial"
                        ? `/discover/serial/${summary.id}/1`
                        : summary.kind === "discover_world"
                          ? `/discover/world/${summary.id}`
                          : `/discover/what-if/${summary.id}`
                }
                className="p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">Đang đọc/xem ({summary.kind})</div>
                  <div className="font-semibold">{summary.title}</div>
                </div>
                <span className="text-xs text-[var(--accent-primary)]">Tiếp tục &rarr;</span>
              </Link>
            ))}
          </div>
        </Card>
      )}

      {/* Block 2: Quick Launch Practice in <= 2 Taps */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">Bắt đầu luyện đề ngay</h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Chọn kỹ năng hoặc mốc thời gian bạn rảnh lúc này để vào thẳng bài tập.
            </p>
          </div>
          {nextTask && (
            <Link
              to={nextTask.route}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--accent-primary)] text-white text-sm font-medium"
            >
              <Play className="w-4 h-4" />
              <span>{nextTask.titleVi}</span>
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-sm">
          {[
            { to: "/train?skill=writing_task_1", label: "Writing Task 1", icon: PenTool },
            { to: "/train?skill=writing_task_2", label: "Writing Task 2", icon: FileText },
            { to: "/train?skill=reading", label: "Reading", icon: BookOpen },
            { to: "/speaking/studio", label: "Speaking ngay", icon: Mic },
            { to: "/mock-tests", label: "Thi thử", icon: Timer },
            { to: "/errors", label: "Ôn lỗi sai", icon: AlertTriangle },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="min-h-[56px] p-3 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] flex items-center gap-2 font-medium"
              >
                <Icon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="font-semibold text-[var(--ink-secondary)]">Luyện nhanh theo thời gian:</span>
          {[5, 10, 15, 20, 30, 60].map((min) => (
            <Link
              key={min}
              to={`/train?minutes=${min}`}
              className="min-h-[36px] inline-flex items-center px-3 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--accent-primary)] font-mono-num font-medium"
            >
              {min} phút
            </Link>
          ))}
        </div>
      </Card>

      {/* Block 2b: My IELTS Playbook Quick Launch */}
      <Card className="space-y-3 border-[var(--accent-primary)]/40" data-testid="dashboard-playbook-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>My IELTS Playbook | Bộ khung của tôi</span>
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Hệ thống khung Writing 3 cấp độ, Idea Bank, Story Bank Part 2 và phương án cứu nguy khi gặp đề khó.
            </p>
          </div>
          <Link
            to="/playbook"
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
          >
            <span>Mở My Playbook</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { to: "/playbook/writing", label: "Khung Writing" },
            { to: "/playbook/speaking", label: "Khung Speaking" },
            { to: "/playbook/banks", label: "Idea Finder & Mẫu câu" },
            { to: "/playbook/stories", label: "Câu chuyện của tôi" },
            { to: "/playbook/practice", label: "Luyện nhớ FSRS & Biến tấu" },
            { to: "/playbook/rescue", label: "Cứu nguy & Ôn trước thi" },
          ].map((chip) => (
            <Link
              key={chip.to}
              to={chip.to}
              className="min-h-[34px] inline-flex items-center px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] font-medium"
            >
              {chip.label}
            </Link>
          ))}
        </div>
      </Card>

      {/* Block 3 & Block 4: Weaknesses + What Boosts Band + Errors to Review */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">Tôi đang yếu ở đâu và tăng band thế nào?</h2>
            <Link
              to="/band-booster"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Mở Band Booster</span>
            </Link>
          </div>

          {primaryBottleneck ? (
            <div className="p-3 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-2 text-sm">
              <div className="font-semibold text-[var(--semantic-warn)]">
                Điểm nghẽn ưu tiên: {primaryBottleneck.titleVi}
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">{primaryBottleneck.evidenceVi}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  to={primaryBottleneck.chain[3]?.route ?? primaryBottleneck.chain[0]?.route ?? "/train"}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
                >
                  <span>Khắc phục ngay</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/band-booster"
                  className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium"
                >
                  Xem chiến thuật tăng band
                </Link>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] space-y-2">
              <p>
                Chưa có điểm nghẽn nổi cộm. Hãy làm 1 bài Writing hoặc Reading để hệ thống chỉ rõ lỗi hay lặp và gợi ý bài sửa trực tiếp.
              </p>
              <Link to="/band-booster" className="text-[var(--accent-primary)] font-semibold hover:underline inline-block">
                Xem 12 chiến thuật Band Booster từ 5.5 lên 7.5
              </Link>
            </div>
          )}

          {data.weakSubskills.length > 0 && (
            <div className="flex flex-wrap gap-1.5 text-xs">
              <span className="text-[var(--ink-muted)] py-0.5">Kỹ năng cần ưu tiên:</span>
              {data.weakSubskills.slice(0, 5).map((ws) => (
                <span
                  key={ws.key}
                  className="px-2 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                >
                  {SUBSKILL_LABELS[ws.key] ?? ws.key}
                </span>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">Bài tập nào cần ôn lại hôm nay?</h2>
            <Link to="/errors" className="text-xs font-semibold text-[var(--accent-primary)] hover:underline">
              Sổ lỗi sai ({data.dueErrorsCount} đến hạn)
            </Link>
          </div>

          {data.topRecurringErrors.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)]">
              Chưa có lỗi tồn đọng. Khi bạn làm bài Writing, Reading hoặc Speaking, hệ thống tự giữ lại tối đa các lỗi quan trọng nhất tại đây để bạn sửa và luyện lại.
            </p>
          ) : (
            <ul className="space-y-2 list-none p-0 m-0 text-xs">
              {data.topRecurringErrors.slice(0, 3).map((err) => (
                <li
                  key={err.id}
                  className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-start justify-between gap-2"
                >
                  <div>
                    <span className="text-[var(--semantic-error)]">{err.originalText}</span> {"->"}{" "}
                    <span className="text-[var(--semantic-ok)] font-medium">{err.correction}</span>
                    <div className="text-[var(--ink-muted)] mt-0.5">{err.explanationVi}</div>
                  </div>
                  <span className="font-mono-num px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] shrink-0">
                    {err.recurrenceCount}x
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <Link
              to="/errors"
              className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-xs font-medium"
            >
              Chữa lỗi và luyện lại ngay
            </Link>
            <Link
              to="/flashcards"
              className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
            >
              Ôn từ FSRS ({data.mastery.vocabDue} đến hạn)
            </Link>
          </div>
          {spotlightDiscovery && (
            <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-semibold text-[var(--accent-primary)]">Khám phá thú vị hôm nay: </span>
                <span className="text-[var(--ink-primary)]">{spotlightDiscovery.title}</span>
              </div>
              <Link
                to={
                  spotlightDiscovery.kind === "video"
                    ? `/discover/video/${spotlightDiscovery.id}`
                    : spotlightDiscovery.kind === "story"
                      ? `/discover/story/${spotlightDiscovery.id}`
                      : spotlightDiscovery.kind === "serial"
                        ? `/discover/serial/${spotlightDiscovery.id}/1`
                        : spotlightDiscovery.kind === "discover_world"
                          ? `/discover/world/${spotlightDiscovery.id}`
                          : `/discover/what-if/${spotlightDiscovery.id}`
                }
                className="px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-medium"
              >
                Mở đọc / xem ngay
              </Link>
            </div>
          )}
        </Card>
      </div>

      {/* Collapsible Secondary Tools: Listening Band & Topic Daily English */}
      <details className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm">
        <summary className="font-semibold cursor-pointer text-[var(--ink-secondary)]">
          Nhập điểm Listening tự học và xem gợi ý Daily English theo chủ đề
        </summary>
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="font-semibold">Cập nhật điểm Listening bạn tự luyện bên ngoài</div>
            <form onSubmit={saveListeningBand} className="flex flex-wrap gap-2">
              <input
                type="number"
                step="0.5"
                min="0"
                max="9"
                value={listeningInput}
                onChange={(e) => setListeningInput(e.target.value)}
                placeholder="Ví dụ: 6.5"
                className="w-36 px-3 py-2 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-num"
              />
              <Button type="submit" size="sm">
                Lưu điểm Listening
              </Button>
            </form>
            {msg && <div className="text-xs text-[var(--semantic-ok)]">{msg}</div>}
          </div>

          {dailySession && (
            <div className="space-y-2 text-xs">
              <div className="font-semibold text-sm">Chủ đề hôm nay: {dailySession.topicTitleVi}</div>
              <div className="flex flex-wrap gap-2">
                {dailySession.steps.slice(0, 4).map((st) => (
                  <Link
                    key={st.order}
                    to={st.route}
                    className="px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)]"
                  >
                    {st.titleVi}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
