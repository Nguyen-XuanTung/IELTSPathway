import type { FsrsCardState } from "../schemas/user.js";

/**
 * FSRS-4.5 Spaced Repetition implementation (including short-term stability w17/w18).
 * Ratings: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy.
 */
export type FsrsRating = 1 | 2 | 3 | 4;

// Default FSRS-4.5 19 parameters
const W = [
  0.4072, 1.1829, 3.1262, 15.4722, 7.2102, 0.5316, 1.0651, 0.0234, 1.616, 0.1544,
  1.0824, 1.9813, 0.0953, 0.2975, 2.2042, 0.2407, 2.9466, 0.5034, 0.6567,
] as const;

const REQUEST_RETENTION = 0.9;
const FACTOR = 19 / 81;
const DECAY = -0.5;

export function createInitialFsrsCard(
  vocabId: string,
  mode: "passive" | "active",
  now: Date = new Date(),
): FsrsCardState {
  return {
    cardKey: `${vocabId}::${mode}`,
    vocabId,
    mode,
    stability: 0,
    difficulty: 5,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    state: "new",
    lastReviewAt: null,
    dueAt: now.toISOString(),
  };
}

function clampDifficulty(d: number): number {
  return Math.max(1, Math.min(10, Number(d.toFixed(4))));
}

function initStability(rating: FsrsRating): number {
  return Math.max(0.1, W[rating - 1]!);
}

function initDifficulty(rating: FsrsRating): number {
  return clampDifficulty(W[4] - Math.exp(W[5] * (rating - 1)) + 1);
}

export function forgettingCurve(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  return Math.pow(1 + (FACTOR * elapsedDays) / stability, DECAY);
}

function nextInterval(stability: number): number {
  const interval = (stability / FACTOR) * (Math.pow(REQUEST_RETENTION, 1 / DECAY) - 1);
  return Math.max(1, Math.round(interval));
}

function nextDifficulty(d: number, rating: FsrsRating): number {
  const delta = -W[6] * (rating - 3);
  const nextD = d + delta;
  // Mean reversion toward initial Easy/Good anchor with weight W[7]
  const meanReverted = W[7] * initDifficulty(4) + (1 - W[7]) * nextD;
  return clampDifficulty(meanReverted);
}

function shortTermStability(s: number, rating: FsrsRating): number {
  const factor = Math.exp(W[17] * (rating - 3 + W[18]));
  return Math.max(0.1, Number((s * factor).toFixed(4)));
}

function nextRecallStability(
  d: number,
  s: number,
  r: number,
  rating: FsrsRating,
): number {
  const hardPenalty = rating === 2 ? W[15] : 1;
  const easyBonus = rating === 4 ? W[16] : 1;
  const growth =
    1 +
    Math.exp(W[8]) *
      (11 - d) *
      Math.pow(s, -W[9]) *
      (Math.exp((1 - r) * W[10]) - 1) *
      hardPenalty *
      easyBonus;
  return Math.max(0.1, Number((s * growth).toFixed(4)));
}

function nextForgetStability(d: number, s: number, r: number): number {
  const nextS =
    W[11] *
    Math.pow(d, -W[12]) *
    (Math.pow(s + 1, W[13]) - 1) *
    Math.exp((1 - r) * W[14]);
  return Math.max(0.1, Math.min(s, Number(nextS.toFixed(4))));
}

export function scheduleFsrsCard(
  card: FsrsCardState,
  rating: FsrsRating,
  now: Date = new Date(),
): FsrsCardState {
  const elapsedDays = card.lastReviewAt
    ? Math.max(0, (now.getTime() - new Date(card.lastReviewAt).getTime()) / 86400000)
    : 0;

  let stability: number;
  let difficulty: number;
  let scheduledDays: number;
  let lapses = card.lapses;
  let state: FsrsCardState["state"];

  if (card.state === "new" || card.reps === 0) {
    stability = initStability(rating);
    difficulty = initDifficulty(rating);
    if (rating === 1) {
      // First-time miss is learning, not a memory lapse
      scheduledDays = 1;
      state = "learning";
    } else if (rating === 2) {
      scheduledDays = 1;
      state = "learning";
    } else if (rating === 3) {
      scheduledDays = nextInterval(stability);
      state = "review";
    } else {
      scheduledDays = Math.max(2, nextInterval(stability));
      state = "review";
    }
  } else {
    const r = forgettingCurve(elapsedDays, card.stability);
    difficulty = nextDifficulty(card.difficulty, rating);

    if (rating === 1) {
      stability = nextForgetStability(difficulty, card.stability, r);
      scheduledDays = 1;
      lapses += 1;
      state = "relearning";
    } else if (elapsedDays < 1) {
      // Same-day / short-term review uses FSRS-4.5 w17/w18 formula
      stability = shortTermStability(card.stability, rating);
      scheduledDays = rating === 4 ? Math.max(2, nextInterval(stability)) : nextInterval(stability);
      state = "review";
    } else {
      stability = nextRecallStability(difficulty, card.stability, r, rating);
      scheduledDays = nextInterval(stability);
      if (rating === 2 && scheduledDays > 2) {
        scheduledDays = Math.max(1, Math.round(scheduledDays * 0.8));
      }
      state = "review";
    }
  }

  const dueDate = new Date(now.getTime() + scheduledDays * 86400000);

  return {
    ...card,
    stability: Number(stability.toFixed(4)),
    difficulty,
    elapsedDays: Number(elapsedDays.toFixed(2)),
    scheduledDays,
    reps: card.reps + 1,
    lapses,
    state,
    lastReviewAt: now.toISOString(),
    dueAt: dueDate.toISOString(),
  };
}

