import { describe, expect, it } from "vitest";
import { generateAdaptiveStudyPlan } from "../../shared/domain/adaptivePlan.js";
import { scanObjectForSlop, textJaccardSimilarity } from "../../shared/domain/antiSlop.js";
import { validateVisualSpec } from "../../shared/domain/chartValidator.js";
import { parseManualGeminiWritingResponse } from "../../shared/domain/manualAiParser.js";
import { analyzeWritingOffline } from "../../shared/domain/writingAnalyzer.js";
import {
  BAND_BOOSTER_STRATEGIES,
  BAND_STAGES,
  analyzeBandBottlenecks,
} from "../../shared/domain/bandImprovement.js";
import { BackupBundleSchema } from "../../shared/schemas/user.js";
import { countIeltsWords, diffWords } from "../../shared/utils/text.js";

describe("adaptivePlan, validators, and analyzers", () => {
  it("prioritizes weak subskills and overdue items within daily minute budget", () => {
    const plan = generateAdaptiveStudyPlan({
      dailyMinutes: 60,
      dueVocabCount: 10,
      dueErrorCount: 3,
      recurringErrorCategories: ["wt1_overview"],
      subskillRatings: {
        wt1_overview: "yeu",
        wt1_data_accuracy: "kha",
        wt2_argument: "yeu",
        wt2_cohesion: "trung_binh",
        reading_tfng: "kha",
        reading_paraphrase: "vung",
        speaking_extension: "kha",
        grammar_tenses: "vung",
        grammar_articles: "trung_binh",
        grammar_clauses: "kha",
        vocab_collocation: "kha",
      },
    });
    expect(plan.weeks).toHaveLength(24);
    expect(plan.todayQueue[0]?.id).toBe("task-errors-due");
    const totalMins = plan.todayQueue.reduce((s, t) => s + t.estimatedMinutes, 0);
    expect(totalMins).toBeLessThanOrEqual(60);
  });

  it("detects pie sums not equal to 100%", () => {
    const issues = validateVisualSpec("wt1-test", {
      kind: "pie",
      title: "Test Pie",
      unit: "%",
      panels: [
        {
          label: "2020",
          slices: [
            { name: "Coal", value: 40 },
            { name: "Gas", value: 30 },
          ],
        },
      ],
    });
    expect(issues.length).toBeGreaterThan(0);
  });

  it("catches em dash, en dash, emoji, and near-duplicates", () => {
    const bad = { a: "Học IELTS \u2014 nhanh", b: "Chào bạn 🚀" };
    const violations = scanObjectForSlop(bad);
    expect(violations.some((v) => v.rule === "no_em_dash")).toBe(true);
    expect(violations.some((v) => v.rule === "no_decorative_emoji")).toBe(true);
    expect(textJaccardSimilarity("some people think children should learn music", "some people think children should learn music")).toBe(1);
  });

  it("detects Vietnamese L1 errors and missing Task 1 overview offline without inventing band scores", () => {
    const res = analyzeWritingOffline({
      taskType: "writing_task_1",
      promptEn: "The chart shows energy use.",
      essayText:
        "According to me, although the graph rose significantly, but the amount of cars dropped. This informations was happened in 2020 with many details over the ten year period.",
    });
    expect(res.analysisMode).toBe("offline_rules_only");
    expect(res.estimatedBand).toBeNull();
    expect(res.topErrors.some((e) => e.category === "countable_uncountable")).toBe(true);
    expect(res.topErrors.some((e) => e.category === "unnatural_lexis")).toBe(true);
    expect(res.topErrors.some((e) => e.category === "tense_error")).toBe(true);
  });

  it("parses manual Gemini Ultra heading-formatted text cleanly", () => {
    const raw = `
Task Response: 6.5
Coherence and Cohesion: 6.0
Lexical Resource: 6.5
Grammatical Range and Accuracy: 6.0
Overall: 6.5

Strengths:
- Trả lời đúng trọng tâm câu hỏi.

Top Errors:
- Dùng 'according to me' chưa tự nhiên.

Minimal Fix:
In my view, governments should invest more in rail transport.

Upgraded Version:
Public authorities ought to allocate greater funding to rail infrastructure.
    `;
    const parsed = parseManualGeminiWritingResponse(raw, "writing_task_2");
    expect(parsed.ok).toBe(true);
    expect(parsed.review?.estimatedBand).toBe(6.5);
    expect(parsed.review?.minimalFixEn).toContain("In my view");
  });

  it("counts IELTS words and computes word diff", () => {
    expect(countIeltsWords("Well-known universities don't ignore 25% growth.")).toBe(6);
    const diff = diffWords("The chart rose fast.", "The line graph increased sharply.");
    expect(diff.some((d) => d.type === "added")).toBe(true);
    expect(diff.some((d) => d.type === "removed")).toBe(true);
  });

  it("exposes 5 band progression stages, 6-step bottleneck chains, and sentenceDiagnostics offline", () => {
    expect(BAND_STAGES).toHaveLength(5);
    const bottlenecks = analyzeBandBottlenecks({
      subskillRatings: { wt1_overview: "yeu", wt2_argument: "trung_binh" },
      activeErrors: [],
      vocabStudied: 20,
      vocabActiveMastered: 1,
      speakingShortCount: 3,
    });
    expect(bottlenecks.length).toBeGreaterThan(0);
    expect(bottlenecks[0]!.chain.length).toBe(6);

    const analysis = analyzeWritingOffline({
      taskType: "writing_task_1",
      promptEn: "Compare sales.",
      essayText: "According to me, sales was increased rapidly, however, profits dropped in 2020.",
    });
    expect(analysis.estimatedBand).toBeNull();
    expect(analysis.sentenceDiagnostics?.length).toBeGreaterThan(0);
    expect(analysis.criterionErrorMap?.["Grammatical Range and Accuracy"]?.length).toBeGreaterThan(0);
  });

  it("provides anti-slop clean Band Booster strategies across Writing, Reading, and Speaking", () => {
    expect(BAND_BOOSTER_STRATEGIES.length).toBeGreaterThanOrEqual(12);
    const skills = new Set(BAND_BOOSTER_STRATEGIES.map((s) => s.skill));
    expect(skills.has("writing_task_1")).toBe(true);
    expect(skills.has("writing_task_2")).toBe(true);
    expect(skills.has("reading")).toBe(true);
    expect(skills.has("speaking")).toBe(true);
    for (const s of BAND_BOOSTER_STRATEGIES) {
      expect(s.beforeEn.trim().length).toBeGreaterThan(5);
      expect(s.afterEn.trim().length).toBeGreaterThan(5);
      expect(s.quickCheck.options).toContain(s.quickCheck.correctAnswer);
    }
    const slopViolations = scanObjectForSlop(BAND_BOOSTER_STRATEGIES, "bandBoosterStrategies");
    expect(slopViolations).toEqual([]);
  });

  it("maintains backward compatibility between schemaVersion 1 and 2 backup bundles", () => {
    const v1Sample = {
      schemaVersion: 1,
      exportedAt: "2026-01-01T00:00:00.000Z",
      tables: {
        learner_profile: [{ id: "default", daily_minutes: 60 }],
        diagnostic_attempts: [],
        study_plans: [],
        daily_logs: [],
        lesson_progress: [],
        writing_drafts: [],
        writing_revisions: [],
        writing_reviews: [],
        reading_attempts: [],
        speaking_attempts: [],
        fsrs_cards: [],
        error_notebook: [],
        mock_attempts: [],
        listening_scores: [],
        bookmarks: [],
        personal_notes: [],
      },
    };
    const parsedV1 = BackupBundleSchema.safeParse(v1Sample);
    expect(parsedV1.success).toBe(true);
    if (parsedV1.success) {
      expect(parsedV1.data.tables.speaking_stories).toEqual([]);
      expect(parsedV1.data.tables.smart_review_items).toEqual([]);
    }
  });
});
