import crypto from "node:crypto";
import { Hono } from "hono";
import type { DbAdapter } from "../db/adapter.js";
import { UserRepository } from "../db/userRepository.js";
import { TutorService } from "../ai/tutorService.js";

export function createSpeakingRoutes(db: DbAdapter, tutorService: TutorService) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  app.get("/attempts", async (c) => {
    const promptId = c.req.query("promptId");
    const rows = promptId
      ? await db.queryAll(
          "SELECT * FROM speaking_attempts WHERE prompt_id = ? ORDER BY created_at DESC LIMIT 20",
          [promptId],
        )
      : await db.queryAll("SELECT * FROM speaking_attempts ORDER BY created_at DESC LIMIT 30");
    return c.json({ items: rows });
  });

  app.post("/evaluate", async (c) => {
    const body = (await c.req.json()) as {
      promptId: string;
      part: "part_1" | "part_2" | "part_3";
      mode: "study" | "exam";
      questionEn: string;
      transcript: string;
      notes?: string;
      audioKey?: string | null;
      durationSeconds?: number;
    };

    const review = tutorService.evaluateSpeakingTranscript({
      part: body.part,
      questionEn: body.questionEn,
      transcript: body.transcript,
    });

    const id = `sp-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    await db.execute(
      `INSERT INTO speaking_attempts
       (id, prompt_id, part, mode, transcript, notes, audio_key, duration_seconds, review_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.promptId,
        body.part,
        body.mode,
        body.transcript,
        body.notes ?? "",
        body.audioKey ?? null,
        body.durationSeconds ?? 0,
        JSON.stringify(review),
        now,
      ],
    );

    for (const err of review.topErrors) {
      await userRepo.addOrIncrementError({
        originalText: err.original,
        category: err.category,
        correction: err.correction,
        explanationVi: err.explanationVi,
        context: `Speaking ${body.part} (${body.promptId})`,
        skill: "speaking",
        severity: err.severity,
      });
    }

    return c.json({ id, review, createdAt: now });
  });

  app.get("/stories", async (c) => {
    const rows = await db.queryAll<Record<string, unknown>>(
      "SELECT * FROM speaking_stories ORDER BY updated_at DESC",
    );
    return c.json({
      items: rows.map((r) => ({
        id: String(r.id),
        category: String(r.category),
        title: String(r.title),
        storyNotesVi: String(r.story_notes_vi),
        englishKeywords: JSON.parse(String(r.english_keywords_json)) as string[],
        linkedCueCards: JSON.parse(String(r.linked_cue_cards_json)) as string[],
        updatedAt: String(r.updated_at),
      })),
    });
  });

  app.post("/stories", async (c) => {
    const body = (await c.req.json()) as {
      id?: string;
      category: string;
      title: string;
      storyNotesVi: string;
      englishKeywords?: string[];
      linkedCueCards?: string[];
    };
    const id = body.id || `story-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    await db.execute(
      `INSERT OR REPLACE INTO speaking_stories
       (id, category, title, story_notes_vi, english_keywords_json, linked_cue_cards_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.category,
        body.title.trim() || "Trải nghiệm cá nhân",
        body.storyNotesVi,
        JSON.stringify(body.englishKeywords ?? []),
        JSON.stringify(body.linkedCueCards ?? []),
        now,
      ],
    );
    return c.json({ id, updatedAt: now });
  });

  app.delete("/stories/:id", async (c) => {
    await db.execute("DELETE FROM speaking_stories WHERE id = ?", [c.req.param("id")]);
    return c.json({ ok: true });
  });

  return app;
}
