import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { apiGet, apiPost } from "../lib/api";
import { AlertBanner, BandBadge, Button, Card, EmptyState, MasteryMeter } from "../components/ui/Primitives";
import type { DailyEnglishSession } from "@shared/domain/dailySession";
import type { ErrorNotebookEntry, StudyPlan } from "@shared/schemas/user";

interface DashboardData {
  profile: {
    displayName: string;
    targetOverallBand: number;
    dailyMinutes: number;
    manualListeningBand: number | null;
  };
  contentCounts: Record<string, number>;
  plan: StudyPlan;
  latestDiagnostic: { createdAt: string; objectiveScore: number; objectiveTotal: number } | null;
  mastery: {
    lessonsOpenedOrCompleted: number;
    lessonsActuallyMastered: number;
    vocabStudied: number;
    vocabDue: number;
    vocabMasteredPassive: number;
    vocabMasteredActive: number;
  };
  estimates: {
    listeningManual: number | null;
    reading: number | null;
    writing: number | null;
    speaking: number | null;
    overall: number | null;
  };
  weakSubskills: { key: string; rating: string }[];
  topRecurringErrors: ErrorNotebookEntry[];
  dueErrorsCount: number;
  unfinishedDrafts: { id: string; task_id: string; task_type: string; word_count: number; updated_at: string }[];
  mockHistory: { id: string; title: string; mock_type: string; overall_estimated_band: number | null; created_at: string }[];
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [dailySession, setDailySession] = useState<DailyEnglishSession | null>(null);
  const [checkAns, setCheckAns] = useState<Record<string, string>>({});
  const [listeningInput, setListeningInput] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    const [res, dailyRes] = await Promise.all([
      apiGet<DashboardData>("/api/learning/dashboard"),
      apiGet<{ session: DailyEnglishSession }>("/api/learning/daily-session").catch(() => null),
    ]);
    setData(res);
    setDailySession(dailyRes?.session ?? null);
    if (res.profile.manualListeningBand !== null) {
      setListeningInput(String(res.profile.manualListeningBand));
    }
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  async function toggleTask(taskId: string, completed: boolean) {
    const res = await apiPost<{ plan: StudyPlan }>("/api/learning/study-plan/toggle-task", {
      taskId,
      completed,
    });
    setData((prev) => (prev ? { ...prev, plan: res.plan } : prev));
  }

  async function saveListeningBand(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(listeningInput);
    await apiPost("/api/user/listening-score", { band: num });
    setMsg(`Đã cập nhật điểm Listening thủ công: ${num.toFixed(1)}`);
    await load();
  }

  if (!data) {
    return <div className="p-6 text-sm text-[var(--ink-secondary)]">Đang tải bảng điều khiển...</div>;
  }

