import crypto from "node:crypto";
import { Hono } from "hono";
import type { DbAdapter } from "../db/adapter.js";
import type { ContentRepository } from "../db/contentRepository.js";
import { UserRepository } from "../db/userRepository.js";
import { generateAdaptiveStudyPlan } from "../../shared/domain/adaptivePlan.js";
import { convertAcademicReadingRawToBand } from "../../shared/domain/ieltsScoring.js";
import { analyzeWritingOffline } from "../../shared/domain/writingAnalyzer.js";
import { normalizeAnswer } from "../../shared/utils/text.js";
import type { DiagnosticResult, SubskillKey, SubskillRating } from "../../shared/schemas/user.js";

export function createDiagnosticRoutes(contentRepo: ContentRepository, db: DbAdapter) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  app.get("/pack", (c) => {
    const pack = contentRepo.getBank().diagnostic;
    if (!pack) return c.json({ error: "Chưa có bộ đề kiểm tra đầu vào." }, 404);
    return c.json(pack);
  });

  app.get("/latest", async (c) => {
    return c.json({ result: await userRepo.getLatestDiagnostic() });
  });

  app.post("/submit", async (c) => {
    const pack = contentRepo.getBank().diagnostic;
    if (!pack) return c.json({ error: "Chưa có bộ đề kiểm tra đầu vào." }, 404);

    const body = (await c.req.json()) as {
      readingAnswers?: Record<string, string>;
      objectiveAnswers?: Record<string, string>;
      wt1OverviewText?: string;
      wt2ParagraphText?: string;
      speakingTranscript?: string;
    };

    const readingAnswers = body.readingAnswers ?? {};
    const objectiveAnswers = body.objectiveAnswers ?? {};

    // Grade reading mini-passage
    let readingCorrect = 0;
    let tfngTotal = 0;
    let tfngCorrect = 0;
    for (const q of pack.readingPassage.questions) {
      const userAns = normalizeAnswer(readingAnswers[q.id] ?? "");
      const ok = q.acceptedAnswers.some((acc) => normalizeAnswer(acc) === userAns);
      if (ok) readingCorrect++;
      if (q.type === "tfng" || q.type === "ynng") {
        tfngTotal++;
        if (ok) tfngCorrect++;
      }
    }

    // Group objective subskill scores
    const buckets: Record<string, { correct: number; total: number }> = {};
    let objectiveScore = 0;
    for (const item of pack.objectiveItems) {
      const b = (buckets[item.subskill] ??= { correct: 0, total: 0 });
      b.total++;
      const ok = normalizeAnswer(objectiveAnswers[item.id] ?? "") === normalizeAnswer(item.correctAnswer);
      if (ok) {
        b.correct++;
        objectiveScore++;
      }
    }

    const rateRatio = (correct: number, total: number): SubskillRating => {
      if (total === 0) return "trung_binh";
      const ratio = correct / total;
      if (ratio >= 0.85) return "vung";
      if (ratio >= 0.65) return "kha";
      if (ratio >= 0.4) return "trung_binh";
      return "yeu";
    };

    const wt1Analysis = analyzeWritingOffline({
      taskType: "writing_task_1",
      promptEn: pack.wt1OverviewPrompt.promptEn,
      essayText: body.wt1OverviewText ?? "",
    });
    const wt2Analysis = analyzeWritingOffline({
      taskType: "writing_task_2",
      promptEn: pack.wt2ParagraphPrompt.promptEn,
      essayText: body.wt2ParagraphText ?? "",
    });

    const wt1WordCount = (body.wt1OverviewText ?? "").trim().split(/\s+/).filter(Boolean).length;
    const wt2WordCount = (body.wt2ParagraphText ?? "").trim().split(/\s+/).filter(Boolean).length;

    const wt1ActualErrors = wt1Analysis.topErrors.filter((e) => e.kind === "actual_error").length;
    const wt2ActualErrors = wt2Analysis.topErrors.filter((e) => e.kind === "actual_error").length;

    const wt1OverviewRating: SubskillRating =
      wt1WordCount < 25 || wt1ActualErrors >= 2
        ? "yeu"
        : wt1Analysis.topErrors.some((e) => e.category === "missing_overview")
          ? "yeu"
          : wt1WordCount >= 45 && wt1ActualErrors === 0
            ? "kha"
            : "trung_binh";

    const wt2ArgRating: SubskillRating =
      wt2WordCount < 45 || wt2ActualErrors >= 2
        ? "yeu"
        : wt2WordCount >= 80 && wt2ActualErrors === 0
          ? "kha"
          : "trung_binh";

    const speakingWords = (body.speakingTranscript ?? "").trim().split(/\s+/).filter(Boolean).length;
    const speakingRating: SubskillRating =
      speakingWords >= 60 ? "kha" : speakingWords >= 25 ? "trung_binh" : "yeu";

    const readingParaBucket = buckets.reading_paraphrase ?? { correct: 0, total: 1 };
    const readingTfngBucket = buckets.reading_tfng ?? { correct: 0, total: 1 };

    const subskillRatings: Record<SubskillKey, SubskillRating> = {
      wt1_overview: wt1OverviewRating,
      wt1_data_accuracy: wt1WordCount >= 25 && wt1ActualErrors === 0 ? "trung_binh" : "yeu",
      wt2_argument: wt2ArgRating,
      wt2_cohesion:
        wt2WordCount >= 60 &&
        !wt2Analysis.topErrors.some((e) => e.category === "mechanical_linkers")
          ? "trung_binh"
          : "yeu",
      reading_tfng: rateRatio(tfngCorrect + readingTfngBucket.correct, tfngTotal + readingTfngBucket.total),
      reading_paraphrase: rateRatio(readingParaBucket.correct, readingParaBucket.total),
      speaking_extension: speakingRating,
      grammar_tenses: rateRatio(buckets.grammar_tenses?.correct ?? 0, buckets.grammar_tenses?.total ?? 1),
      grammar_articles: rateRatio(buckets.grammar_articles?.correct ?? 0, buckets.grammar_articles?.total ?? 1),
      grammar_clauses: rateRatio(buckets.grammar_clauses?.correct ?? 0, buckets.grammar_clauses?.total ?? 1),
      vocab_collocation: rateRatio(buckets.vocab_collocation?.correct ?? 0, buckets.vocab_collocation?.total ?? 1),
    };

    // Scale mini-reading score proportionally to 40-item IELTS Academic reference
    const scaledReadingRaw = Math.round(
      ((readingCorrect + (buckets.reading_tfng?.correct ?? 0) + (buckets.reading_paraphrase?.correct ?? 0)) /
        Math.max(1, pack.readingPassage.questions.length + (buckets.reading_tfng?.total ?? 0) + (buckets.reading_paraphrase?.total ?? 0))) *
        40,
    );

    const estReading = Math.max(4.5, convertAcademicReadingRawToBand(scaledReadingRaw));
    // Offline rules alone do not invent a fake numeric Writing band
    const estWriting: number | null = null;
    const estSpeaking = speakingWords > 0 ? (speakingWords >= 60 ? 6.0 : 5.5) : null;

    const recommendationsVi: string[] = [];
    for (const [key, val] of Object.entries(subskillRatings)) {
      if (val === "yeu") {
        recommendationsVi.push(`Kỹ năng ${key} đang ở mức yếu, đã được đẩy lên đầu kế hoạch tuần này.`);
      }
    }
    if (recommendationsVi.length === 0) {
      recommendationsVi.push("Nền tảng các kỹ năng khá đồng đều; lộ trình sẽ tập trung nâng chiều sâu lên band 7.0+.");
    }

    const result: DiagnosticResult = {
      id: `diag-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      subskillRatings,
      objectiveScore: objectiveScore + readingCorrect,
      objectiveTotal: pack.objectiveItems.length + pack.readingPassage.questions.length,
      estimatedBands: {
        reading: estReading,
        writing: estWriting,
        speaking: estSpeaking,
      },
      recommendationsVi,
      isEstimated: true,
    };

    await userRepo.saveDiagnostic(result);

    // Auto-log missed grammar/vocab objective items into error notebook
    for (const item of pack.objectiveItems) {
      const userAns = objectiveAnswers[item.id] ?? "";
      if (userAns && normalizeAnswer(userAns) !== normalizeAnswer(item.correctAnswer)) {
        await userRepo.addOrIncrementError({
          originalText: `${item.stimulusEn} -> chọn "${userAns}"`,
          category:
            item.subskill === "grammar_articles"
              ? "article_error"
              : item.subskill === "grammar_tenses"
                ? "tense_error"
                : item.subskill === "vocab_collocation"
                  ? "collocation_error"
                  : item.subskill === "reading_tfng"
                    ? "tfng_confusion"
                    : "other",
          correction: item.correctAnswer,
          explanationVi: item.explanationVi,
          context: `Kiểm tra đầu vào (${item.subskill})`,
          skill: item.subskill.startsWith("reading") ? "reading" : item.subskill.startsWith("vocab") ? "vocabulary" : "grammar",
          severity: "medium",
        });
      }
    }

    const [profile, dueErrors, fsrsStats] = await Promise.all([
      userRepo.getProfile(),
      userRepo.listErrors({ dueOnly: true, resolved: false }),
      userRepo.getFsrsStats(),
    ]);
    const plan = generateAdaptiveStudyPlan({
      dailyMinutes: profile.dailyMinutes,
      subskillRatings,
      dueVocabCount: fsrsStats.due,
      dueErrorCount: dueErrors.length,
      recurringErrorCategories: dueErrors.map((e) => e.category),
    });
    await userRepo.saveStudyPlan(plan);

    return c.json({ result, plan });
  });

  return app;
}
