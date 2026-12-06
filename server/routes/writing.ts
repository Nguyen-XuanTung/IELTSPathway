import crypto from "node:crypto";
import { Hono } from "hono";
import type { DbAdapter } from "../db/types.js";
import type { ContentStore } from "../db/contentStore.js";
import { UserRepository } from "../db/userRepository.js";
import { TutorService } from "../ai/tutorService.js";
import { buildManualGeminiUltraWritingPrompt } from "../ai/promptBuilder.js";
import { parseManualGeminiWritingResponse } from "../../shared/domain/manualAiParser.js";
import { countIeltsWords } from "../../shared/utils/text.js";
import type { WritingTask1Item, WritingTask2Item } from "../../shared/schemas/content.js";

export function createWritingRoutes(
  contentRepo: ContentStore,
  db: DbAdapter,
  tutorService: TutorService,
) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  app.get("/draft/:taskId", async (c) => {
    const taskId = c.req.param("taskId");
    const draft = await db.queryOne<Record<string, unknown>>(
      "SELECT * FROM writing_drafts WHERE task_id = ? ORDER BY updated_at DESC LIMIT 1",
      [taskId],
    );

    if (!draft) {
      return c.json({ draft: null, revisions: [], reviews: [] });
    }

    const [revisions, reviews] = await Promise.all([
      db.queryAll(
        "SELECT * FROM writing_revisions WHERE draft_id = ? ORDER BY version_number DESC",
        [String(draft.id)],
      ),
      db.queryAll("SELECT * FROM writing_reviews WHERE draft_id = ? ORDER BY created_at DESC", [
        String(draft.id),
      ]),
    ]);

    return c.json({ draft, revisions, reviews });
  });

  app.post("/draft", async (c) => {
    const body = (await c.req.json()) as {
      id?: string;
      taskId: string;
      taskType: "writing_task_1" | "writing_task_2";
      mode: "study" | "exam";
      outline?: Record<string, string>;
      text: string;
      elapsedSeconds?: number;
      saveRevision?: boolean;
    };

    const wordCount = countIeltsWords(body.text);
    const now = new Date().toISOString();

    const existing = await db.queryOne<{ id: string; first_draft: string }>(
      "SELECT id, first_draft FROM writing_drafts WHERE task_id = ? LIMIT 1",
      [body.taskId],
    );

    const draftId = existing?.id ?? body.id ?? `wd-${crypto.randomUUID().slice(0, 8)}`;
    const firstDraft = existing?.first_draft?.trim() ? existing.first_draft : body.text;

    await db.execute(
      `INSERT OR REPLACE INTO writing_drafts
       (id, task_id, task_type, mode, outline_json, first_draft, current_text, word_count, elapsed_seconds, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        draftId,
        body.taskId,
        body.taskType,
        body.mode,
        JSON.stringify(body.outline ?? {}),
        firstDraft,
        body.text,
        wordCount,
        body.elapsedSeconds ?? 0,
        now,
      ],
    );

    if (body.saveRevision) {
      const countRow = await db.queryOne<{ maxVer: number }>(
        "SELECT COALESCE(MAX(version_number), 0) AS maxVer FROM writing_revisions WHERE draft_id = ?",
        [draftId],
      );
      const nextVer = Number(countRow?.maxVer ?? 0) + 1;
      await db.execute(
        `INSERT INTO writing_revisions (id, draft_id, task_id, version_number, text_snapshot, word_count, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          `wrev-${crypto.randomUUID().slice(0, 8)}`,
          draftId,
          body.taskId,
          nextVer,
          body.text,
          wordCount,
          now,
        ],
      );
    }

    return c.json({ draftId, wordCount, firstDraft, updatedAt: now });
  });

  app.post("/evaluate", async (c) => {
    const body = (await c.req.json()) as {
      draftId: string;
      taskId: string;
      taskType: "writing_task_1" | "writing_task_2";
      essayText: string;
      preferLive?: boolean;
    };

    let promptEn = "";
    let visualDataJson: string | undefined;
    if (body.taskType === "writing_task_1") {
      const item = (await contentRepo.getById("writing_task_1", body.taskId)) as WritingTask1Item | null;
      if (item) {
        promptEn = item.promptEn;
        visualDataJson = JSON.stringify(item.visualSpec);
      }
    } else {
      const item = (await contentRepo.getById("writing_task_2", body.taskId)) as WritingTask2Item | null;
      if (item) promptEn = item.promptEn;
    }

    const review = await tutorService.gradeWriting({
      taskType: body.taskType,
      promptEn,
      essayText: body.essayText,
      visualDataJson,
      preferLive: body.preferLive ?? true,
    });

    const reviewId = `wrevw-${crypto.randomUUID().slice(0, 8)}`;
    await db.execute(
      `INSERT INTO writing_reviews (id, draft_id, task_id, source, estimated_band, review_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        reviewId,
        body.draftId,
        body.taskId,
        review.source,
        review.estimatedBand ?? 0,
        JSON.stringify(review),
        new Date().toISOString(),
      ],
    );

    for (const err of review.topErrors) {
      if (err.kind === "actual_error") {
        await userRepo.addOrIncrementError({
          originalText: err.original,
          category: err.category,
          correction: err.correction,
          explanationVi: err.explanationVi,
          context: `${body.taskType} (${body.taskId})`,
          skill: body.taskType,
          severity: err.severity,
        });
      }
    }

    return c.json({ reviewId, review });
  });

  app.post("/manual-ultra/prompt", async (c) => {
    const body = (await c.req.json()) as {
      taskId: string;
      taskType: "writing_task_1" | "writing_task_2";
      essayText: string;
      templateContext?: string;
    };

    let promptEn = "";
    let visualDataJson: string | undefined;
    if (body.taskType === "writing_task_1") {
      const item = (await contentRepo.getById("writing_task_1", body.taskId)) as WritingTask1Item | null;
      if (item) {
        promptEn = item.promptEn;
        visualDataJson = JSON.stringify(item.visualSpec);
      }
    } else {
      const item = (await contentRepo.getById("writing_task_2", body.taskId)) as WritingTask2Item | null;
      if (item) promptEn = item.promptEn;
    }

    const prompt = buildManualGeminiUltraWritingPrompt({
      taskType: body.taskType,
      promptEn,
      essayText: body.essayText,
      visualDataJson,
      templateContext: body.templateContext,
    });
    return c.json({ prompt });
  });

  app.post("/manual-ultra/import", async (c) => {
    const body = (await c.req.json()) as {
      draftId: string;
      taskId: string;
      taskType: "writing_task_1" | "writing_task_2";
      rawResponse: string;
      confirmSave?: boolean;
    };

    const parsed = parseManualGeminiWritingResponse(body.rawResponse, body.taskType);
    if (!parsed.ok || !parsed.review) {
      return c.json({ ok: false, warnings: parsed.warnings }, 400);
    }

    if (body.confirmSave) {
      const reviewId = `wrevw-${crypto.randomUUID().slice(0, 8)}`;
      await db.execute(
        `INSERT INTO writing_reviews (id, draft_id, task_id, source, estimated_band, review_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          reviewId,
          body.draftId,
          body.taskId,
          "manual_gemini_ultra",
          parsed.review.estimatedBand ?? 0,
          JSON.stringify(parsed.review),
          new Date().toISOString(),
        ],
      );

      for (const err of parsed.review.topErrors) {
        if (err.kind === "actual_error") {
          await userRepo.addOrIncrementError({
            originalText: err.original,
            category: err.category,
            correction: err.correction,
            explanationVi: err.explanationVi,
            context: `${body.taskType} (${body.taskId})`,
            skill: body.taskType,
            severity: err.severity,
          });
        }
      }
      return c.json({
        ok: true,
        saved: true,
        reviewId,
        review: parsed.review,
        warnings: parsed.warnings,
      });
    }

    return c.json({ ok: true, saved: false, review: parsed.review, warnings: parsed.warnings });
  });

  app.post("/sentence-lab/attempt", async (c) => {
    const body = (await c.req.json()) as {
      exerciseId: string;
      exerciseType: string;
      userText: string;
      passed: boolean;
    };
    const id = `sl-${crypto.randomUUID().slice(0, 8)}`;
    await db.execute(
      `INSERT INTO sentence_lab_attempts (id, exercise_id, exercise_type, user_text, passed, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.exerciseId,
        body.exerciseType,
        body.userText,
        body.passed ? 1 : 0,
        new Date().toISOString(),
      ],
    );
    return c.json({ id, passed: body.passed });
  });

  return app;
}
