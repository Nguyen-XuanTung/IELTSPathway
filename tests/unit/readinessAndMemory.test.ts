import { describe, expect, it } from "vitest";
import {
  computeBacklogThrottle,
  createEmptyDimensionProgress,
  createInitialFsrsCard,
  isWordTrulyMastered,
  scheduleFsrsCard,
} from "../../shared/domain/fsrs.js";
import { buildDailyEnglishSession } from "../../shared/domain/dailySession.js";
import { getErrorRemediationPath, getLessonKnowledgeNode } from "../../shared/domain/knowledgeMap.js";
import { evaluateIeltsReadiness } from "../../shared/domain/readiness.js";
import { LEARNER_SIM_PROFILES, simulateLearnerProfile } from "../../shared/domain/learningSimulator.js";

describe("7-Dimension Memory, Backlog Throttling, Daily Session, Knowledge Map, Readiness & Simulation", () => {
  it("never marks a vocabulary item mastered from 1 click or single-day passive review", () => {
    const now = new Date("2026-01-10T08:00:00Z");
    const c1 = scheduleFsrsCard(createInitialFsrsCard("voc-01", "active", now), 4, now);
    const dimsSingleDay = {
      ...createEmptyDimensionProgress("voc-01"),
      recognitionHits: 1,
      activeRecallHits: 1,
      sentenceProductionHits: 1,
      distinctReviewDays: 1,
    };
    expect(isWordTrulyMastered(c1, dimsSingleDay)).toBe(false);

    // Build real multi-day spaced strength >= 3 reps, stability >= 10, >= 2 days + production
    const day3 = new Date("2026-01-13T08:00:00Z");
    const c2 = scheduleFsrsCard(c1, 3, day3);
    const day9 = new Date("2026-01-19T08:00:00Z");
    const c3 = scheduleFsrsCard(c2, 4, day9);

    const dimsPassiveOnly = {
      ...createEmptyDimensionProgress("voc-01"),
      recognitionHits: 3,
      distinctReviewDays: 3,
    };
    expect(isWordTrulyMastered(c3, dimsPassiveOnly)).toBe(false);

    const dimsFullTransfer = {
      ...dimsPassiveOnly,
      activeRecallHits: 2,
      sentenceProductionHits: 1,
    };
    expect(c3.reps).toBeGreaterThanOrEqual(3);
    expect(c3.stability).toBeGreaterThanOrEqual(10);
    expect(isWordTrulyMastered(c3, dimsFullTransfer)).toBe(true);
  });

  it("enforces backlog throttling when due reviews pile up", () => {
    const normal = computeBacklogThrottle({
      dueVocabCount: 5,
      dueErrorCount: 2,
      dueSmartReviewCount: 2,
      dailyMinutes: 60,
    });
    expect(normal.throttled).toBe(false);
    expect(normal.maxNewVocab).toBe(6);

    const moderate = computeBacklogThrottle({
      dueVocabCount: 16,
      dueErrorCount: 3,
      dueSmartReviewCount: 2,
      dailyMinutes: 60,
    });
    expect(moderate.throttled).toBe(true);
    expect(moderate.level).toBe("moderate");
    expect(moderate.maxNewVocab).toBe(3);

    const heavy = computeBacklogThrottle({
      dueVocabCount: 30,
      dueErrorCount: 6,
      dueSmartReviewCount: 4,
      dailyMinutes: 60,
    });
    expect(heavy.throttled).toBe(true);
    expect(heavy.level).toBe("heavy");
    expect(heavy.maxNewVocab).toBe(0);
  });

  it("builds cohesive topic-unified Daily English sessions bounded by dailyMinutes across 30/60/90/120/180", () => {
    for (const mins of [30, 60, 90, 120, 180] as const) {
      const session = buildDailyEnglishSession({
        dateIso: "2026-02-01",
        dailyMinutes: mins,
        dueVocabCount: mins === 30 ? 25 : 4,
        dueErrorCount: 2,
        subskillRatings: { wt2_argument: "yeu", grammar_clauses: "trung_binh" },
        recurringErrorCategories: ["tense_error"],
        topic: {
          id: "topic-01",
          topic: "education",
          title: "Giáo dục và học tập suốt đời",
          keyCollocations: ["academic pressure", "vocational training", "lifelong learning"],
          backgroundVi: "Chủ đề nền tảng cho Writing Task 2 và Speaking Part 3.",
        },
        linkedGrammar: { id: "gram-23", title: "Mệnh đề quan hệ xác định" },
        linkedReadingId: "rd-001",
      });

      expect(session.plannedMinutes).toBeLessThanOrEqual(mins);
      expect(session.topicId).toBe("topic-01");
      expect(session.endOfSessionChecks.length).toBeGreaterThanOrEqual(2);
      if (mins === 30) {
        expect(session.throttle.throttled).toBe(true);
        expect(session.throttle.maxNewVocab).toBe(0);
      }
    }
  });

  it("maps grammar lessons and error categories to Knowledge Map 6-step reteaching chains", () => {
    const clauseNode = getLessonKnowledgeNode("gram-23", "clauses");
    expect(clauseNode.rootLessonIds.some((r) => r.id === "gram-01")).toBe(true);
    expect(clauseNode.sentenceLabCategory).toBe("complex_sentence");
    expect(clauseNode.reteachSixStepsVi).toHaveLength(6);

    const errPath = getErrorRemediationPath("percentage_vs_point");
    expect(errPath.rootLessonId).toBe("gram-46");
    expect(errPath.node.reteachSixStepsVi).toHaveLength(6);
  });

  it("evaluates IELTS Readiness conservatively without faking official readiness", () => {
    const missingUnseen = evaluateIeltsReadiness({
      targetBand: 7.5,
      unseenReadingBands: [],
      practiceReadingBands: [7.5, 8.0],
      writingEstimatedBands: [7.5],
      speakingEstimatedBands: [7.5],
      manualListeningBand: 7.5,
      vocabStudied: 20,
      vocabTrulyMastered: 15,
      errorActiveCount: 0,
      errorResolvedCount: 10,
      highSeverityOpenErrors: 0,
    });
    expect(missingUnseen.status).not.toBe("ready_estimate");
    expect(missingUnseen.missingSkillsVi.some((m) => m.includes("Reading chưa từng học"))).toBe(true);

    const completeReady = evaluateIeltsReadiness({
      targetBand: 7.5,
      unseenReadingBands: [7.5, 7.5],
      practiceReadingBands: [7.5, 8.0],
      writingEstimatedBands: [7.5, 7.0],
      speakingEstimatedBands: [7.5],
      manualListeningBand: 8.0,
      vocabStudied: 40,
      vocabTrulyMastered: 30,
      errorActiveCount: 1,
      errorResolvedCount: 15,
      highSeverityOpenErrors: 0,
    });
    expect(completeReady.status).toBe("ready_estimate");
    expect(completeReady.confidence).toBe("cao");
    expect(completeReady.disclaimerVi).toContain("không bảo đảm tự động đạt Band 7.5");
  });

  it("passes 180-day simulation invariants across all 8 learner personas", () => {
    expect(LEARNER_SIM_PROFILES).toHaveLength(8);
    for (const profile of LEARNER_SIM_PROFILES) {
      const result = simulateLearnerProfile(profile, 180);
      expect(result.horizons.map((h) => h.horizonDays)).toEqual([30, 60, 90, 180]);
      expect(result.invariants.workloadBounded).toBe(true);
      expect(result.invariants.throttledWhenBacklogged).toBe(true);
      expect(result.invariants.hiatusRecoveryClean).toBe(true);
      expect(result.disclaimerVi).toContain("không chứng minh hiệu quả học tập trên người thật");
    }
  });
});