  const nextTask = data.plan.todayQueue.find((t) => !t.completed) ?? data.plan.todayQueue[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Kế hoạch học tập hôm nay</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Tuần {data.plan.currentWeek}/{data.plan.totalWeeks} | Mục tiêu{" "}
            <strong className="font-mono-num">{data.profile.targetOverallBand.toFixed(1)}</strong> | Thời lượng{" "}
            <strong className="font-mono-num">{data.profile.dailyMinutes} phút/ngày</strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <BandBadge label="Reading" band={data.estimates.reading} estimated={!data.mockHistory.length} />
          <BandBadge label="Writing" band={data.estimates.writing} estimated />
          <BandBadge label="Speaking" band={data.estimates.speaking} estimated />
          <BandBadge label="Listening (tự nhập)" band={data.estimates.listeningManual} />
          <BandBadge label="Overall" band={data.estimates.overall} estimated />
        </div>
      </div>

      {!data.latestDiagnostic && (
        <AlertBanner tone="warn" title="Chưa có dữ liệu kiểm tra đầu vào">
          <div className="flex flex-wrap items-center justify-between gap-3 mt-1">
            <span>
              Hệ thống không tự giả định trình độ của bạn. Hãy làm bài kiểm tra đầu vào để đo từng kỹ năng nhỏ và xếp thứ tự ưu tiên chính xác.
            </span>
            <Link
              to="/diagnostic"
              className="px-3 py-1.5 rounded-md bg-[var(--accent-primary)] text-white text-xs font-medium"
            >
              Làm bài kiểm tra đầu vào
            </Link>
          </div>
        </AlertBanner>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-5">
          {dailySession && (
            <Card className="space-y-3 border-[var(--accent-primary)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-mono-num uppercase text-[var(--accent-primary)]">
                    Daily English thống nhất chủ đề | {dailySession.plannedMinutes}/{dailySession.dailyMinutesCap} phút
                  </div>
                  <h2 className="text-lg font-bold">{dailySession.topicTitleVi}</h2>
                </div>
                <Link
                  to={`/topics/${dailySession.topicId}`}
                  className="text-xs px-2.5 py-1 rounded border border-[var(--accent-primary)] text-[var(--accent-primary)]"
                >
                  Mở kho từ &amp; ý chủ đề
                </Link>
              </div>

              {dailySession.throttle.throttled && (
                <AlertBanner tone="warn">
                  {dailySession.throttle.messageVi}
                </AlertBanner>
              )}

              <div className="space-y-1.5 text-xs">
                {dailySession.steps.map((st) => (
                  <div
                    key={st.order}
                    className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-start justify-between gap-2"
                  >
                    <div>
                      <Link to={st.route} className="font-semibold text-[var(--ink-primary)] hover:underline">
                        Bước {st.order}: {st.titleVi}
                      </Link>
                      <div className="text-[var(--ink-secondary)] mt-0.5">{st.descriptionVi}</div>
                    </div>
                    <span className="font-mono-num text-[var(--ink-muted)] shrink-0">
                      {st.estimatedMinutes}p
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                <div className="text-xs font-semibold text-[var(--accent-primary)]">
                  Kiểm tra nhanh chốt kiến thức cuối phiên Daily English
                </div>
                {dailySession.endOfSessionChecks.map((chk) => {
                  const chosen = checkAns[chk.id] ?? "";
                  const isRight = chosen !== "" && chosen === chk.correctAnswer;
                  return (
                    <div key={chk.id} className="p-2 rounded bg-[var(--bg-subtle)] text-xs space-y-1.5">
                      <div className="font-medium">{chk.promptVi}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {chk.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setCheckAns((p) => ({ ...p, [chk.id]: opt }))}
                            className={`px-2 py-1 rounded border cursor-pointer text-left ${
                              chosen === opt
                                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                                : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {chosen && (
                        <div className={isRight ? "text-[var(--semantic-ok)]" : "text-[var(--semantic-error)]"}>
                          {isRight ? "Chính xác. " : `Đáp án đúng là "${chk.correctAnswer}". `}
                          {chk.explanationVi}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Danh sách việc cần làm hôm nay</h2>
              {nextTask && (
                <Link
                  to={nextTask.route}
                  className="inline-flex items-center gap-1 text-sm font-medium text-[var(--accent-primary)] hover:underline"
                >
                  <span>Học bài ưu tiên tiếp theo</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
            <div className="space-y-2">
              {data.plan.todayQueue.map((task) => (
                <div
                  key={task.id}
                  className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleTask(task.id, !task.completed)}
                      aria-label={`Đánh dấu ${task.titleVi}`}
                      className="mt-0.5 text-[var(--accent-primary)] cursor-pointer"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <Circle className="w-5 h-5 text-[var(--ink-muted)]" />
                      )}
                    </button>
                    <div>
                      <Link
                        to={task.route}
                        className={`font-medium text-sm hover:underline ${
                          task.completed ? "line-through text-[var(--ink-muted)]" : ""
                        }`}
                      >
                        {task.titleVi}
                      </Link>
                      <div className="text-xs text-[var(--ink-secondary)] mt-0.5">{task.reasonVi}</div>
                    </div>
                  </div>
                  <span className="font-mono-num text-xs text-[var(--ink-muted)] shrink-0">
                    {task.estimatedMinutes} phút
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Lỗi tái diễn cần xử lý</h2>
              <Link to="/errors" className="text-sm text-[var(--accent-primary)] hover:underline">
                Mở Sổ lỗi sai ({data.dueErrorsCount} đến hạn)
              </Link>
            </div>
            {data.topRecurringErrors.length === 0 ? (
              <EmptyState
                title="Chưa ghi nhận lỗi tái diễn"
                description="Khi bạn làm bài Grammar, Reading, Writing hoặc Speaking, các lỗi mắc phải sẽ tự động lưu tại đây để ôn tập."
              />
            ) : (
              <ul className="space-y-2 list-none p-0 m-0 text-sm">
                {data.topRecurringErrors.map((err) => (
                  <li
                    key={err.id}
                    className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="text-[var(--semantic-error)]">{err.originalText}</span> {"->"}{" "}
                      <span className="text-[var(--semantic-ok)] font-medium">{err.correction}</span>
                      <div className="text-xs text-[var(--ink-muted)]">{err.explanationVi}</div>
                    </div>
                    <span className="font-mono-num text-xs px-2 py-0.5 rounded bg-[var(--bg-subtle)] shrink-0">
                      Lặp {err.recurrenceCount}x
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <Card className="space-y-3">
            <h2 className="text-lg font-semibold">Hoàn thành bài vs Thành thạo thực tế</h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Mở hoặc hoàn thành bài học không đồng nghĩa với đã thành thạo. Thành thạo chỉ được tính khi bài kiểm tra độc lập hoặc thẻ FSRS đạt ngưỡng ổn định.
            </p>
            <div className="space-y-3 pt-1">
              <MasteryMeter
                label="Bài học đã thành thạo (điểm >= 80%)"
                value={
                  data.mastery.lessonsOpenedOrCompleted > 0
                    ? (data.mastery.lessonsActuallyMastered / data.mastery.lessonsOpenedOrCompleted) * 100
                    : 0
                }
                sublabel={`${data.mastery.lessonsActuallyMastered}/${data.mastery.lessonsOpenedOrCompleted} bài đã mở`}
              />
              <MasteryMeter
                label="Từ vựng nhớ thụ động (FSRS >= 7 ngày)"
                value={
                  data.mastery.vocabStudied > 0
                    ? (data.mastery.vocabMasteredPassive / data.mastery.vocabStudied) * 100
                    : 0
                }
                sublabel={`${data.mastery.vocabMasteredPassive}/${data.mastery.vocabStudied} từ`}
              />
              <MasteryMeter
                label="Từ vựng dùng chủ động (FSRS >= 7 ngày)"
                value={
                  data.mastery.vocabStudied > 0
                    ? (data.mastery.vocabMasteredActive / data.mastery.vocabStudied) * 100
                    : 0
                }
                sublabel={`${data.mastery.vocabMasteredActive}/${data.mastery.vocabStudied} từ`}
              />
            </div>
            <div className="pt-2 flex flex-wrap gap-2">
              <Link
                to="/flashcards"
                className="px-3 py-1.5 text-xs rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)]"
              >
                Ôn {data.mastery.vocabDue} từ vựng đến hạn
              </Link>
              <Link
                to="/analytics"
                className="px-3 py-1.5 text-xs rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)]"
              >
                Xem phân tích chi tiết
              </Link>
            </div>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-lg font-semibold">Nhập điểm Listening tự luyện</h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Nền tảng không xây chương trình Listening riêng. Nhập điểm Listening bạn tự luyện để hệ thống tính Overall Band theo quy tắc làm tròn IELTS.
            </p>
            <form onSubmit={saveListeningBand} className="flex gap-2">
              <input
                type="number"
                step="0.5"
                min="0"
                max="9"
                value={listeningInput}
                onChange={(e) => setListeningInput(e.target.value)}
                placeholder="Ví dụ: 6.5"
                className="w-36 px-3 py-1.5 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-num"
              />
              <Button type="submit" size="sm">
                Lưu điểm Listening
              </Button>
            </form>
            {msg && <div className="text-xs text-[var(--semantic-ok)]">{msg}</div>}
          </Card>

          {data.unfinishedDrafts.length > 0 && (
            <Card className="space-y-2">
              <h2 className="text-base font-semibold">Bài viết đang làm dở</h2>
              <ul className="space-y-1.5 list-none p-0 m-0 text-sm">
                {data.unfinishedDrafts.map((d) => (
                  <li key={d.id} className="flex items-center justify-between">
                    <Link
                      to={`/writing/workspace/${d.task_type === "writing_task_1" ? "task-1" : "task-2"}/${d.task_id}`}
                      className="text-[var(--accent-primary)] hover:underline"
                    >
                      {d.task_id}
                    </Link>
                    <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                      {d.word_count} từ
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
