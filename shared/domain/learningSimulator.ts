import { buildTodayQueue } from "./adaptivePlan.js";
import { buildDailyEnglishSession } from "./dailySession.js";
import {
  computeBacklogThrottle,
  createEmptyDimensionProgress,
  createInitialFsrsCard,
  isWordTrulyMastered,
  scheduleFsrsCard,
  type FsrsRating,
  type VocabDimensionProgress,
} from "./fsrs.js";
import type { FsrsCardState, StudyMinutesPerDay, SubskillKey, SubskillRating } from "../schemas/user.js";

export interface LearnerSimProfile {
  id: string;
  labelVi: string;
  baseDailyMinutes: StudyMinutesPerDay;
  subskillRatings: Partial<Record<SubskillKey, SubskillRating>>;
  forgetProbability: number;
  skipProbability: number;
  hiatusDays?: [number, number][];
  scheduleTransitions?: { afterDay: number; minutes: StudyMinutesPerDay }[];
  errorCreationRate: number;
}

export const LEARNER_SIM_PROFILES: LearnerSimProfile[] = [
  {
    id: "weak_writing",
    labelVi: "Học viên yếu Writing Task 1 & Task 2 (60 phút/ngày)",
    baseDailyMinutes: 60,
    subskillRatings: {
      wt1_overview: "yeu",
      wt1_data_accuracy: "yeu",
      wt2_argument: "yeu",
      grammar_clauses: "trung_binh",
      reading_tfng: "kha",
    },
    forgetProbability: 0.16,
    skipProbability: 0.08,
    errorCreationRate: 0.55,
  },
  {
    id: "weak_speaking",
    labelVi: "Học viên yếu phản xạ Speaking (60 phút/ngày)",
    baseDailyMinutes: 60,
    subskillRatings: {
      speaking_extension: "yeu",
      vocab_collocation: "yeu",
      grammar_tenses: "trung_binh",
    },
    forgetProbability: 0.18,
    skipProbability: 0.1,
    errorCreationRate: 0.45,
  },
  {
    id: "slow_reader",
    labelVi: "Học viên đọc chậm, yếu TFNG và Paraphrase (60 phút/ngày)",
    baseDailyMinutes: 60,
    subskillRatings: {
      reading_tfng: "yeu",
      reading_paraphrase: "yeu",
      vocab_collocation: "trung_binh",
    },
    forgetProbability: 0.15,
    skipProbability: 0.05,
    errorCreationRate: 0.35,
  },
  {
    id: "forgetful_vocab",
    labelVi: "Học viên hay quên từ vựng (tỷ lệ quên 42%)",
    baseDailyMinutes: 60,
    subskillRatings: {
      vocab_collocation: "yeu",
      grammar_articles: "trung_binh",
    },
    forgetProbability: 0.42,
    skipProbability: 0.1,
    errorCreationRate: 0.5,
  },
  {
    id: "irregular_schedule",
    labelVi: "Học viên học không đều (bỏ khoảng 32% số ngày)",
    baseDailyMinutes: 60,
    subskillRatings: {
      wt2_argument: "trung_binh",
      reading_paraphrase: "trung_binh",
      speaking_extension: "yeu",
    },
    forgetProbability: 0.22,
    skipProbability: 0.32,
    errorCreationRate: 0.45,
  },
  {
    id: "hiatus_recovery",
    labelVi: "Học viên nghỉ liền nhiều ngày rồi quay lại (ngày 21-28 và 90-96)",
    baseDailyMinutes: 60,
    subskillRatings: {
      wt1_overview: "trung_binh",
      grammar_clauses: "yeu",
    },
    forgetProbability: 0.2,
    skipProbability: 0.05,
    hiatusDays: [
      [21, 28],
      [90, 96],
    ],
    errorCreationRate: 0.4,
  },
  {
    id: "changing_study_time",
    labelVi: "Học viên đổi thời lượng học (30 -> 90 -> 60 -> 30 phút)",
    baseDailyMinutes: 30,
    subskillRatings: {
      reading_tfng: "trung_binh",
      wt2_cohesion: "yeu",
    },
    forgetProbability: 0.18,
    skipProbability: 0.08,
    scheduleTransitions: [
      { afterDay: 30, minutes: 90 },
      { afterDay: 75, minutes: 60 },
      { afterDay: 130, minutes: 30 },
    ],
    errorCreationRate: 0.38,
  },
  {
    id: "plateau_65",
    labelVi: "Học viên chững band 6.5 (nhiều lỗi lặp cần chuyển hóa)",
    baseDailyMinutes: 90,
    subskillRatings: {
      wt2_cohesion: "trung_binh",
      grammar_articles: "yeu",
      grammar_clauses: "trung_binh",
      reading_paraphrase: "trung_binh",
      speaking_extension: "trung_binh",
    },
    forgetProbability: 0.14,
    skipProbability: 0.04,
    errorCreationRate: 0.72,
  },
];

