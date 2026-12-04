import { describe, expect, it } from "vitest";
import {
  analyzeSentenceForBeginners,
  normalizeLookupCandidates,
} from "../../shared/domain/beginnerSupport.js";
import {
  analyzeWritingOffline,
  detectVietnameseL1Errors,
} from "../../shared/domain/writingAnalyzer.js";
import { splitEnglishSentences } from "../../shared/schemas/bilingual.js";
import {
  BackupBundleSchema,
  ExamPreferencesSchema,
} from "../../shared/schemas/user.js";

describe("bilingual schemas and beginner helpers", () => {
  it("splits English sentences without breaking abbreviations or decimals", () => {
    const input =
      "Dr. Smith found 3.5 million users in the U.K. subscribed by 2020. However, e.g. rural towns lagged behind.";
    const sents = splitEnglishSentences(input);
    expect(sents).toHaveLength(2);
    expect(sents[0]).toContain("3.5 million");
    expect(sents[0]).toContain("U.K.");
    expect(sents[1]).toContain("e.g.");
  });

  it("normalizes inflected and irregular English tokens for glossary lookup", () => {
    expect(normalizeLookupCandidates("declined,")).toContain("decline");
    expect(normalizeLookupCandidates("fell.")).toContain("fall");
    expect(normalizeLookupCandidates("cities")).toContain("city");
    expect(normalizeLookupCandidates("governments")).toContain("government");
  });

  it("breaks down complex English sentences into readable clauses for beginners", () => {
    const breakdown = analyzeSentenceForBeginners(
      "Although renewable energy expanded rapidly, many towns still relied on coal.",
    );
    expect(breakdown.chunks.length).toBeGreaterThanOrEqual(1);
    expect(breakdown.recommendedGrammarIds.length).toBeGreaterThan(0);
    expect(breakdown.tenseSummaryVi).toBeTruthy();
  });

  it("produces 7-part structured error cards for 'The number of visitors were increased rapidly.'", () => {
    const res = analyzeWritingOffline({
      taskType: "writing_task_1",
      promptEn: "The chart shows visitor numbers.",
      essayText:
        "The chart illustrates changes over time. The number of visitors were increased rapidly between 2010 and 2020.",
    });

    const targetErr = res.topErrors.find((e) =>
      e.original.toLowerCase().includes("number of visitors were increased"),
    );
    expect(targetErr).toBeDefined();
    expect(targetErr?.correction.toLowerCase()).toBe("the number of visitors increased");
    expect(targetErr?.problemLabelVi).toBeTruthy();
    expect(targetErr?.whyVi).toBeTruthy();
    expect(targetErr?.transferRuleVi).toBeTruthy();
    expect(targetErr?.sentenceCorrected?.toLowerCase()).toContain("the number of visitors increased rapidly");

    const directL1 = detectVietnameseL1Errors("Serious problems were occurred yesterday.");
    expect(directL1.errors.length).toBeGreaterThan(0);
    expect(directL1.errors[0]?.correction.toLowerCase()).toBe("occurred");
  });

  it("provides safe defaults for ExamPreferencesSchema and legacy BackupBundleSchema without meta", () => {
    const prefs = ExamPreferencesSchema.parse({});
    expect(prefs.bilingualMode).toBe("on_demand");
    expect(prefs.beginnerSupport).toBe(false);

    const legacyBundle = BackupBundleSchema.parse({
      schemaVersion: 2,
      exportedAt: "2026-12-01T00:00:00.000Z",
      tables: {
        learner_profile: [],
        diagnostic_attempts: [],
        study_plans: [],
        daily_logs: [],
        lesson_progress: [],
        writing_drafts: [],
        writing_revisions: [],
        writing_reviews: [],
        reading_attempts: [],
        speaking_attempts: [],
        error_notebook: [],
        fsrs_cards: [],
        mock_attempts: [],
        listening_scores: [],
        bookmarks: [],
        personal_notes: [],
      },
    });
    expect(legacyBundle.tables.meta).toEqual([]);
  });
});
