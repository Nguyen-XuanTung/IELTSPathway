import crypto from "node:crypto";
import { Hono } from "hono";
import type { DbAdapter } from "../db/types.js";
import type { ContentStore } from "../db/contentStore.js";
import { UserRepository } from "../db/userRepository.js";
import { convertAcademicReadingRawToBand } from "../../shared/domain/ieltsScoring.js";
import { countIeltsWords, normalizeAnswer } from "../../shared/utils/text.js";
import type { ReadingFullTest, ReadingPassage } from "../../shared/schemas/content.js";

export function createReadingRoutes(contentRepo: ContentStore, db: DbAdapter) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  app.get("/unseen", async (c) => {
    const pack = await contentRepo.getUnseenReadiness();
    if (!pack) {
      return c.json({ error: "Chưa có bộ đánh giá Reading độc lập." }, 404);
    }
    const strippedPassages = pack.readingTest.passages.map((p) => ({
      ...p,
      questions: p.questions.map((q) => ({
        id: q.id,
        number: q.number,
        type: q.type,
        instructionVi: q.instructionVi,
        prompt: q.prompt,
        options: q.options,
        wordLimit: q.wordLimit,
      })),
    }));
    const latestAttempt = await db.queryOne<{
      id: string;
      raw_score: number | null;
      total_questions: number;
      updated_at: string;
    }>(
      "SELECT id, raw_score, total_questions, updated_at FROM reading_attempts WHERE kind = 'unseen_readiness' AND submitted = 1 ORDER BY updated_at DESC LIMIT 1",
    );

    return c.json({
      kind: "unseen_readiness",
      test: {
        id: pack.readingTest.id,
        title: pack.readingTest.title,
        durationMinutes: pack.readingTest.durationMinutes,
        totalQuestions: pack.readingTest.totalQuestions,
        purposeVi: pack.purposeVi,
        heldOutNoticeVi: pack.heldOutNoticeVi,
      },
      passages: strippedPassages,
      latestAttempt: latestAttempt ?? null,
    });
  });

  app.post("/unseen/submit", async (c) => {
    const pack = await contentRepo.getUnseenReadiness();
    if (!pack) {
      return c.json({ error: "Chưa có bộ đánh giá Reading độc lập." }, 404);
    }
    const body = (await c.req.json()) as {
      answers: Record<string, string>;
      mode?: "study" | "exam";
      flagged?: string[];
      highlights?: unknown[];
      notes?: Record<string, string>;
      elapsedSeconds?: number;
    };

    const passages = pack.readingTest.passages;
    let rawScore = 0;
    let totalQuestions = 0;
    const breakdown: {
      questionId: string;
      number: number;
      passageId: string;
      type: string;
      userAnswer: string;
      acceptedAnswers: string[];
      isCorrect: boolean;
      wordLimitExceeded: boolean;
      evidence: ReadingPassage["questions"][number]["evidence"];
    }[] = [];

    for (const p of passages) {
      for (const q of p.questions) {
        totalQuestions++;
        const rawUser = body.answers?.[q.id] ?? "";
        const normUser = normalizeAnswer(rawUser);
        const wordLimitExceeded =
          q.wordLimit !== undefined && rawUser.trim() !== "" && countIeltsWords(rawUser) > q.wordLimit;
        const isCorrect =
          !wordLimitExceeded && q.acceptedAnswers.some((acc) => normalizeAnswer(acc) === normUser);

        if (isCorrect) {
          rawScore++;
        } else if (rawUser.trim() !== "") {
          const cat =
            wordLimitExceeded
              ? "word_limit_exceeded"
              : q.type === "tfng" || q.type === "ynng"
                ? "tfng_confusion"
                : "missed_paraphrase";
          await userRepo.addOrIncrementError({
            originalText: `Câu ${q.number} (${p.id}): "${rawUser}"`,
            category: cat,
            correction: q.acceptedAnswers[0] ?? "",
            explanationVi: q.evidence.explanationVi,
            context: `Unseen Reading Assessment: ${p.title}`,
            skill: "reading",
            severity: wordLimitExceeded ? "high" : "medium",
          });
        }

        breakdown.push({
          questionId: q.id,
          number: q.number,
          passageId: p.id,
          type: q.type,
          userAnswer: rawUser,
          acceptedAnswers: q.acceptedAnswers,
          isCorrect,
          wordLimitExceeded,
          evidence: q.evidence,
        });
      }
    }

    const band = convertAcademicReadingRawToBand(rawScore);
    const id = `unseen-ra-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    await db.execute(
      `INSERT INTO reading_attempts
       (id, passage_or_test_id, kind, mode, answers_json, flagged_json, highlights_json, notes_json,
        raw_score, total_questions, elapsed_seconds, submitted, created_at, updated_at)
       VALUES (?, ?, 'unseen_readiness', ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        id,
        pack.readingTest.id,
        body.mode ?? "exam",
        JSON.stringify(body.answers ?? {}),
        JSON.stringify(body.flagged ?? []),
        JSON.stringify(body.highlights ?? []),
        JSON.stringify(body.notes ?? {}),
        rawScore,
        totalQuestions,
        body.elapsedSeconds ?? 0,
        now,
        now,
      ],
    );

    return c.json({
      attemptId: id,
      rawScore,
      totalQuestions,
      estimatedBand: band,
      isFull40Test: true,
      isUnseenAssessment: true,
      breakdown,
    });
  });

  app.get("/attempt/:targetId", async (c) => {
    const targetId = c.req.param("targetId");
    const row = await db.queryOne(
      "SELECT * FROM reading_attempts WHERE passage_or_test_id = ? ORDER BY updated_at DESC LIMIT 1",
      [targetId],
    );
    return c.json({ attempt: row ?? null });
  });

  app.post("/attempt/save", async (c) => {
    const body = (await c.req.json()) as {
      id?: string;
      targetId: string;
      kind: "passage" | "full_test";
      mode: "study" | "exam" | "review";
      answers: Record<string, string>;
      flagged: string[];
      highlights: unknown[];
      notes: Record<string, string>;
      totalQuestions: number;
      elapsedSeconds: number;
    };

    const existing = await db.queryOne<{ id: string }>(
      "SELECT id FROM reading_attempts WHERE passage_or_test_id = ? AND submitted = 0 ORDER BY updated_at DESC LIMIT 1",
      [body.targetId],
    );

    const id = body.id ?? existing?.id ?? `ra-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    await db.execute(
      `INSERT OR REPLACE INTO reading_attempts
       (id, passage_or_test_id, kind, mode, answers_json, flagged_json, highlights_json, notes_json,
        raw_score, total_questions, elapsed_seconds, submitted, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 0, COALESCE((SELECT created_at FROM reading_attempts WHERE id = ?), ?), ?)`,
      [
        id,
        body.targetId,
        body.kind,
        body.mode,
        JSON.stringify(body.answers ?? {}),
        JSON.stringify(body.flagged ?? []),
        JSON.stringify(body.highlights ?? []),
        JSON.stringify(body.notes ?? {}),
        body.totalQuestions,
        body.elapsedSeconds ?? 0,
        id,
        now,
        now,
      ],
    );

    return c.json({ id, updatedAt: now });
  });

  app.post("/submit", async (c) => {
    const body = (await c.req.json()) as {
      id?: string;
      targetId: string;
      kind: "passage" | "full_test";
      mode: "study" | "exam";
      answers: Record<string, string>;
      flagged?: string[];
      highlights?: unknown[];
      notes?: Record<string, string>;
      elapsedSeconds?: number;
    };

    let passages: ReadingPassage[] = [];
    if (body.kind === "full_test") {
      const test = (await contentRepo.getById("reading_test", body.targetId)) as ReadingFullTest | null;
      if (!test) return c.json({ error: "Không tìm thấy đề thi thử Reading." }, 404);
      passages = (
        await Promise.all(
          test.passageIds.map((pid) => contentRepo.getById("reading", pid) as Promise<ReadingPassage | null>),
        )
      ).filter((p): p is ReadingPassage => p !== null);
    } else {
      const passage = (await contentRepo.getById("reading", body.targetId)) as ReadingPassage | null;
      if (!passage) return c.json({ error: "Không tìm thấy bài đọc." }, 404);
      passages = [passage];
    }

    let rawScore = 0;
    let totalQuestions = 0;
    const breakdown: {
      questionId: string;
      number: number;
      passageId: string;
      type: string;
      userAnswer: string;
      acceptedAnswers: string[];
      isCorrect: boolean;
      wordLimitExceeded: boolean;
      evidence: ReadingPassage["questions"][number]["evidence"];
    }[] = [];

    for (const p of passages) {
      for (const q of p.questions) {
        totalQuestions++;
        const rawUser = body.answers[q.id] ?? "";
        const normUser = normalizeAnswer(rawUser);
        const wordLimitExceeded =
          q.wordLimit !== undefined && rawUser.trim() !== "" && countIeltsWords(rawUser) > q.wordLimit;
        const isCorrect =
          !wordLimitExceeded && q.acceptedAnswers.some((acc) => normalizeAnswer(acc) === normUser);

        if (isCorrect) {
          rawScore++;
        } else if (rawUser.trim() !== "") {
          const cat =
            wordLimitExceeded
              ? "word_limit_exceeded"
              : q.type === "tfng" || q.type === "ynng"
                ? "tfng_confusion"
                : "missed_paraphrase";
          await userRepo.addOrIncrementError({
            originalText: `Câu ${q.number} (${p.id}): "${rawUser}"`,
            category: cat,
            correction: q.acceptedAnswers[0] ?? "",
            explanationVi: q.evidence.explanationVi,
            context: `Reading: ${p.title}`,
            skill: "reading",
            severity: wordLimitExceeded ? "high" : "medium",
          });
        }

        breakdown.push({
          questionId: q.id,
          number: q.number,
          passageId: p.id,
          type: q.type,
          userAnswer: rawUser,
          acceptedAnswers: q.acceptedAnswers,
          isCorrect,
          wordLimitExceeded,
          evidence: q.evidence,
        });
      }
    }

    const scaled40 =
      body.kind === "full_test"
        ? rawScore
        : Math.round((rawScore / Math.max(1, totalQuestions)) * 40);
    const band = convertAcademicReadingRawToBand(scaled40);

    const id = body.id ?? `ra-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    await db.execute(
      `INSERT OR REPLACE INTO reading_attempts
       (id, passage_or_test_id, kind, mode, answers_json, flagged_json, highlights_json, notes_json,
        raw_score, total_questions, elapsed_seconds, submitted, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, COALESCE((SELECT created_at FROM reading_attempts WHERE id = ?), ?), ?)`,
      [
        id,
        body.targetId,
        body.kind,
        body.mode,
        JSON.stringify(body.answers ?? {}),
        JSON.stringify(body.flagged ?? []),
        JSON.stringify(body.highlights ?? []),
        JSON.stringify(body.notes ?? {}),
        rawScore,
        totalQuestions,
        body.elapsedSeconds ?? 0,
        id,
        now,
        now,
      ],
    );

    return c.json({
      attemptId: id,
      rawScore,
      totalQuestions,
      estimatedBand: band,
      isFull40Test: body.kind === "full_test",
      breakdown,
    });
  });

  return app;
}
