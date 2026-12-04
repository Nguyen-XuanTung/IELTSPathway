import { Hono } from "hono";
import type { DbAdapter } from "../db/types.js";
import type { ContentStore } from "../db/contentStore.js";
import { UserRepository } from "../db/userRepository.js";
import { buildTodayQueue, generateAdaptiveStudyPlan } from "../../shared/domain/adaptivePlan.js";
import {
  analyzeBandBottlenecks,
  BAND_BOOSTER_STRATEGIES,
  BAND_STAGES,
} from "../../shared/domain/bandImprovement.js";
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

export function createLearningRoutes(contentRepo: ContentStore, db: DbAdapter) {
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
      unfinishedReading,
      mockHistory,
      shortSpeakingRow,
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
      db.queryAll("SELECT id, task_id, task_type, word_count, updated_at FROM writing_drafts ORDER BY updated_at DESC LIMIT 5"),
      db.queryAll("SELECT id, passage_or_test_id, kind, mode, total_questions, updated_at FROM reading_attempts WHERE submitted = 0 ORDER BY updated_at DESC LIMIT 5"),
      db.queryAll("SELECT * FROM mock_attempts ORDER BY created_at DESC LIMIT 10"),
      db.queryOne<{ cnt: number }>(
        "SELECT COUNT(*) AS cnt FROM speaking_attempts WHERE length(transcript) < 120",
      ),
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

    const topBottlenecks = analyzeBandBottlenecks({
      subskillRatings: ratings,
      activeErrors,
      vocabStudied: fsrsStats.total,
      vocabActiveMastered: fsrsStats.masteredActive,
      speakingShortCount: Number(shortSpeakingRow?.cnt ?? 0),
    });

    return c.json({
      profile,
      contentCounts: await contentRepo.getCounts(),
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
      topBottlenecks,
      topRecurringErrors: activeErrors.slice(0, 6),
      dueErrorsCount: dueErrors.length,
      unfinishedDrafts,
      unfinishedReading,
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
      strategies: BAND_BOOSTER_STRATEGIES,
      hasDiagnostic: Boolean(diag),
    });
  });

  app.get("/practice-catalog", async (c) => {
    const skillFilter = c.req.query("skill") ?? "all";
    const diffFilter = c.req.query("difficulty") ?? "all";
    const topicFilter = c.req.query("topic") ?? "all";
    const typeFilter = c.req.query("type") ?? "all";
    const minutesParam = Number(c.req.query("minutes") ?? 0);
    const includeSkipped = c.req.query("includeSkipped") === "true";

    const [diag, activeErrors, prefRow] = await Promise.all([
      userRepo.getLatestDiagnostic(),
      userRepo.listErrors({ resolved: false }),
      db.queryOne<{ value: string }>("SELECT value FROM meta WHERE key = 'exam_preferences'"),
    ]);

    let skippedTypes: string[] = [];
    if (prefRow?.value) {
      try {
        const parsed = JSON.parse(prefRow.value) as { skippedTypes?: unknown };
        if (Array.isArray(parsed.skippedTypes)) {
          skippedTypes = parsed.skippedTypes.filter((x): x is string => typeof x === "string");
        }
      } catch {
        // ignore invalid json
      }
    }
    const skippedSet = new Set(skippedTypes);

    const [writingTask1, writingTask2, readingPassages, readingTests, speakingPart1, speakingPart2, speakingPart3] =
      await Promise.all([
        contentRepo.getWritingTask1Summaries(),
        contentRepo.getWritingTask2Summaries(),
        contentRepo.getReadingPassageSummaries(),
        contentRepo.getCollection("readingTests"),
        contentRepo.getFirstItems("speakingPart1", { limit: 25 }),
        contentRepo.getFirstItems("speakingPart2", { limit: 25 }),
        contentRepo.getFirstItems("speakingPart3", { limit: 25 }),
      ]);
    const bank = {
      writingTask1,
      writingTask2,
      readingPassages,
      readingTests,
      speakingPart1,
      speakingPart2,
      speakingPart3,
    };
    const weakSet = new Set<string>();
    if (diag) {
      for (const [k, v] of Object.entries(diag.subskillRatings)) {
        if (v === "yeu" || v === "trung_binh") weakSet.add(k);
      }
    }
    for (const err of activeErrors) {
      weakSet.add(err.skill);
      weakSet.add(err.category);
    }

    interface PracticeCatalogEntry {
      id: string;
      skill: "writing_task_1" | "writing_task_2" | "reading" | "speaking";
      formatType: string;
      title: string;
      promptPreview: string;
      topic: string;
      difficulty: string;
      estimatedMinutes: number;
      route: string;
      weakReasonVi: string | null;
    }

    const entries: PracticeCatalogEntry[] = [];

    for (const w1 of bank.writingTask1) {
      const estMin = minutesParam === 5 || minutesParam === 10 ? minutesParam : 20;
      const section = minutesParam === 5 || minutesParam === 10 ? "&section=overview" : "";
      const isWeak =
        weakSet.has("writing_task_1") ||
        weakSet.has("wt1_overview") ||
        weakSet.has("wt1_data_accuracy") ||
        weakSet.has("missing_overview");
      entries.push({
        id: w1.id,
        skill: "writing_task_1",
        formatType: w1.chartType,
        title: w1.title,
        promptPreview: w1.promptEn.slice(0, 140),
        topic: w1.topic,
        difficulty: w1.difficulty,
        estimatedMinutes: estMin,
        route: `/writing/workspace/task-1/${w1.id}?minutes=${estMin}${section}`,
        weakReasonVi: isWeak ? "Ưu tiên cải thiện Overview và cách chọn số liệu Task 1" : null,
      });
    }

    for (const w2 of bank.writingTask2) {
      const estMin = minutesParam > 0 && minutesParam <= 15 ? minutesParam : 40;
      const section = minutesParam > 0 && minutesParam <= 15 ? "&section=body" : "";
      const isWeak =
        weakSet.has("writing_task_2") ||
        weakSet.has("wt2_argument") ||
        weakSet.has("weak_explanation") ||
        weakSet.has("off_topic");
      entries.push({
        id: w2.id,
        skill: "writing_task_2",
        formatType: w2.questionType,
        title: w2.title,
        promptPreview: w2.promptEn.slice(0, 140),
        topic: w2.topic,
        difficulty: w2.difficulty,
        estimatedMinutes: estMin,
        route: `/writing/workspace/task-2/${w2.id}?minutes=${estMin}${section}`,
        weakReasonVi: isWeak ? "Ưu tiên lập luận mạch lạc và tránh thiếu vế ở Task 2" : null,
      });
    }

    for (const r of bank.readingPassages) {
      const qTypes = r.questionTypes;
      const primaryType = qTypes[0] ?? "reading";
      const isWeak =
        weakSet.has("reading") ||
        weakSet.has("reading_tfng") ||
        weakSet.has("tfng_confusion") ||
        weakSet.has("missed_paraphrase");
      entries.push({
        id: r.id,
        skill: "reading",
        formatType: primaryType,
        title: r.title,
        promptPreview: `${r.questionCount} câu (${qTypes.slice(0, 3).join(", ")})`,
        topic: r.topic,
        difficulty: r.difficulty,
        estimatedMinutes: r.recommendedMinutes,
        route: `/reading/workspace/${r.id}?minutes=${minutesParam > 0 ? minutesParam : r.recommendedMinutes}`,
        weakReasonVi: isWeak ? "Ưu tiên soi bằng chứng và phân biệt bẫy Paraphrase" : null,
      });
    }

    for (const ft of bank.readingTests) {
      entries.push({
        id: ft.id,
        skill: "reading",
        formatType: "full_test_40",
        title: ft.title,
        promptPreview: `Full Test ${ft.totalQuestions} câu / ${ft.durationMinutes} phút`,
        topic: "academic",
        difficulty: ft.difficulty,
        estimatedMinutes: ft.durationMinutes,
        route: `/reading/workspace/${ft.id}?mode=exam&minutes=${ft.durationMinutes}`,
        weakReasonVi: weakSet.has("reading") ? "Kiểm tra sức bền 60 phút đúng cấu trúc thi thật" : null,
      });
    }

    for (const s1 of bank.speakingPart1.slice(0, 25)) {
      const q = s1.questions[0];
      if (!q) continue;
      entries.push({
        id: q.id,
        skill: "speaking",
        formatType: "part_1",
        title: `Part 1: ${s1.title}`,
        promptPreview: q.questionEn,
        topic: s1.topic,
        difficulty: s1.difficulty,
        estimatedMinutes: 5,
        route: `/speaking/studio?part=part_1&id=${encodeURIComponent(q.id)}`,
        weakReasonVi: weakSet.has("speaking") || weakSet.has("speaking_extension") ? "Mở rộng câu trả lời 2 đến 4 câu tự nhiên" : null,
      });
    }

    for (const s2 of bank.speakingPart2.slice(0, 25)) {
      entries.push({
        id: s2.id,
        skill: "speaking",
        formatType: "part_2",
        title: `Part 2: ${s2.title}`,
        promptPreview: s2.cuePromptEn,
        topic: s2.topic,
        difficulty: s2.difficulty,
        estimatedMinutes: 10,
        route: `/speaking/studio?part=part_2&id=${encodeURIComponent(s2.id)}`,
        weakReasonVi: weakSet.has("speaking") || weakSet.has("speaking_extension") ? "Luyện 1 phút note từ khóa và nói 2 phút" : null,
      });
    }

    for (const s3 of bank.speakingPart3.slice(0, 25)) {
      entries.push({
        id: s3.id,
        skill: "speaking",
        formatType: "part_3",
        title: `Part 3: ${s3.title}`,
        promptPreview: s3.questionEn,
        topic: s3.topic,
        difficulty: s3.difficulty,
        estimatedMinutes: 10,
        route: `/speaking/studio?part=part_3&id=${encodeURIComponent(s3.id)}`,
        weakReasonVi: weakSet.has("speaking") ? "Trả lời đa góc nhìn và giảm khẳng định tuyệt đối" : null,
      });
    }

    const filtered = entries.filter((item) => {
      if (skillFilter !== "all" && item.skill !== skillFilter) return false;
      if (diffFilter !== "all" && item.difficulty !== diffFilter) return false;
      if (topicFilter !== "all" && item.topic !== topicFilter) return false;
      if (typeFilter !== "all" && item.formatType !== typeFilter) return false;
      if (!includeSkipped && skippedSet.has(item.formatType)) return false;
      if (minutesParam > 0 && minutesParam <= 15 && item.formatType === "full_test_40") return false;
      if (minutesParam >= 45 && item.skill === "speaking") return false;
      return true;
    });

    filtered.sort((a, b) => Number(Boolean(b.weakReasonVi)) - Number(Boolean(a.weakReasonVi)));

    const topics = [...new Set(entries.map((e) => e.topic))].sort();
    const formatTypes = [...new Set(entries.map((e) => e.formatType))].sort();

    return c.json({
      total: filtered.length,
      skippedTypes,
      topics,
      formatTypes,
      recommended: filtered.filter((e) => Boolean(e.weakReasonVi)).slice(0, 4),
      items: filtered.slice(0, 60),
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
    const topicsList = await contentRepo.getCollection("topics");
    const todayDate = new Date().toISOString().slice(0, 10);

    const dayIndex = Math.floor(Date.now() / 86400000);
    const chosenTopic = topicsList[dayIndex % Math.max(1, topicsList.length)] ?? {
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

    const [
      grammarById,
      fallbackGrammars,
      linkedReadingById,
      topicReadings,
      fallbackReadings,
      topicSpeakings,
      fallbackSpeakings,
      topicVocabList,
      coreVocabList,
    ] = await Promise.all([
      contentRepo.getById("grammar", grammarId) as Promise<{ id: string; title: string } | null>,
      contentRepo.getFirstItems("grammar", { limit: 1 }),
      chosenTopic.linkedReadingIds?.[0]
        ? (contentRepo.getById("reading", chosenTopic.linkedReadingIds[0]) as Promise<{ id: string } | null>)
        : Promise.resolve(null),
      contentRepo.getFirstItems("readingPassages", { topic: chosenTopic.topic, limit: 1 }),
      contentRepo.getFirstItems("readingPassages", { limit: 1 }),
      contentRepo.getFirstItems("speakingPart1", { topic: chosenTopic.topic, limit: 1 }),
      contentRepo.getFirstItems("speakingPart1", { limit: 20 }),
      contentRepo.getFirstItems("vocabulary", { topic: chosenTopic.topic, limit: 6 }),
      chosenTopic.coreVocabularyIds?.length
        ? contentRepo.getByIds("vocabulary", chosenTopic.coreVocabularyIds.slice(0, 6))
        : Promise.resolve([]),
    ]);

    const linkedGrammar = grammarById ?? fallbackGrammars[0];
    const linkedReading = linkedReadingById ?? topicReadings[0] ?? fallbackReadings[0];
    const linkedSpeaking =
      topicSpeakings[0] ?? fallbackSpeakings[dayIndex % Math.max(1, fallbackSpeakings.length)];

    const combinedVocab = [...coreVocabList, ...topicVocabList];
    const seenVocab = new Set<string>();
    const topicVocab = combinedVocab
      .filter((v) => {
        if (seenVocab.has(v.id)) return false;
        seenVocab.add(v.id);
        return true;
      })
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