export function predictNextIntervals(
  card: FsrsCardState,
  now: Date = new Date(),
): Record<FsrsRating, number> {
  return {
    1: scheduleFsrsCard(card, 1, now).scheduledDays,
    2: scheduleFsrsCard(card, 2, now).scheduledDays,
    3: scheduleFsrsCard(card, 3, now).scheduledDays,
    4: scheduleFsrsCard(card, 4, now).scheduledDays,
  };
}

/**
 * 7 memory dimensions tracked across long-term IELTS vocabulary mastery:
 * never grant mastery from a single click or passive flashcard flip.
 */
export type VocabMemoryDimension =
  | "recognition"
  | "active_recall"
  | "spelling"
  | "collocation"
  | "context"
  | "sentence_production"
  | "applied_usage";

export interface VocabDimensionProgress {
  vocabId: string;
  recognitionHits: number;
  activeRecallHits: number;
  spellingHits: number;
  collocationHits: number;
  contextHits: number;
  sentenceProductionHits: number;
  appliedUsageHits: number;
  distinctReviewDays: number;
  lastPracticedDate: string | null;
}

export function createEmptyDimensionProgress(vocabId: string): VocabDimensionProgress {
  return {
    vocabId,
    recognitionHits: 0,
    activeRecallHits: 0,
    spellingHits: 0,
    collocationHits: 0,
    contextHits: 0,
    sentenceProductionHits: 0,
    appliedUsageHits: 0,
    distinctReviewDays: 0,
    lastPracticedDate: null,
  };
}

export function countCoveredDimensions(dims: VocabDimensionProgress): number {
  let count = 0;
  if (dims.recognitionHits > 0) count++;
  if (dims.activeRecallHits > 0) count++;
  if (dims.spellingHits > 0) count++;
  if (dims.collocationHits > 0) count++;
  if (dims.contextHits > 0) count++;
  if (dims.sentenceProductionHits > 0) count++;
  if (dims.appliedUsageHits > 0) count++;
  return count;
}

/**
 * Requires spaced repetition across >= 2 distinct days, >= 3 reps, stability >= 10,
 * AND demonstrated active recall / sentence production transfer.
 */
export function isWordTrulyMastered(
  card: Pick<FsrsCardState, "reps" | "stability" | "lapses">,
  dims: VocabDimensionProgress,
): boolean {
  if (card.reps < 3 || card.stability < 10 || dims.distinctReviewDays < 2) {
    return false;
  }
  const hasTransfer =
    dims.sentenceProductionHits > 0 ||
    dims.appliedUsageHits > 0 ||
    (dims.activeRecallHits >= 2 && (dims.collocationHits > 0 || dims.contextHits > 0));
  return hasTransfer;
}

export interface BacklogThrottleResult {
  level: "normal" | "moderate" | "heavy";
  throttled: boolean;
  totalBacklogLoad: number;
  maxNewVocab: number;
  reviewSharePct: number;
  messageVi: string;
}

export function computeBacklogThrottle(input: {
  dueVocabCount: number;
  dueErrorCount: number;
  dueSmartReviewCount?: number;
  dailyMinutes: number;
}): BacklogThrottleResult {
  const smartDue = input.dueSmartReviewCount ?? 0;
  const totalBacklogLoad = input.dueVocabCount + input.dueErrorCount * 2 + smartDue;
  const tightSchedule = input.dailyMinutes <= 30;

  if (totalBacklogLoad >= 35 || (tightSchedule && totalBacklogLoad >= 18)) {
    return {
      level: "heavy",
      throttled: true,
      totalBacklogLoad,
      maxNewVocab: 0,
      reviewSharePct: 75,
      messageVi: `Đang có ${totalBacklogLoad} điểm tồn đọng ôn tập. Tạm ngưng nạp từ mới để xử lý hết thẻ đến hạn và lỗi cũ trước khi học thêm.`,
    };
  }

  if (totalBacklogLoad >= 18 || (tightSchedule && totalBacklogLoad >= 10)) {
    return {
      level: "moderate",
      throttled: true,
      totalBacklogLoad,
      maxNewVocab: 3,
      reviewSharePct: 55,
      messageVi: `Khối lượng ôn tập đang tăng (${totalBacklogLoad} mục tồn đọng). Hệ thống giảm số từ mới hôm nay xuống tối đa 3 từ để giữ nhịp ôn tập bền vững.`,
    };
  }

  return {
    level: "normal",
    throttled: false,
    totalBacklogLoad,
    maxNewVocab: input.dailyMinutes >= 90 ? 10 : 6,
    reviewSharePct: 30,
    messageVi: "Lượng ôn tập tồn đọng đang ở mức cân bằng, có thể kết hợp ôn cũ và nạp thêm từ mới theo chủ đề.",
  };
}
