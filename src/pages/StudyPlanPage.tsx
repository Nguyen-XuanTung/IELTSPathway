import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet, apiPost } from "../lib/api";
import { AlertBanner, Button, Card } from "../components/ui/Primitives";
import type { BandStageProfile, PlateauBottleneck } from "@shared/domain/bandImprovement";
import type { LearnerProfile, StudyMinutesPerDay, StudyPlan } from "@shared/schemas/user";

const MINUTE_OPTIONS: StudyMinutesPerDay[] = [30, 60, 90, 120, 180];

export function StudyPlanPage() {
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [bandEngine, setBandEngine] = useState<{
    stages: BandStageProfile[];
    bottlenecks: PlateauBottleneck[];
  } | null>(null);

  useEffect(() => {
    apiGet<{ plan: StudyPlan; profile: LearnerProfile }>("/api/learning/study-plan").then((res) => {
      setPlan(res.plan);
      setProfile(res.profile);
    });
    apiGet<NonNullable<typeof bandEngine>>("/api/learning/band-improvement")
      .then(setBandEngine)
      .catch(() => setBandEngine(null));
  }, []);

  async function changeMinutes(mins: StudyMinutesPerDay) {
    setBusy(true);
    try {
      const res = await apiPost<{ plan: StudyPlan; profile: LearnerProfile }>(
        "/api/learning/study-plan/recalculate",
        { dailyMinutes: mins },
      );
      setPlan(res.plan);
      setProfile(res.profile);
    } finally {
      setBusy(false);
    }
  }

  async function setWeek(week: number) {
    setBusy(true);
    try {
      const res = await apiPost<{ plan: StudyPlan; profile: LearnerProfile }>(
        "/api/learning/study-plan/recalculate",
        { currentWeek: week },
      );
      setPlan(res.plan);
      setProfile(res.profile);
    } finally {
      setBusy(false);
    }
  }

  if (!plan || !profile) {
    return <div className="p-6 text-sm">Đang tải lộ trình...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Lộ trình cá nhân 24 tuần</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Lộ trình tự điều chỉnh theo kết quả đầu vào, thời lượng mỗi ngày và lỗi tái diễn. Bạn luôn có thể mở học bất kỳ kỹ năng hoặc chủ đề nào.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--ink-secondary)]">Thời gian học/ngày:</span>
          {MINUTE_OPTIONS.map((m) => (
            <Button
              key={m}
              size="sm"
              disabled={busy}
              variant={profile.dailyMinutes === m ? "primary" : "secondary"}
              onClick={() => changeMinutes(m)}
            >
              {m} phút
            </Button>
          ))}
        </div>
      </div>

      <AlertBanner tone="info">{plan.adaptationNoteVi}</AlertBanner>

      {bandEngine && (
        <Card className="space-y-3">
          <h2 className="text-base font-bold text-[var(--accent-primary)]">
            5 giai đoạn phát triển năng lực từ Band 5.5 lên 7.5 và 8.0
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs">
            {bandEngine.stages.map((st) => (
              <div key={st.targetBand} className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1.5">
                <div className="font-bold text-[var(--accent-primary)]">{st.titleVi}</div>
                <div className="text-[var(--ink-secondary)]">{st.descriptorSummaryVi}</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--ink-muted)]">
                  {st.keyMilestonesVi.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {bandEngine.bottlenecks.length > 0 && (
            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
              <div className="text-xs font-semibold text-[var(--semantic-warn)]">
                Điểm nghẽn cần ưu tiên xử lý ngay ({bandEngine.bottlenecks.length}):
              </div>
              <div className="grid sm:grid-cols-2 gap-2 text-xs">
                {bandEngine.bottlenecks.map((bn) => (
                  <div key={bn.id} className="p-2.5 rounded bg-[var(--bg-subtle)] space-y-1">
                    <div className="font-semibold">{bn.titleVi}</div>
                    <div className="text-[var(--ink-secondary)]">{bn.evidenceVi}</div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {bn.chain.slice(0, 3).map((s) => (
                        <Link key={s.stepNumber} to={s.route} className="text-[var(--accent-primary)] underline">
                          B{s.stepNumber}: {s.labelVi}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {plan.weeks.map((week) => {
          const isCurrent = week.weekNumber === plan.currentWeek;
          return (
            <Card
              key={week.weekNumber}
              className={isCurrent ? "border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]" : ""}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-sm font-bold">Tuần {week.weekNumber}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                    Giai đoạn {week.stage}
                  </span>
                </div>
                <div className="text-xs font-semibold text-[var(--accent-primary)]">
                  {week.stageTitleVi}
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">{week.weeklyGoalVi}</p>
                <div className="flex flex-wrap gap-1">
                  {week.focusAreas.map((fa, i) => (
                    <span
                      key={i}
                      className="text-[11px] px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                    >
                      {fa}
                    </span>
                  ))}
                </div>
                <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap gap-2 justify-between items-center">
                  <div className="flex flex-wrap gap-1.5">
                    {week.recommendedModules.map((mod) => (
                      <Link
                        key={mod.route + mod.titleVi}
                        to={mod.route}
                        className="text-xs text-[var(--accent-primary)] hover:underline"
                      >
                        {mod.titleVi}
                      </Link>
                    ))}
                  </div>
                  {!isCurrent && (
                    <Button variant="ghost" size="sm" onClick={() => setWeek(week.weekNumber)}>
                      Đặt làm tuần hiện tại
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
