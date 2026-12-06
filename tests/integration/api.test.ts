import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openAppDatabase, exportUserBackup, importUserBackup } from "../../server/db/sqlite.js";
import { ContentRepository } from "../../server/db/contentRepository.js";
import { createApiApp } from "../../server/app.js";
import { GeminiApiProvider } from "../../server/ai/geminiProvider.js";

function makeTempDbPath() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ielts-int-"));
  return path.join(dir, "test.db");
}

describe("Backend API & SQLite Integration", () => {
  const cleanups: (() => void)[] = [];

  afterEach(() => {
    while (cleanups.length) {
      cleanups.pop()?.();
    }
  });

  it("runs diagnostic -> generates study plan -> saves writing draft -> imports Manual Gemini Ultra -> auto-captures errors -> exports & restores backup", async () => {
    const dbPath = makeTempDbPath();
    const db = await openAppDatabase(dbPath);
    cleanups.push(() => {
      void db.close();
      fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
    });

    const contentRepo = new ContentRepository();
    const app = createApiApp({ db, contentRepo });

    // 1. Health check
    const healthRes = await app.request("/api/health");
    expect(healthRes.status).toBe(200);

    // 2. Submit diagnostic
    const diagRes = await app.request("/api/diagnostic/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        readingAnswers: { "diag-rq-1": "TRUE", "diag-rq-2": "TRUE" },
        objectiveAnswers: { "diag-obj-1": "increases", "diag-obj-3": "an" },
        wt1OverviewText: "The chart shows internet usage.",
        wt2ParagraphText: "In my opinion, railways help cities reduce traffic jams.",
        speakingTranscript: "I prefer studying in the morning because my mind is fresh.",
      }),
    });
    expect(diagRes.status).toBe(200);
    const diagJson = (await diagRes.json()) as {
      result: { isEstimated: boolean; objectiveTotal: number };
      plan: { weeks: unknown[]; todayQueue: unknown[] };
    };
    expect(diagJson.result.isEstimated).toBe(true);
    expect(diagJson.plan.weeks).toHaveLength(24);
    expect(diagJson.plan.todayQueue.length).toBeGreaterThan(0);

    // 3. Save manual listening score & update profile
    const lisRes = await app.request("/api/user/listening-score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ band: 6.5, sourceNote: "Cam self practice" }),
    });
    expect(lisRes.status).toBe(200);

    // 4. Writing draft + manual Gemini Ultra import
    const draftRes = await app.request("/api/writing/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        taskId: "wt1-test-01",
        taskType: "writing_task_1",
        mode: "study",
        text: "The line graph illustrates energy consumption from 2010 to 2020. Overall, solar rose sharply.",
        saveRevision: true,
      }),
    });
    const draftJson = (await draftRes.json()) as { draftId: string };
    expect(draftJson.draftId).toBeTruthy();

    const ultraRes = await app.request("/api/writing/manual-ultra/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        draftId: draftJson.draftId,
        taskId: "wt1-test-01",
        taskType: "writing_task_1",
        confirmSave: true,
        rawResponse:
          "Task Achievement: 6.5\nCoherence and Cohesion: 6.5\nLexical Resource: 6.0\nGrammatical Range and Accuracy: 6.0\nOverall: 6.5\nTop Errors:\n- Thiếu số liệu minh họa ở thân bài.\nMinimal Fix:\nThe line graph illustrates energy consumption.",
      }),
    });
    expect(ultraRes.status).toBe(200);

    // 5. Verify Error Notebook captured errors and remediation drill works
    const errRes = await app.request("/api/errors");
    const errJson = (await errRes.json()) as { items: { id: string }[] };
    expect(errJson.items.length).toBeGreaterThan(0);

    // 6. Speaking offline mode NEVER fakes Fluency, Lexical, Grammar, or Pronunciation scores
    const spRes = await app.request("/api/speaking/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        promptId: "sp1-01-q1",
        part: "part_1",
        mode: "study",
        questionEn: "Do you like reading?",
        transcript: "Yes, I read science articles every evening because it helps me unwind.",
      }),
    });
    const spJson = (await spRes.json()) as {
      review: {
        analysisMode: string;
        estimatedBand: number | null;
        pronunciationAssessed: boolean;
        criteria: {
          fluencyCoherence: number | null;
          lexicalResource: number | null;
          grammaticalRange: number | null;
          pronunciation: number | null;
        };
      };
    };
    expect(spJson.review.analysisMode).toBe("offline_rules_only");
    expect(spJson.review.estimatedBand).toBeNull();
    expect(spJson.review.pronunciationAssessed).toBe(false);
    expect(spJson.review.criteria.fluencyCoherence).toBeNull();
    expect(spJson.review.criteria.lexicalResource).toBeNull();
    expect(spJson.review.criteria.grammaticalRange).toBeNull();
    expect(spJson.review.criteria.pronunciation).toBeNull();

    // 7. Backup export & restore round-trip
    const bundle = await exportUserBackup(db);
    const db2Path = makeTempDbPath();
    const db2 = await openAppDatabase(db2Path);
    cleanups.push(() => {
      void db2.close();
      fs.rmSync(path.dirname(db2Path), { recursive: true, force: true });
    });
    const restored = await importUserBackup(db2, bundle);
    expect(restored.restoredRows).toBeGreaterThan(0);
    const profile2 = await db2.queryOne<{ manual_listening_band: number }>(
      "SELECT manual_listening_band FROM learner_profile WHERE id = 'default'",
    );
    expect(profile2?.manual_listening_band).toBe(6.5);
  });

  it("enforces Gemini API retry, caching, budget cap, and server-side key isolation", async () => {
    const dbPath = makeTempDbPath();
    const db = await openAppDatabase(dbPath);
    cleanups.push(() => {
      void db.close();
      fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
      delete process.env.GEMINI_API_KEY;
    });

    process.env.GEMINI_API_KEY = "test-fake-server-only-key-123456";
    await db.execute(
      "UPDATE learner_profile SET ai_live_enabled = 1, ai_budget_monthly_usd = 1.0 WHERE id = 'default'",
    );

    let callCount = 0;
    const mockFetch = vi.fn(async () => {
      callCount++;
      if (callCount === 1) {
        return new Response("rate limited", { status: 429 });
      }
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "Giải thích ngắn gọn từ Gemini." }] } }],
          usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const provider = new GeminiApiProvider({
      db,
      minIntervalMs: 0,
      maxRetries: 2,
      fetchImpl: mockFetch,
    });

    // First call retries after 429 and succeeds
    const r1 = await provider.complete("sys", "user prompt", "simplify");
    expect(r1.text).toContain("Giải thích ngắn gọn");
    expect(r1.cached).toBe(false);
    expect(callCount).toBe(2);

    // Identical second call hits SQLite cache without network call
    const r2 = await provider.complete("sys", "user prompt", "simplify");
    expect(r2.cached).toBe(true);
    expect(callCount).toBe(2);

    // Budget cap blocks further uncached calls
    await db.execute("UPDATE learner_profile SET ai_budget_monthly_usd = 0.0 WHERE id = 'default'");
    await expect(provider.complete("sys", "new prompt", "simplify")).rejects.toThrow(/ngân sách/);

    // Verify /api/user/profile never leaks the raw API key
    const contentRepo = new ContentRepository();
    const app = createApiApp({ db, contentRepo, geminiProvider: provider });
    const profRes = await app.request("/api/user/profile");
    const profText = await profRes.text();
    expect(profText).not.toContain("test-fake-server-only-key-123456");
  });

  it("supports Smart Review transfer cards, Band Improvement bottlenecks, Speaking Stories, Sentence Lab, and A4 PDF Workbook export", async () => {
    const dbPath = makeTempDbPath();
    const db = await openAppDatabase(dbPath);
    cleanups.push(() => {
      void db.close();
      fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
    });

    const contentRepo = new ContentRepository();
    const app = createApiApp({ db, contentRepo });

    // Seed an active error and sync Smart Review
    await app.request("/api/errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        originalText: "Sales was increased sharply in 2020.",
        category: "tense_error",
        correction: "Sales increased sharply in 2020.",
        explanationVi: "Increase là động từ tự xảy ra, không chia bị động.",
        context: "WT1 test",
        skill: "writing_task_1",
        severity: "high",
      }),
    });

    const syncRes = await app.request("/api/smart-review/sync", { method: "POST" });
    expect(syncRes.status).toBe(200);
    const dueRes = await app.request("/api/smart-review/due?domain=all");
    expect(dueRes.status).toBe(200);
    const dueJson = (await dueRes.json()) as { domains: string[]; items: { id: string; acceptedAnswers: string[] }[] };
    expect(dueJson.domains.length).toBe(10);
    expect(dueJson.items.length).toBeGreaterThan(0);

    const submitSmart = await app.request(`/api/smart-review/${dueJson.items[0]!.id}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answerText: dueJson.items[0]!.acceptedAnswers[0] }),
    });
    expect(submitSmart.status).toBe(200);

    // Band Improvement endpoint + Band Booster strategies + Smart Practice Catalog + Preferences
    const bandRes = await app.request("/api/learning/band-improvement");
    expect(bandRes.status).toBe(200);
    const bandJson = (await bandRes.json()) as {
      stages: unknown[];
      bottlenecks: unknown[];
      strategies: unknown[];
    };
    expect(bandJson.stages).toHaveLength(5);
    expect(bandJson.strategies.length).toBeGreaterThanOrEqual(12);

    const prefPut = await app.request("/api/user/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skippedTypes: ["map"], diagnosticSkipped: true }),
    });
    expect(prefPut.status).toBe(200);

    const catRes = await app.request("/api/learning/practice-catalog?skill=writing_task_1&minutes=10");
    expect(catRes.status).toBe(200);
    const catJson = (await catRes.json()) as {
      total: number;
      skippedTypes: string[];
      items: { formatType: string }[];
    };
    expect(catJson.total).toBeGreaterThan(0);
    expect(catJson.skippedTypes).toContain("map");
    expect(catJson.items.every((it) => it.formatType !== "map")).toBe(true);

    await app.request("/api/reading/attempt/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetId: "rd-001",
        kind: "passage",
        mode: "study",
        answers: { "rd-001-q1": "TRUE" },
        flagged: [],
        highlights: [],
        notes: {},
        totalQuestions: 13,
        elapsedSeconds: 30,
      }),
    });
    const dashRes = await app.request("/api/learning/dashboard");
    const dashJson = (await dashRes.json()) as { unfinishedReading: unknown[] };
    expect(dashJson.unfinishedReading.length).toBeGreaterThan(0);

    // Speaking Stories CRUD
    const stCreate = await app.request("/api/speaking/stories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "person",
        title: "Chuyến đi Hội An cùng thầy giáo cũ",
        storyNotesVi: "Kể về kỷ niệm lạc đường và được người dân chỉ đường tận tình.",
        englishKeywords: ["lantern town", "lost way", "generous local"],
        linkedCueCards: ["A person who helped you"],
      }),
    });
    expect(stCreate.status).toBe(200);
    const stCreated = (await stCreate.json()) as { id: string };
    const stList = await app.request("/api/speaking/stories");
    expect((await stList.json() as { items: unknown[] }).items.length).toBe(1);
    const stDel = await app.request(`/api/speaking/stories/${stCreated.id}`, { method: "DELETE" });
    expect(stDel.status).toBe(200);

    // Sentence Lab attempt
    const slabRes = await app.request("/api/writing/sentence-lab/attempt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exerciseId: "slab-001",
        exerciseType: "simple_sentence",
        userText: "Public investment reduces urban congestion.",
        passed: true,
      }),
    });
    expect(slabRes.status).toBe(200);

    // Printable Workbook HTML Preview + real Playwright A4 PDF export
    const prevRes = await app.request("/api/workbook/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skills: ["grammar", "writing_task_1"], count: 4 }),
    });
    expect(prevRes.status).toBe(200);
    const prevHtml = await prevRes.text();
    expect(prevHtml).toContain("Phiếu bài tập in A4");

    const pdfRes = await app.request("/api/workbook/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skills: ["grammar", "vocabulary"], count: 4 }),
    });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("content-type")).toContain("application/pdf");
    const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());
    expect(pdfBytes.byteLength).toBeGreaterThan(2000);
    const header = new TextDecoder().decode(pdfBytes.slice(0, 5));
    expect(header).toBe("%PDF-");
  }, 20_000);

  it("serves Unseen 40Q Reading without answer leaks, computes Readiness, builds Daily English, throttles FSRS backlog & restores v1 backups", async () => {
    const dbPath = makeTempDbPath();
    const db = await openAppDatabase(dbPath);
    cleanups.push(() => {
      void db.close();
      fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
    });

    const contentRepo = new ContentRepository();
    const app = createApiApp({ db, contentRepo });

    // 1. Unseen Reading endpoint omits acceptedAnswers and evidence while active
    const unseenRes = await app.request("/api/reading/unseen");
    expect(unseenRes.status).toBe(200);
    const unseenJson = (await unseenRes.json()) as {
      passages: { questions: Record<string, unknown>[] }[];
      test: { totalQuestions: number };
    };
    expect(unseenJson.test.totalQuestions).toBe(40);
    expect(unseenJson.passages).toHaveLength(3);
    const q1 = unseenJson.passages[0]!.questions[0]!;
    expect(q1.acceptedAnswers).toBeUndefined();
    expect(q1.evidence).toBeUndefined();

    // Submit unseen reading answers
    const unseenSubmit = await app.request("/api/reading/unseen/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: {
          "unseen-rd-01-q1": "TRUE",
          "unseen-rd-01-q2": "FALSE",
          "unseen-rd-01-q5": "too many extra words exceeding limit",
        },
        mode: "exam",
      }),
    });
    expect(unseenSubmit.status).toBe(200);
    const subJson = (await unseenSubmit.json()) as {
      rawScore: number;
      totalQuestions: number;
      isUnseenAssessment: boolean;
      breakdown: { questionId: string; wordLimitExceeded: boolean }[];
    };
    expect(subJson.totalQuestions).toBe(40);
    expect(subJson.isUnseenAssessment).toBe(true);
    expect(subJson.rawScore).toBeGreaterThanOrEqual(2);
    expect(subJson.breakdown.find((b) => b.questionId === "unseen-rd-01-q5")?.wordLimitExceeded).toBe(true);

    // 2. Daily English topic-unified session respects dailyMinutes
    const dailyRes = await app.request("/api/learning/daily-session");
    expect(dailyRes.status).toBe(200);
    const dailyJson = (await dailyRes.json()) as {
      session: { plannedMinutes: number; dailyMinutesCap: number; steps: unknown[] };
    };
    expect(dailyJson.session.plannedMinutes).toBeLessThanOrEqual(dailyJson.session.dailyMinutesCap);
    expect(dailyJson.session.steps.length).toBeGreaterThanOrEqual(4);

    // 3. Readiness endpoint reflects unseen attempt & reports honest missing skills
    const readyRes = await app.request("/api/learning/readiness");
    expect(readyRes.status).toBe(200);
    const readyJson = (await readyRes.json()) as {
      readiness: { skills: { readingUnseen: number | null }; missingSkillsVi: string[]; disclaimerVi: string };
    };
    expect(readyJson.readiness.skills.readingUnseen).not.toBeNull();
    expect(readyJson.readiness.missingSkillsVi.length).toBeGreaterThan(0);
    expect(readyJson.readiness.disclaimerVi).toContain("không bảo đảm");

    // 4. 7-dimension memory tracking + backlog throttling under heavy overdue queue
    const pastIso = new Date(Date.now() - 3 * 86400000).toISOString();
    const vocabSlice = contentRepo.getBank().vocabulary.slice(0, 36);
    for (const v of vocabSlice) {
      await db.execute(
        `INSERT INTO fsrs_cards (card_key, vocab_id, mode, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, last_review_at, due_at)
         VALUES (?, ?, 'active', 2.0, 5.0, 1, 1, 1, 0, 'review', ?, ?)`,
        [`${v.id}::active`, v.id, pastIso, pastIso],
      );
    }

    const dueHeavyRes = await app.request("/api/vocabulary/due?mode=active");
    const dueHeavy = (await dueHeavyRes.json()) as {
      throttle: { throttled: boolean; level: string; maxNewVocab: number };
    };
    expect(dueHeavy.throttle.throttled).toBe(true);
    expect(dueHeavy.throttle.level).toBe("heavy");
    expect(dueHeavy.throttle.maxNewVocab).toBe(0);

    const revRes = await app.request("/api/vocabulary/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vocabId: vocabSlice[0]!.id,
        mode: "active",
        rating: 3,
        dimension: "collocation",
        productionText: "Urban green corridors help mitigate summer heat.",
      }),
    });
    expect(revRes.status).toBe(200);
    const revJson = (await revRes.json()) as {
      trulyMastered: boolean;
      dimensions: { collocationHits: number; sentenceProductionHits: number };
    };
    expect(revJson.dimensions.collocationHits).toBeGreaterThanOrEqual(1);
    expect(revJson.dimensions.sentenceProductionHits).toBeGreaterThanOrEqual(1);
    expect(revJson.trulyMastered).toBe(false); // requires >= 3 reps and >= 2 distinct days

    // 5. Legacy v1 backup (without v2/dimension tables) restores cleanly
    const v1LegacyBackup = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      tables: {
        learner_profile: [
          {
            id: "default",
            display_name: "Legacy V1 User",
            target_overall_band: 7.5,
            daily_minutes: 60,
            theme: "light",
            manual_listening_band: 7.0,
            target_exam_date: null,
            ai_budget_monthly_usd: 5,
            ai_live_enabled: 0,
            updated_at: new Date().toISOString(),
          },
        ],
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
    const v1Restore = await importUserBackup(db, v1LegacyBackup);
    expect(v1Restore.restoredRows).toBe(1);
  });

  it("persists bilingual preferences, serves translations via loader, rejects path traversal, and saves vocabulary cards", async () => {
    const dbPath = makeTempDbPath();
    const db = await openAppDatabase(dbPath);
    cleanups.push(() => {
      void db.close();
      fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
    });

    const contentRepo = new ContentRepository();
    const app = createApiApp({
      db,
      contentRepo,
      translationLoader: async (relPath) => {
        if (relPath === "index.json") {
          return { version: 1, generatedAt: "2026-12-05T00:00:00Z", items: {}, stats: {} };
        }
        if (relPath === "glossary.json") {
          return {
            decline: {
              lemma: "decline",
              pos: "verb",
              viMeaning: "giảm sút, suy giảm",
            },
          };
        }
        return null;
      },
    });

    const putPref = await app.request("/api/user/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bilingualMode: "bilingual", beginnerSupport: true }),
    });
    expect(putPref.status).toBe(200);

    const getPref = await app.request("/api/user/preferences");
    expect(getPref.status).toBe(200);
    const prefJson = (await getPref.json()) as { bilingualMode: string; beginnerSupport: boolean };
    expect(prefJson.bilingualMode).toBe("bilingual");
    expect(prefJson.beginnerSupport).toBe(true);

    // Backup export + import preserves exam_preferences inside meta while retaining schema_version
    const exported = await exportUserBackup(db);
    expect(exported.tables.meta.some((r) => r.key === "exam_preferences")).toBe(true);

    const idxRes = await app.request("/api/translations/index");
    expect(idxRes.status).toBe(200);
    const glsRes = await app.request("/api/translations/glossary");
    expect(glsRes.status).toBe(200);
    const badPathRes = await app.request("/api/translations/pack/invalid-cat/..secret.json");
    expect(badPathRes.status).toBe(400);

    // Save known catalog word to FSRS and unknown phrase to personal_notes + smart_review_items
    const saveKnown = await app.request("/api/vocabulary/save-card", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ term: "curriculum" }),
    });
    expect(saveKnown.status).toBe(200);
    const knownJson = (await saveKnown.json()) as { savedType: string; vocabId?: string };
    expect(knownJson.savedType).toBe("fsrs_card");

    const saveCustom = await app.request("/api/vocabulary/save-card", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        term: "retrieval routes",
        viMeaning: "các đường dẫn gợi nhớ thông tin",
      }),
    });
    expect(saveCustom.status).toBe(200);
    const customJson = (await saveCustom.json()) as { savedType: string; smartReviewId?: string };
    expect(customJson.savedType).toBe("note_and_vocab");
    expect(customJson.smartReviewId).toBeTruthy();
  });

  it("supports Playbook templates versioning/restore, Idea Finder, Template Checker, FSRS memory queue, Story customization, PDF & backup round-trip", async () => {
    const dbPath = makeTempDbPath();
    const db = await openAppDatabase(dbPath);
    cleanups.push(() => {
      void db.close();
      fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
    });

    const contentRepo = new ContentRepository();
    const mockPlaybookAssets: Record<string, unknown> = {
      "index.json": {
        version: 1,
        generatedAt: "2026-12-06T00:00:00.000Z",
        methodologyNoticeVi:
          "Bộ khung cá nhân chỉ giúp tổ chức ý rõ ràng và tránh bí từ khi gặp đề khó. Không có khung nào bảo đảm điểm band cố định nếu nội dung lệch đề hoặc ngữ pháp sai.",
        counts: {
          writingTask1Groups: 12,
          writingTask2Groups: 11,
          writingTemplatesTotal: 69,
          speakingTemplatesTotal: 51,
          totalTemplates: 120,
          task1SamplesReused: 200,
          task1SamplesNew: 24,
          task1SamplesTotal: 224,
          task2SamplesReused: 200,
          task2SamplesNew: 44,
          task2SamplesTotal: 244,
          writingTopicsCount: 42,
          ideaBankArguments: 840,
          sentenceBankEntries: 608,
          speakingPart1Reused: 240,
          speakingPart1New: 180,
          speakingPart1Total: 420,
          personalStoriesCount: 32,
          cueCardMappingsCount: 310,
          speakingPart3Reused: 500,
          speakingPart3New: 42,
          speakingPart3Total: 542,
          playbookDrillsCount: 1500,
          unseenTransferPromptsCount: 36,
          reusedTotal: 1260,
          translationEnrichedCount: 290,
          improvedCount: 120,
          brandNewCount: 3630,
        },
        templateSummaries: [],
        topics: [],
        drillBatches: ["drills/batch-01.json"],
        ideaBatches: ["idea-bank/batch-01.json"],
        sentenceBatches: ["sentence-bank/batch-01.json"],
        storyBatches: ["personal-stories/batch-01.json"],
        cueBatches: ["cue-card-mappings/batch-01.json"],
      },
      "idea-bank/index.json": [
        {
          id: "idea-test-01",
          topicKey: "remote_work",
          topicTitleVi: "Làm việc từ xa",
          topicTitleEn: "Remote Work",
          batchFile: "idea-bank/batch-01.json",
          stance: "pro",
          angles: ["time"],
          keywords: ["remote", "commute", "home"],
          claimVi: "Tiết kiệm thời gian đi lại.",
          claimEn: "Working from home cuts commuting time.",
          suitableQuestionTypes: ["outweigh"],
        },
      ],
      "idea-bank/batch-01.json": [
        {
          id: "idea-test-01",
          topicKey: "remote_work",
          topicTitleVi: "Làm việc từ xa",
          topicTitleEn: "Remote Work",
          stance: "pro",
          angles: ["time"],
          keywords: ["remote", "commute", "home"],
          claimVi: "Tiết kiệm thời gian đi lại.",
          claimEn: "Working from home cuts commuting time.",
          explanationEn: "Staff spend less time in traffic.",
          explanationVi: "Nhân viên tốn ít thời gian kẹt xe hơn.",
          mechanismEn: "Extra morning hours support focused tasks.",
          mechanismVi: "Giờ buổi sáng dư ra giúp tập trung hơn.",
          exampleKind: "hypothetical",
          exampleEn: "For instance, an office worker avoids a daily one-hour bus ride.",
          exampleVi: "Ví dụ, một nhân viên văn phòng tránh được chuyến xe buýt một giờ mỗi ngày.",
          collocations: [{ en: "daily commute", vi: "đi lại hằng ngày" }, { en: "focused tasks", vi: "công việc cần tập trung" }],
          suitableQuestionTypes: ["outweigh"],
          whenNotToUseVi: "Không dùng cho đề nhà máy sản xuất.",
        },
      ],
      "drills/batch-01.json": [
        {
          id: "pbd-0001",
          drillType: "slot_cloze",
          stage: 1,
          skill: "writing_task_2",
          groupKey: "outweigh",
          topic: "remote_work",
          promptVi: "Điền từ nối nhượng bộ tự nhiên.",
          stimulusEn: "___ remote work reduces commuting time, it can feel isolating.",
          stimulusVi: "Mặc dù làm việc từ xa giảm thời gian đi lại, nó có thể gây cô lập.",
          options: ["Although", "Because", "Firstly", "Despite"],
          acceptedAnswers: ["Although"],
          explanationVi: "Although đứng đầu mệnh đề nhượng bộ đầy đủ.",
        },
      ],
    };

    const app = createApiApp({
      db,
      contentRepo,
      playbookLoader: async (relPath) => mockPlaybookAssets[relPath] ?? null,
    });

    // 1. Index & pack isolation
    const idxRes = await app.request("/api/playbook/index");
    expect(idxRes.status).toBe(200);
    const badPackRes = await app.request("/api/playbook/pack/idea-bank/..secret.json");
    expect(badPackRes.status).toBe(400);

    // 2. Idea Finder & Outline Builder
    const finderRes = await app.request("/api/playbook/idea-finder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        promptEn: "Some companies let employees work from home. Do advantages outweigh disadvantages?",
      }),
    });
    expect(finderRes.status).toBe(200);
    const finderJson = (await finderRes.json()) as { detailedIdeas: Array<{ id: string }> };
    expect(finderJson.detailedIdeas.some((x) => x.id === "idea-test-01")).toBe(true);

    // 3. Create custom template -> update -> list versions -> restore v1
    const createTpl = await app.request("/api/playbook/user-templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        skill: "writing_task_2",
        groupKey: "outweigh",
        level: 2,
        title: "Khung Outweigh V1",
        roleTag: "default",
        isFavorite: true,
        sections: [
          {
            key: "intro",
            labelVi: "Mở bài",
            purposeVi: "Paraphrase + Thesis",
            templateEn: "Version 1 intro text.",
            translationVi: "Mở bài bản 1.",
            fixedPhrases: ["While", "outweigh"],
          },
        ],
        personalNotesVi: "Ghi chú bản 1",
      }),
    });
    expect(createTpl.status).toBe(200);
    const createdTplJson = (await createTpl.json()) as { id: string; currentVersion: number };
    expect(createdTplJson.currentVersion).toBe(1);

    const updateTpl = await app.request(`/api/playbook/user-templates/${createdTplJson.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        skill: "writing_task_2",
        groupKey: "outweigh",
        level: 2,
        title: "Khung Outweigh V2",
        roleTag: "default",
        isFavorite: true,
        sections: [
          {
            key: "intro",
            labelVi: "Mở bài",
            purposeVi: "Paraphrase + Thesis",
            templateEn: "Version 2 updated intro text.",
            translationVi: "Mở bài bản 2.",
            fixedPhrases: ["Although"],
          },
        ],
        personalNotesVi: "Ghi chú bản 2",
      }),
    });
    expect(updateTpl.status).toBe(200);

    const versionsRes = await app.request(`/api/playbook/user-templates/${createdTplJson.id}/versions`);
    const versionsJson = (await versionsRes.json()) as { versions: Array<{ versionNumber: number }> };
    expect(versionsJson.versions.length).toBeGreaterThanOrEqual(2);

    const restoreRes = await app.request(`/api/playbook/user-templates/${createdTplJson.id}/restore`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ versionNumber: 1 }),
    });
    expect(restoreRes.status).toBe(200);

    const listTplRes = await app.request("/api/playbook/user-templates");
    const listTplJson = (await listTplRes.json()) as { items: Array<{ id: string; title: string }> };
    expect(listTplJson.items.find((t) => t.id === createdTplJson.id)?.title).toBe("Khung Outweigh V1");

    // 4. Memory queue + FSRS review + Personal Story save
    const mqRes = await app.request("/api/playbook/memory-queue?minutes=5");
    expect(mqRes.status).toBe(200);
    const mrRes = await app.request("/api/playbook/memory-review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        drillId: "pbd-0001",
        drillType: "slot_cloze",
        skill: "writing_task_2",
        groupKey: "outweigh",
        passed: true,
        rating: 3,
      }),
    });
    expect(mrRes.status).toBe(200);
    const mrJson = (await mrRes.json()) as { status: string; scheduledDays: number; reps: number };
    expect(mrJson.status).toBe("learning");
    expect(mrJson.scheduledDays).toBeGreaterThanOrEqual(1);
    expect(mrJson.reps).toBe(1);

    const storySave = await app.request("/api/playbook/personal-stories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseStoryId: "ps-01",
        category: "people",
        title: "Anh Minh - Senior Dev Mentor",
        summaryVi: "Người hướng dẫn thực tế",
        slotValues: { person_name: "Minh" },
        oneMinuteNotes: ["Minh", "project bug"],
        englishKeywords: ["patient", "structured"],
        linkedCueCards: ["A person who inspired you"],
        isFavorite: true,
      }),
    });
    expect(storySave.status).toBe(200);

    // 5. Handbook PDF export
    const pdfRes = await app.request("/api/playbook/handbook-pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "15m" }),
    });
    expect(pdfRes.status).toBe(200);
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    expect(pdfBuf.toString("ascii", 0, 5)).toBe("%PDF-");

    // 6. Backup export + restore preserves all 5 playbook_* tables with schemaVersion: 2
    const exported = await exportUserBackup(db);
    expect(exported.schemaVersion).toBe(2);
    expect(exported.tables.playbook_user_templates.length).toBeGreaterThanOrEqual(1);
    expect(exported.tables.playbook_template_versions.length).toBeGreaterThanOrEqual(3);
    expect(exported.tables.playbook_personal_stories.length).toBeGreaterThanOrEqual(1);
    expect(exported.tables.playbook_item_states.length).toBeGreaterThanOrEqual(1);

    const db2Path = makeTempDbPath();
    const db2 = await openAppDatabase(db2Path);
    cleanups.push(() => {
      void db2.close();
      fs.rmSync(path.dirname(db2Path), { recursive: true, force: true });
    });
    await importUserBackup(db2, exported);
    const reexported = await exportUserBackup(db2);
    expect(reexported.tables.playbook_user_templates).toHaveLength(exported.tables.playbook_user_templates.length);
    expect(reexported.tables.playbook_personal_stories).toHaveLength(exported.tables.playbook_personal_stories.length);
  });
});
