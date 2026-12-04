import crypto from "node:crypto";
import { Hono } from "hono";
import type { DbAdapter } from "../db/types.js";
import type { ContentStore } from "../db/contentStore.js";
import { scheduleFsrsCard, type FsrsRating } from "../../shared/domain/fsrs.js";
import { normalizeAnswer } from "../../shared/utils/text.js";
import type { FsrsCardState } from "../../shared/schemas/user.js";

const REVIEW_DOMAINS = [
  "grammar",
  "collocation",
  "paraphrase",
  "writing_error",
  "speaking_error",
  "reading_trap",
  "argument_dev",
  "overview",
  "sentence_structure",
  "pronunciation",
] as const;

export function createSmartReviewRoutes(contentRepo: ContentStore, db: DbAdapter) {
  const app = new Hono();

  function mapErrorCategoryToDomain(category: string, skill: string): string {
    if (category === "missing_overview") return "overview";
    if (category === "collocation_error") return "collocation";
    if (category === "missed_paraphrase") return "paraphrase";
    if (category === "tfng_confusion" || category === "word_limit_exceeded") return "reading_trap";
    if (category === "weak_explanation" || category === "off_topic") return "argument_dev";
    if (category === "pronunciation_habit") return "pronunciation";
    if (category === "speaking_short_answer" || skill === "speaking") return "speaking_error";
    if (category === "mechanical_linkers" || skill.startsWith("writing")) return "writing_error";
    if (category === "article_error" || category === "tense_error" || category === "sv_agreement") {
      return "grammar";
    }
    return "sentence_structure";
  }

  app.post("/sync", async (c) => {
    const [errors, existingRows] = await Promise.all([
      db.queryAll<{
        id: string;
        original_text: string;
        category: string;
        correction: string;
        explanation_vi: string;
        skill: string;
      }>("SELECT * FROM error_notebook WHERE resolved = 0 ORDER BY recurrence_count DESC LIMIT 30"),
      db.queryAll<{ source_error_id: string }>(
        "SELECT source_error_id FROM smart_review_items WHERE source_error_id IS NOT NULL",
      ),
    ]);

    const existingIds = new Set(existingRows.map((r) => r.source_error_id));
    let created = 0;

    for (const err of errors) {
      if (existingIds.has(err.id)) continue;

      const domain = mapErrorCategoryToDomain(err.category, err.skill);
      const [byCat, bySkill, fallback] = await Promise.all([
        contentRepo.getFirstItems("exercises", { extraKey: err.category, limit: 5 }),
        contentRepo.getFirstItems("exercises", { subType: err.skill, limit: 2 }),
        contentRepo.getFirstItems("exercises", { limit: 1 }),
      ]);
      const transferEx =
        byCat.find(
          (ex) => !err.original_text.toLowerCase().includes(ex.stimulusEn.toLowerCase().slice(0, 20)),
        ) ??
        bySkill[0] ??
        fallback[0];

      const id = `sr-${crypto.randomUUID().slice(0, 8)}`;
      const nowIso = new Date().toISOString();

      await db.execute(
        `INSERT INTO smart_review_items
         (id, domain, source_error_id, knowledge_tag, prompt_vi, stimulus_en, accepted_answers_json,
          explanation_vi, stability, difficulty, scheduled_days, reps, lapses, state, last_review_at, due_at, transfer_passed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 5, 0, 0, 0, 'new', NULL, ?, 0)`,
        [
          id,
          domain,
          err.id,
          err.category,
          transferEx
            ? `Áp dụng kiến thức '${err.category}' vào ngữ cảnh mới: ${transferEx.promptVi}`
            : `Viết lại phương án sửa đúng cho nhóm lỗi '${err.category}':`,
          transferEx ? transferEx.stimulusEn : err.original_text,
          JSON.stringify(transferEx ? transferEx.acceptedAnswers : [err.correction]),
          transferEx ? transferEx.explanationVi : err.explanation_vi,
          nowIso,
        ],
      );
      created++;
    }

    return c.json({ synced: created });
  });

  app.get("/due", async (c) => {
    const domain = c.req.query("domain") ?? "all";
    const nowIso = new Date().toISOString();

    const [rows, allCounts] = await Promise.all([
      domain !== "all"
        ? db.queryAll<Record<string, unknown>>(
            "SELECT * FROM smart_review_items WHERE due_at <= ? AND domain = ? ORDER BY due_at ASC LIMIT 30",
            [nowIso, domain],
          )
        : db.queryAll<Record<string, unknown>>(
            "SELECT * FROM smart_review_items WHERE due_at <= ? ORDER BY due_at ASC LIMIT 30",
            [nowIso],
          ),
      db.queryAll<{ domain: string; cnt: number }>(
        "SELECT domain, COUNT(*) AS cnt FROM smart_review_items WHERE due_at <= ? GROUP BY domain",
        [nowIso],
      ),
    ]);

    const countsByDomain: Record<string, number> = {};
    for (const d of REVIEW_DOMAINS) countsByDomain[d] = 0;
    for (const r of allCounts) countsByDomain[r.domain] = Number(r.cnt);

    return c.json({
      domains: REVIEW_DOMAINS,
      countsByDomain,
      items: rows.map((r) => ({
        id: String(r.id),
        domain: String(r.domain),
        sourceErrorId: r.source_error_id ? String(r.source_error_id) : null,
        knowledgeTag: String(r.knowledge_tag),
        promptVi: String(r.prompt_vi),
        stimulusEn: String(r.stimulus_en),
        acceptedAnswers: JSON.parse(String(r.accepted_answers_json)) as string[],
        explanationVi: String(r.explanation_vi),
        scheduledDays: Number(r.scheduled_days),
        reps: Number(r.reps),
        state: String(r.state),
        dueAt: String(r.due_at),
        transferPassed: Number(r.transfer_passed) === 1,
      })),
    });
  });

  app.post("/:id/submit", async (c) => {
    const id = c.req.param("id");
    const body = (await c.req.json()) as { answerText?: string; rating?: FsrsRating };
    const row = await db.queryOne<Record<string, unknown>>(
      "SELECT * FROM smart_review_items WHERE id = ?",
      [id],
    );
    if (!row) return c.json({ error: "Không tìm thấy mục ôn tập." }, 404);

    const accepted = JSON.parse(String(row.accepted_answers_json)) as string[];
    const userAns = body.answerText ?? "";
    const isCorrect = userAns.trim()
      ? accepted.some((a) => normalizeAnswer(a) === normalizeAnswer(userAns))
      : body.rating !== undefined && body.rating >= 3;

    const rating: FsrsRating = body.rating ?? (isCorrect ? 3 : 1);

    const card: FsrsCardState = {
      cardKey: id,
      vocabId: id,
      mode: "active",
      stability: Number(row.stability),
      difficulty: Number(row.difficulty),
      elapsedDays: 0,
      scheduledDays: Number(row.scheduled_days),
      reps: Number(row.reps),
      lapses: Number(row.lapses),
      state: String(row.state) as FsrsCardState["state"],
      lastReviewAt: row.last_review_at ? String(row.last_review_at) : null,
      dueAt: String(row.due_at),
    };

    const next = scheduleFsrsCard(card, rating);
    const transferPassed = isCorrect && next.reps >= 2 ? 1 : Number(row.transfer_passed);

    await db.execute(
      `UPDATE smart_review_items
       SET stability = ?, difficulty = ?, scheduled_days = ?, reps = ?, lapses = ?,
           state = ?, last_review_at = ?, due_at = ?, transfer_passed = ?
       WHERE id = ?`,
      [
        next.stability,
        next.difficulty,
        next.scheduledDays,
        next.reps,
        next.lapses,
        next.state,
        next.lastReviewAt,
        next.dueAt,
        transferPassed,
        id,
      ],
    );

    return c.json({
      isCorrect,
      acceptedAnswers: accepted,
      explanationVi: String(row.explanation_vi),
      nextDueAt: next.dueAt,
      scheduledDays: next.scheduledDays,
      transferPassed: transferPassed === 1,
    });
  });

  return app;
}
