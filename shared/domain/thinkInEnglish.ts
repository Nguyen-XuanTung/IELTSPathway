import type {
  CefrBandEstimate,
  DiscoveryCatalogSummary,
  SupportLevel,
} from "../schemas/discovery.js";

export interface DiscoveryLayerVisibility {
  showContextVisual: boolean;
  showOriginalEnglish: boolean;
  showSimpleEnglishAuto: boolean;
  showChunksAuto: boolean;
  canRevealVietnameseDirectly: boolean;
  showVietnameseAuto: boolean;
  showQuizQuestions: boolean;
  isMockExamLocked: boolean;
}

/**
 * Computes Think in English layer visibility.
 * Crucially: outside strict Mock Exams, learners can ALWAYS reveal Vietnamese
 * directly without multi-step gates or penalties.
 */
export function resolveThinkLayerVisibility(opts: {
  supportLevel: SupportLevel;
  justReadMode?: boolean;
  isMockExam?: boolean;
  isSubmitted?: boolean;
}): DiscoveryLayerVisibility {
  if (opts.isMockExam && !opts.isSubmitted) {
    return {
      showContextVisual: true,
      showOriginalEnglish: true,
      showSimpleEnglishAuto: false,
      showChunksAuto: false,
      canRevealVietnameseDirectly: false,
      showVietnameseAuto: false,
      showQuizQuestions: true,
      isMockExamLocked: true,
    };
  }

  if (opts.justReadMode) {
    return {
      showContextVisual: true,
      showOriginalEnglish: true,
      showSimpleEnglishAuto: false,
      showChunksAuto: false,
      canRevealVietnameseDirectly: true,
      showVietnameseAuto: opts.supportLevel === 1,
      showQuizQuestions: false,
      isMockExamLocked: false,
    };
  }

  return {
    showContextVisual: true,
    showOriginalEnglish: true,
    showSimpleEnglishAuto: opts.supportLevel <= 2,
    showChunksAuto: opts.supportLevel <= 2,
    canRevealVietnameseDirectly: opts.supportLevel !== 4 || Boolean(opts.isSubmitted),
    showVietnameseAuto: opts.supportLevel === 1 || Boolean(opts.isSubmitted),
    showQuizQuestions: true,
    isMockExamLocked: false,
  };
}

export interface LexicalComfortEstimate {
  bandLabelVi: string;
  comfortNoteVi: string;
  cautionNoteVi: string;
}

const CEFR_LABELS: Record<CefrBandEstimate, string> = {
  foundation: "Foundation (ước lượng A1-A2)",
  developing: "Developing (ước lượng A2-B1)",
  independent: "Independent (ước lượng B1-B2)",
  advanced: "Advanced (ước lượng B2-C1)",
};

/**
 * Provides Paul Nation-inspired extensive reading comfort guidance without claiming
 * exact measurement of every running word or automatic CEFR-to-IELTS equivalence.
 */
export function estimateLexicalComfort(opts: {
  itemLevel: CefrBandEstimate;
  userPreferredLevel: CefrBandEstimate;
  knownVocabCount: number;
  targetChunksCount: number;
}): LexicalComfortEstimate {
  const rank: Record<CefrBandEstimate, number> = {
    foundation: 1,
    developing: 2,
    independent: 3,
    advanced: 4,
  };
  const gap = rank[opts.itemLevel] - rank[opts.userPreferredLevel];

  let comfortNoteVi =
    "Mức độ ước lượng vừa tầm để đọc trôi chảy theo hướng tiếp cận ~98% từ quen thuộc trong extensive reading.";
  if (gap >= 2) {
    comfortNoteVi =
      "Bài này cao hơn mức ưu tiên hiện tại của bạn. Bạn có thể chuyển sang bản cấp độ dễ hơn hoặc bật Simple English để đọc thoải mái hơn.";
  } else if (gap === 1) {
    comfortNoteVi =
      "Bài có khoảng một vài cụm mới so với mức quen thuộc hiện tại; thích hợp bật lớp nghĩa theo cụm khi cần.";
  } else if (opts.knownVocabCount > 50 && gap <= 0) {
    comfortNoteVi =
      "Phù hợp để luyện đọc hiểu trực tiếp bằng tiếng Anh, ít cần tra từng từ riêng lẻ.";
  }

  return {
    bandLabelVi: CEFR_LABELS[opts.itemLevel],
    comfortNoteVi,
    cautionNoteVi: `Nhãn CEFR là ước lượng độ khó học liệu (${opts.targetChunksCount} cụm đáng chú ý), không quy đổi cứng sang band IELTS và không mặc định bạn đã thuộc từ chỉ sau một lần gặp.`,
  };
}

export interface DiscoveryStateSnapshot {
  itemKey: string;
  consumeStatus: "unseen" | "in_progress" | "completed";
  practiced: boolean;
  saved: boolean;
  revisitRequested?: boolean;
  manualOverride: boolean;
  activeLevel?: CefrBandEstimate;
  updatedAt: string;
}

/**
 * Selects personalized recommendations:
 * 1. Continue in-progress content first.
 * 2. Respect user's preferred CEFR and preferred topics, suppress muted topics.
 * 3. Avoid pushing already-completed content unless revisitRequested is set.
 */
export function recommendNextDiscoveryItems(opts: {
  summaries: DiscoveryCatalogSummary[];
  states: DiscoveryStateSnapshot[];
  preferredCefr: CefrBandEstimate;
  preferredTopics: string[];
  mutedTopics: string[];
  limit?: number;
}): {
  continueItems: Array<{ summary: DiscoveryCatalogSummary; state: DiscoveryStateSnapshot }>;
  recommended: DiscoveryCatalogSummary[];
} {
  const stateMap = new Map(opts.states.map((s) => [s.itemKey, s]));
  const mutedSet = new Set(opts.mutedTopics.map((t) => t.toLowerCase()));
  const prefSet = new Set(opts.preferredTopics.map((t) => t.toLowerCase()));

  const continueItems: Array<{ summary: DiscoveryCatalogSummary; state: DiscoveryStateSnapshot }> = [];
  const candidates: Array<{ summary: DiscoveryCatalogSummary; score: number }> = [];

  for (const s of opts.summaries) {
    const st = stateMap.get(s.key);
    if (st && st.consumeStatus === "in_progress") {
      continueItems.push({ summary: s, state: st });
      continue;
    }
    if (st && st.consumeStatus === "completed" && !st.revisitRequested) {
      continue;
    }
    if (mutedSet.has(s.topic.toLowerCase()) || mutedSet.has(s.genreOrDomain.toLowerCase())) {
      continue;
    }

    let score = 0;
    if (s.level === opts.preferredCefr) score += 10;
    if (prefSet.has(s.topic.toLowerCase()) || prefSet.has(s.genreOrDomain.toLowerCase())) score += 8;
    if (st?.saved) score += 5;
    if (s.kind === "story" || s.kind === "video" || s.kind === "what_if") score += 2;
    candidates.push({ summary: s, score });
  }

  continueItems.sort((a, b) => b.state.updatedAt.localeCompare(a.state.updatedAt));
  candidates.sort((a, b) => b.score - a.score);

  return {
    continueItems: continueItems.slice(0, 4),
    recommended: candidates.slice(0, opts.limit ?? 8).map((c) => c.summary),
  };
}
