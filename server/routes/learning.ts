import { Hono } from "hono";
import type { DbAdapter } from "../db/adapter.js";
import type { ContentRepository } from "../db/contentRepository.js";
import { UserRepository } from "../db/userRepository.js";
import { buildTodayQueue, generateAdaptiveStudyPlan } from "../../shared/domain/adaptivePlan.js";
import { analyzeBandBottlenecks, BAND_STAGES } from "../../shared/domain/bandImprovement.js";
import { buildDailyEnglishSession } from "../../shared/domain/dailySession.js";
import {
  calculateOverallBand,
  convertAcademicReadingRawToBand,
  roundIeltsBand,
} from "../../shared/domain/ieltsScoring.js";
import { getErrorRemediationPath } from "../../shared/domain/knowledgeMap.js";
import { evaluateIeltsReadiness } from "../../shared/domain/readiness.js";
import type { SubskillKey, SubskillRating } from "../../shared/schemas/user.js";

const DEFAULT_RATINGS: Record<SubskillKey, SubskillRating> = {
  wt1_overview: "trung_binh",
  wt1_data_accuracy: "trung_binh",
  wt2_argument: "trung_binh",
  wt2_cohesion: "trung_binh",
  reading_tfng: "trung_binh",
  reading_paraphrase: "trung_binh",
  speaking_extension: "trung_binh",
  grammar_tenses: "trung_binh",
  grammar_articles: "trung_binh",
  grammar_clauses: "trung_binh",
  vocab_collocation: "trung_binh",
};