export interface SimulationHorizonSummary {
  horizonDays: 30 | 60 | 90 | 180;
  activeStudyDays: number;
  peakDueBacklog: number;
  daysThrottled: number;
  avgPlannedMinutes: number;
  maxPlannedMinutes: number;
  dailyMinutesLimitExceeded: boolean;
  totalVocabStudied: number;
  vocabTrulyMastered: number;
  errorsLogged: number;
  errorsResolved: number;
  recoveryDaysAfterHiatus: number;
}

export interface ProfileSimulationResult {
  profileId: string;
  labelVi: string;
  horizons: SimulationHorizonSummary[];
  invariants: {
    workloadBounded: boolean;
    throttledWhenBacklogged: boolean;
    hiatusRecoveryClean: boolean;
  };
  disclaimerVi: string;
}

function deterministicRand(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function resolveDailyBudget(profile: LearnerSimProfile, day: number): StudyMinutesPerDay {
  let mins = profile.baseDailyMinutes;
  if (profile.scheduleTransitions) {
    for (const tr of profile.scheduleTransitions) {
      if (day > tr.afterDay) mins = tr.minutes;
    }
  }
  return mins;
}

function isInHiatus(profile: LearnerSimProfile, day: number): boolean {
  if (!profile.hiatusDays) return false;
  return profile.hiatusDays.some(([start, end]) => day >= start && day <= end);
}

export function simulateLearnerProfile(
  profile: LearnerSimProfile,
  maxDays = 180,
): ProfileSimulationResult {
  const rand = deterministicRand(
    profile.id.split("").reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 31), 97),
  );
  const startMs = Date.UTC(2026, 0, 1, 8, 0, 0);

  const cards = new Map<string, FsrsCardState>();
  const dims = new Map<string, VocabDimensionProgress>();
  let nextVocabSeq = 1;
  let openErrors = 2;
  let resolvedErrors = 0;
  let loggedErrors = 2;

  let activeStudyDays = 0;
  let peakDueBacklog = 0;
  let daysThrottled = 0;
  let sumPlannedMinutes = 0;
  let maxPlannedMinutes = 0;
  let limitExceeded = false;
  let throttledWhenHeavy = true;
  const hiatusEndDay = profile.hiatusDays?.[0]?.[1] ?? -1;
  let postHiatusBacklogResolvedDay = -1;

  const horizons: SimulationHorizonSummary[] = [];
  const targets = new Set([30, 60, 90, 180]);

  for (let day = 1; day <= maxDays; day++) {
    const now = new Date(startMs + (day - 1) * 86400000);
    const todayIso = now.toISOString().slice(0, 10);
    const dailyMinutes = resolveDailyBudget(profile, day);

    let dueVocabCount = 0;
    const dueIds: string[] = [];
    for (const [vid, card] of cards.entries()) {
      if (new Date(card.dueAt).getTime() <= now.getTime()) {
        dueVocabCount++;
        dueIds.push(vid);
      }
    }
    if (dueVocabCount + openErrors > peakDueBacklog) {
      peakDueBacklog = dueVocabCount + openErrors;
    }

    const absent = isInHiatus(profile, day) || rand() < profile.skipProbability;

    if (!absent) {
      activeStudyDays++;
      const throttle = computeBacklogThrottle({
        dueVocabCount,
        dueErrorCount: Math.min(openErrors, 15),
        dailyMinutes,
      });
      if (throttle.throttled) daysThrottled++;
      if (throttle.level === "heavy" && throttle.maxNewVocab !== 0) {
        throttledWhenHeavy = false;
      }

      const queue = buildTodayQueue({
        dailyMinutes,
        subskillRatings: profile.subskillRatings,
        dueVocabCount,
        dueErrorCount: openErrors,
        recurringErrorCategories: ["grammar_clauses", "wt2_argument"],
        now,
      });
      const session = buildDailyEnglishSession({
        dateIso: todayIso,
        dailyMinutes,
        dueVocabCount,
        dueErrorCount: openErrors,
        subskillRatings: profile.subskillRatings,
        recurringErrorCategories: ["grammar_clauses"],
        topic: {
          id: `topic-${((day - 1) % 52) + 1}`,
          topic: "education",
          title: "Topic Simulation",
          keyCollocations: ["academic progress", "lifelong learning", "clear structure"],
          backgroundVi: "Mô phỏng phiên học hàng ngày.",
        },
      });

      const queueTotal = queue.reduce((a, t) => a + t.estimatedMinutes, 0);
      const dayPlanned = Math.max(queueTotal, session.plannedMinutes);
      sumPlannedMinutes += dayPlanned;
      if (dayPlanned > maxPlannedMinutes) maxPlannedMinutes = dayPlanned;
      if (dayPlanned > dailyMinutes) limitExceeded = true;

      // Review up to 24 due cards per session
      const reviewCap = throttle.throttled ? 28 : 20;
      for (const vid of dueIds.slice(0, reviewCap)) {
        const curCard = cards.get(vid)!;
        const forgot = rand() < profile.forgetProbability;
        const rating: FsrsRating = forgot ? 1 : rand() < 0.72 ? 3 : 4;
        const nextCard = scheduleFsrsCard(curCard, rating, now);
        cards.set(vid, nextCard);

        const curDim = dims.get(vid) ?? createEmptyDimensionProgress(vid);
        if (rating >= 3) {
          const sameDay = curDim.lastPracticedDate === todayIso;
          dims.set(vid, {
            ...curDim,
            recognitionHits: curDim.recognitionHits + 1,
            activeRecallHits: curDim.activeRecallHits + 1,
            collocationHits: curDim.collocationHits + 1,
            sentenceProductionHits:
              nextCard.reps >= 2 ? curDim.sentenceProductionHits + 1 : curDim.sentenceProductionHits,
            distinctReviewDays: sameDay ? curDim.distinctReviewDays : curDim.distinctReviewDays + 1,
            lastPracticedDate: todayIso,
          });
        }
      }

      // Introduce throttled new cards
      for (let k = 0; k < throttle.maxNewVocab; k++) {
        const vid = `sim-voc-${nextVocabSeq++}`;
        const initial = createInitialFsrsCard(vid, "active", now);
        const reviewed = scheduleFsrsCard(initial, 3, now);
        cards.set(vid, reviewed);
        dims.set(vid, {
          ...createEmptyDimensionProgress(vid),
          recognitionHits: 1,
          activeRecallHits: 1,
          distinctReviewDays: 1,
          lastPracticedDate: todayIso,
        });
      }

      // Error remediation & natural new mistakes
      const resolvedToday = Math.min(openErrors, throttle.throttled ? 3 : 2);
      openErrors -= resolvedToday;
      resolvedErrors += resolvedToday;
      if (rand() < profile.errorCreationRate) {
        openErrors += 1;
        loggedErrors += 1;
      }

      if (hiatusEndDay > 0 && day > hiatusEndDay && postHiatusBacklogResolvedDay === -1) {
        if (dueVocabCount <= 12) {
          postHiatusBacklogResolvedDay = day - hiatusEndDay;
        }
      }
    }

    if (targets.has(day)) {
      let trulyMastered = 0;
      for (const [vid, card] of cards.entries()) {
        const d = dims.get(vid);
        if (d && isWordTrulyMastered(card, d)) trulyMastered++;
      }
      horizons.push({
        horizonDays: day as 30 | 60 | 90 | 180,
        activeStudyDays,
        peakDueBacklog,
        daysThrottled,
        avgPlannedMinutes: activeStudyDays > 0 ? Math.round(sumPlannedMinutes / activeStudyDays) : 0,
        maxPlannedMinutes,
        dailyMinutesLimitExceeded: limitExceeded,
        totalVocabStudied: cards.size,
        vocabTrulyMastered: trulyMastered,
        errorsLogged: loggedErrors,
        errorsResolved: resolvedErrors,
        recoveryDaysAfterHiatus: postHiatusBacklogResolvedDay === -1 ? 0 : postHiatusBacklogResolvedDay,
      });
    }
  }

  return {
    profileId: profile.id,
    labelVi: profile.labelVi,
    horizons,
    invariants: {
      workloadBounded: !limitExceeded,
      throttledWhenBacklogged: throttledWhenHeavy,
      hiatusRecoveryClean:
        hiatusEndDay === -1 || (postHiatusBacklogResolvedDay >= 0 && postHiatusBacklogResolvedDay <= 14),
    },
    disclaimerVi:
      "Mô phỏng phần mềm kiểm chứng logic lịch học FSRS, kiểm soát quá tải và phục hồi sau gián đoạn; kết quả mô phỏng không chứng minh hiệu quả học tập trên người thật.",
  };
}