export function createLearningRoutes(contentRepo: ContentRepository, db: DbAdapter) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  app.get("/dashboard", async (c) => {
    const [
      profile,
      latestDiag,
      fsrsStats,
      activeErrors,
      dueErrors,
      existingPlan,
      lessonRowsRaw,
      writingReviews,
      readingAttempts,
      speakingAttempts,
      unfinishedDrafts,
      mockHistory,
    ] = await Promise.all([
      userRepo.getProfile(),
      userRepo.getLatestDiagnostic(),
      userRepo.getFsrsStats(),
      userRepo.listErrors({ resolved: false }),
      userRepo.listErrors({ resolved: false, dueOnly: true }),
      userRepo.getActiveStudyPlan(),
      userRepo.listLessonProgress(),
      db.queryAll<{ estimated_band: number; source: string; created_at: string }>(
        "SELECT estimated_band, source, created_at FROM writing_reviews WHERE source != 'offline_analyzer' AND estimated_band > 0 ORDER BY created_at DESC LIMIT 10",
      ),
      db.queryAll<{ raw_score: number | null; total_questions: number; updated_at: string }>(
        "SELECT raw_score, total_questions, updated_at FROM reading_attempts WHERE submitted = 1 ORDER BY updated_at DESC LIMIT 10",
      ),
      db.queryAll<{ review_json: string; created_at: string }>(
        "SELECT review_json, created_at FROM speaking_attempts WHERE review_json IS NOT NULL ORDER BY created_at DESC LIMIT 10",
      ),
      db.queryAll(
        "SELECT id, task_id, task_type, word_count, updated_at FROM writing_drafts ORDER BY updated_at DESC LIMIT 5",
      ),
      db.queryAll("SELECT * FROM mock_attempts ORDER BY created_at DESC LIMIT 10"),
    ]);

    let plan = existingPlan;
    if (!plan) {
      plan = generateAdaptiveStudyPlan({
        dailyMinutes: profile.dailyMinutes,
        subskillRatings: latestDiag?.subskillRatings ?? DEFAULT_RATINGS,
        dueVocabCount: fsrsStats.due,
        dueErrorCount: dueErrors.length,
        recurringErrorCategories: activeErrors.slice(0, 5).map((e) => e.category),
      });
      await userRepo.saveStudyPlan(plan);
    }

    const lessonRows = lessonRowsRaw as {
      lesson_id: string;
      skill: string;
      completed: number;
      mastery_score: number;
    }[];

    const completedLessonsCount = lessonRows.filter((r) => Number(r.completed) === 1).length;
    const masteredLessonsCount = lessonRows.filter((r) => Number(r.mastery_score) >= 80).length;

    const latestWritingEst = writingReviews[0]?.estimated_band ?? latestDiag?.estimatedBands.writing ?? null;
    const latestReadingEst =
      readingAttempts[0] && readingAttempts[0].raw_score !== null
        ? roundIeltsBand(
            4.0 + (readingAttempts[0].raw_score / Math.max(1, readingAttempts[0].total_questions)) * 5.0,
          )
        : latestDiag?.estimatedBands.reading ?? null;

    let latestSpeakingEst: number | null = latestDiag?.estimatedBands.speaking ?? null;
    if (speakingAttempts[0]) {
      try {
        const parsed = JSON.parse(speakingAttempts[0].review_json) as {
          estimatedBand?: number | null;
          analysisMode?: string;
        };
        if (parsed.analysisMode === "ai_estimated" && typeof parsed.estimatedBand === "number") {
          latestSpeakingEst = parsed.estimatedBand;
        }
      } catch {
        // ignore
      }
    }

    const canComputeOverall =
      profile.manualListeningBand !== null &&
      latestReadingEst !== null &&
      latestWritingEst !== null &&
      latestSpeakingEst !== null;

    const estimatedOverallBand = canComputeOverall
      ? calculateOverallBand({
          listening: profile.manualListeningBand!,
          reading: latestReadingEst!,
          writing: latestWritingEst!,
          speaking: latestSpeakingEst!,
        })
      : null;

    const ratings = latestDiag?.subskillRatings ?? DEFAULT_RATINGS;
    const weakSubskills = Object.entries(ratings)
      .filter(([, r]) => r === "yeu" || r === "trung_binh")
      .map(([k, r]) => ({ key: k, rating: r }));

    return c.json({
      profile,
      contentCounts: contentRepo.getCounts(),
      plan,
      latestDiagnostic: latestDiag,
      mastery: {
        lessonsOpenedOrCompleted: completedLessonsCount,
        lessonsActuallyMastered: masteredLessonsCount,
        vocabStudied: fsrsStats.total,
        vocabDue: fsrsStats.due,
        vocabMasteredPassive: fsrsStats.masteredPassive,
        vocabMasteredActive: fsrsStats.masteredActive,
      },
      estimates: {
        listeningManual: profile.manualListeningBand,
        reading: latestReadingEst,
        writing: latestWritingEst,
        speaking: latestSpeakingEst,
        overall: estimatedOverallBand,
        isEstimated: true,
      },
      weakSubskills,
      topRecurringErrors: activeErrors.slice(0, 6),
      dueErrorsCount: dueErrors.length,
      unfinishedDrafts,
      mockHistory,
      recentTrends: {
        writing: writingReviews,
        reading: readingAttempts,
      },
    });
  });

  app.get("/study-plan", async (c) => {
    const [profile, diag, activeErrors, dueErrors, fsrsStats, existingPlan] = await Promise.all([
      userRepo.getProfile(),
      userRepo.getLatestDiagnostic(),
      userRepo.listErrors({ resolved: false }),
      userRepo.listErrors({ resolved: false, dueOnly: true }),
      userRepo.getFsrsStats(),
      userRepo.getActiveStudyPlan(),
    ]);

    let plan = existingPlan;
    if (!plan) {
      plan = generateAdaptiveStudyPlan({
        dailyMinutes: profile.dailyMinutes,
        subskillRatings: diag?.subskillRatings ?? DEFAULT_RATINGS,
        dueVocabCount: fsrsStats.due,
        dueErrorCount: dueErrors.length,
        recurringErrorCategories: activeErrors.map((e) => e.category),
      });
      await userRepo.saveStudyPlan(plan);
    }
    return c.json({ plan, profile });
  });

  app.post("/study-plan/recalculate", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as {
      dailyMinutes?: 30 | 60 | 90 | 120 | 180;
      currentWeek?: number;
    };
    const profile = body.dailyMinutes
      ? await userRepo.updateProfile({ dailyMinutes: body.dailyMinutes })
      : await userRepo.getProfile();
    const [diag, existing, activeErrors, dueErrors, fsrsStats] = await Promise.all([
      userRepo.getLatestDiagnostic(),
      userRepo.getActiveStudyPlan(),
      userRepo.listErrors({ resolved: false }),
      userRepo.listErrors({ resolved: false, dueOnly: true }),
      userRepo.getFsrsStats(),
    ]);

    const plan = generateAdaptiveStudyPlan({
      dailyMinutes: profile.dailyMinutes,
      subskillRatings: diag?.subskillRatings ?? DEFAULT_RATINGS,
      dueVocabCount: fsrsStats.due,
      dueErrorCount: dueErrors.length,
      recurringErrorCategories: activeErrors.map((e) => e.category),
      currentWeek: body.currentWeek ?? existing?.currentWeek ?? 1,
    });
    await userRepo.saveStudyPlan(plan);
    return c.json({ plan, profile });
  });

  app.post("/study-plan/toggle-task", async (c) => {
    const body = (await c.req.json()) as { taskId: string; completed: boolean };
    const plan = await userRepo.getActiveStudyPlan();
    if (!plan) return c.json({ error: "Chưa có lộ trình." }, 404);
    plan.todayQueue = plan.todayQueue.map((t) =>
      t.id === body.taskId ? { ...t, completed: body.completed } : t,
    );
    plan.lastAdaptedAt = new Date().toISOString();
    await userRepo.saveStudyPlan(plan);
    return c.json({ plan });
  });

  app.post("/study-plan/refresh-today", async (c) => {
    const [profile, diag, existing, activeErrors, dueErrors, fsrsStats] = await Promise.all([
      userRepo.getProfile(),
      userRepo.getLatestDiagnostic(),
      userRepo.getActiveStudyPlan(),
      userRepo.listErrors({ resolved: false }),
      userRepo.listErrors({ resolved: false, dueOnly: true }),
      userRepo.getFsrsStats(),
    ]);

    const queue = buildTodayQueue({
      dailyMinutes: profile.dailyMinutes,
      subskillRatings: diag?.subskillRatings ?? DEFAULT_RATINGS,
      dueVocabCount: fsrsStats.due,
      dueErrorCount: dueErrors.length,
      recurringErrorCategories: activeErrors.map((e) => e.category),
    });

    if (existing) {
      existing.todayQueue = queue;
      existing.lastAdaptedAt = new Date().toISOString();
      await userRepo.saveStudyPlan(existing);
      return c.json({ plan: existing });
    }
    const plan = generateAdaptiveStudyPlan({
      dailyMinutes: profile.dailyMinutes,
      subskillRatings: diag?.subskillRatings ?? DEFAULT_RATINGS,
      dueVocabCount: fsrsStats.due,
      dueErrorCount: dueErrors.length,
      recurringErrorCategories: activeErrors.map((e) => e.category),
    });
    await userRepo.saveStudyPlan(plan);
    return c.json({ plan });
  });

  app.get("/lesson-progress", async (c) => {
    const skill = c.req.query("skill");
    return c.json({ items: await userRepo.listLessonProgress(skill) });
  });

  app.post("/lesson-progress", async (c) => {
    const body = (await c.req.json()) as {
      lessonId: string;
      skill: string;
      currentStep: number;
      completed: boolean;
      masteryScore: number;
    };
    await userRepo.saveLessonProgress(body);
    return c.json({ ok: true });
  });

  app.get("/band-improvement", async (c) => {
    const [diag, activeErrors, fsrsStats, shortRow] = await Promise.all([
      userRepo.getLatestDiagnostic(),
      userRepo.listErrors({ resolved: false }),
      userRepo.getFsrsStats(),
      db.queryOne<{ cnt: number }>(
        "SELECT COUNT(*) AS cnt FROM speaking_attempts WHERE length(transcript) < 120",
      ),
    ]);

    const bottlenecks = analyzeBandBottlenecks({
      subskillRatings: diag?.subskillRatings ?? {},
      activeErrors,
      vocabStudied: fsrsStats.total,
      vocabActiveMastered: fsrsStats.masteredActive,
      speakingShortCount: Number(shortRow?.cnt ?? 0),
    });

    return c.json({
      stages: BAND_STAGES,
      bottlenecks,
      hasDiagnostic: Boolean(diag),
    });
  });

  app.get("/daily-session", async (c) => {
    const [profile, diag, fsrsStats, activeErrors, dueErrors, dueSmartCount] = await Promise.all([
      userRepo.getProfile(),
      userRepo.getLatestDiagnostic(),
      userRepo.getFsrsStats(),
      userRepo.listErrors({ resolved: false }),
      userRepo.listErrors({ resolved: false, dueOnly: true }),
      userRepo.getDueSmartReviewCount(),
    ]);
    const bank = contentRepo.getBank();
    const todayDate = new Date().toISOString().slice(0, 10);

    const dayIndex = Math.floor(Date.now() / 86400000);
    const chosenTopic = bank.topics[dayIndex % Math.max(1, bank.topics.length)] ?? {
      id: "topic-01",
      topic: "education",
      title: "Giáo dục và phương pháp học",
      keyCollocations: ["lifelong learning", "academic pressure", "practical skills"],
      backgroundVi: "Chủ đề giáo dục gắn với kỹ năng viết, nói và đọc học thuật.",
      linkedReadingIds: [] as string[],
      linkedWritingTask2Ids: [] as string[],
      linkedSpeakingPart1Ids: [] as string[],
      coreVocabularyIds: [] as string[],
    };

    const topErrorCat = activeErrors[0]?.category;
    const grammarId = topErrorCat
      ? getErrorRemediationPath(topErrorCat).rootLessonId
      : "gram-01";
    const linkedGrammar =
      bank.grammar.find((g) => g.id === grammarId) ?? bank.grammar[0];

    const linkedReading =
      (chosenTopic.linkedReadingIds?.[0]
        ? bank.readingPassages.find((r) => r.id === chosenTopic.linkedReadingIds?.[0])
        : undefined) ??
      bank.readingPassages.find((r) => r.topic === chosenTopic.topic) ??
      bank.readingPassages[0];

    const linkedSpeaking =
      bank.speakingPart1.find((s) => s.topic === chosenTopic.topic) ??
      bank.speakingPart1[dayIndex % Math.max(1, bank.speakingPart1.length)];

    const topicVocab = bank.vocabulary
      .filter((v) => v.topic === chosenTopic.topic || chosenTopic.coreVocabularyIds?.includes(v.id))
      .slice(0, 6)
      .map((v) => ({ word: v.word, viMeaning: v.viMeaning, exampleEn: v.exampleEn }));

    const session = buildDailyEnglishSession({
      dateIso: todayDate,
      dailyMinutes: profile.dailyMinutes,
      dueVocabCount: fsrsStats.due,
      dueErrorCount: dueErrors.length,
      dueSmartReviewCount: dueSmartCount,
      subskillRatings: diag?.subskillRatings ?? DEFAULT_RATINGS,
      recurringErrorCategories: activeErrors.slice(0, 5).map((e) => e.category),
      topic: chosenTopic,
      linkedGrammar: linkedGrammar
        ? { id: linkedGrammar.id, title: linkedGrammar.title }
        : undefined,
      linkedReadingId: linkedReading?.id,
      linkedSpeakingId: linkedSpeaking?.id,
      newVocabExamples: topicVocab,
    });

    return c.json({ session });
  });

  app.get("/readiness", async (c) => {
    const [
      profile,
      fsrsStats,
      activeErrors,
      resolvedErrors,
      unseenRows,
      practiceRows,
      writingRows,
      speakingRows,
    ] = await Promise.all([
      userRepo.getProfile(),
      userRepo.getFsrsStats(),
      userRepo.listErrors({ resolved: false }),
      userRepo.listErrors({ resolved: true }),
      db.queryAll<{ raw_score: number | null; total_questions: number }>(
        "SELECT raw_score, total_questions FROM reading_attempts WHERE kind = 'unseen_readiness' AND submitted = 1 ORDER BY updated_at DESC LIMIT 5",
      ),
      db.queryAll<{ raw_score: number | null; total_questions: number }>(
        "SELECT raw_score, total_questions FROM reading_attempts WHERE kind != 'unseen_readiness' AND submitted = 1 ORDER BY updated_at DESC LIMIT 8",
      ),
      db.queryAll<{ estimated_band: number }>(
        "SELECT estimated_band FROM writing_reviews WHERE source != 'offline_analyzer' AND estimated_band > 0 ORDER BY created_at DESC LIMIT 5",
      ),
      db.queryAll<{ review_json: string }>(
        "SELECT review_json FROM speaking_attempts WHERE review_json IS NOT NULL ORDER BY created_at DESC LIMIT 10",
      ),
    ]);

    const highSeverityOpenErrors = activeErrors.filter((e) => e.severity === "high").length;

    const unseenReadingBands = unseenRows
      .filter((r) => r.raw_score !== null)
      .map((r) =>
        convertAcademicReadingRawToBand(
          Math.round((r.raw_score! / Math.max(1, r.total_questions)) * 40),
        ),
      );

    const practiceReadingBands = practiceRows
      .filter((r) => r.raw_score !== null)
      .map((r) =>
        convertAcademicReadingRawToBand(
          Math.round((r.raw_score! / Math.max(1, r.total_questions)) * 40),
        ),
      );

    const writingEstimatedBands = writingRows.map((r) => Number(r.estimated_band));

    const speakingEstimatedBands: number[] = [];
    for (const row of speakingRows) {
      try {
        const parsed = JSON.parse(row.review_json) as {
          analysisMode?: string;
          estimatedBand?: number | null;
        };
        if (parsed.analysisMode === "ai_estimated" && typeof parsed.estimatedBand === "number") {
          speakingEstimatedBands.push(parsed.estimatedBand);
        }
      } catch {
        // ignore
      }
    }

    const report = evaluateIeltsReadiness({
      targetBand: profile.targetOverallBand,
      unseenReadingBands,
      practiceReadingBands,
      writingEstimatedBands,
      speakingEstimatedBands,
      manualListeningBand: profile.manualListeningBand,
      vocabStudied: fsrsStats.total,
      vocabTrulyMastered: fsrsStats.trulyMastered ?? 0,
      errorActiveCount: activeErrors.length,
      errorResolvedCount: resolvedErrors.length,
      highSeverityOpenErrors,
    });

    return c.json({ readiness: report });
  });

  return app;
}
