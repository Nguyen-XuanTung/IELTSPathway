import crypto from "node:crypto";
import { Hono } from "hono";
import type { DbAdapter } from "../db/types.js";
import type { ContentStore } from "../db/contentStore.js";
import { UserRepository } from "../db/userRepository.js";
import {
  computeBacklogThrottle,
  createEmptyDimensionProgress,
  isWordTrulyMastered,
  type FsrsRating,
  type VocabMemoryDimension,
} from "../../shared/domain/fsrs.js";

export function createVocabularyRoutes(contentRepo: ContentStore, db: DbAdapter) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  app.get("/due", async (c) => {
    const mode = c.req.query("mode") as "passive" | "active" | undefined;
    const [dueCards, profile, fsrsStats, dueErrors, dueSmartCount, dimMap] = await Promise.all([
      userRepo.listDueFsrsCards(40),
      userRepo.getProfile(),
      userRepo.getFsrsStats(),
      userRepo.listErrors({ resolved: false, dueOnly: true }),
      userRepo.getDueSmartReviewCount(),
      userRepo.getAllVocabDimensionsMap(),
    ]);

    const dueVocabList = await contentRepo.getByIds(
      "vocabulary",
      dueCards.filter((card) => !card.vocabId.startsWith("ctx-")).map((card) => card.vocabId),
    );
    const vocabMap = new Map(dueVocabList.map((v) => [v.id, v]));

    const ctxIds = dueCards.filter((c) => c.vocabId.startsWith("ctx-")).map((c) => c.vocabId);
    if (ctxIds.length > 0) {
      const placeholders = ctxIds.map(() => "?").join(", ");
      const ctxRows = await db.queryAll<{
        card_id: string;
        phrase_en: string;
        original_sentence_en: string;
        simple_en: string;
        meaning_vi: string;
        collocations_json: string;
        source_item_key: string;
      }>(
        `SELECT * FROM discovery_context_cards WHERE card_id IN (${placeholders})`,
        ctxIds,
      );
      for (const row of ctxRows) {
        const cols = JSON.parse(row.collocations_json) as string[];
        vocabMap.set(row.card_id, {
          id: row.card_id,
          skill: "vocabulary",
          topic: "english_discovery",
          difficulty: "5.5",
          title: row.phrase_en,
          prerequisites: [],
          objectives: ["Hiểu nghĩa và sử dụng cụm từ đúng ngữ cảnh gốc"],
          provenance: "original_practice",
          validationStatus: "validated",
          version: 1,
          word: row.phrase_en,
          ipa: "/context/",
          partOfSpeech: "phrase",
          register: "speaking_natural",
          viMeaning: row.meaning_vi,
          exampleEn: row.original_sentence_en,
          exampleVi: row.meaning_vi,
          collocations: cols.length > 0 ? cols : [row.phrase_en],
          wordFamily: [],
          nearSynonyms: [],
          paraphraseOptions: row.simple_en ? [row.simple_en] : [],
          commonErrorVi: row.simple_en || "Ôn cụm từ kèm câu gốc trong English Discovery.",
          exercise: {
            gapSentence: row.original_sentence_en,
            answer: row.phrase_en,
            translationPromptVi: row.meaning_vi,
            expectedEnglish: row.original_sentence_en,
          },
        });
      }
    }

    const throttle = computeBacklogThrottle({
      dueVocabCount: fsrsStats.due,
      dueErrorCount: dueErrors.length,
      dueSmartReviewCount: dueSmartCount,
      dailyMinutes: profile.dailyMinutes,
    });

    const enriched = dueCards
      .filter((card) => !mode || card.mode === mode)
      .map((card) => ({
        card,
        vocab: vocabMap.get(card.vocabId) ?? null,
        dimensions: dimMap.get(card.vocabId) ?? createEmptyDimensionProgress(card.vocabId),
      }))
      .filter((x) => x.vocab !== null);

    if (throttle.maxNewVocab > 0 && enriched.length < 15) {
      const studiedRows = await db.queryAll<{ vocab_id: string }>(
        "SELECT DISTINCT vocab_id FROM fsrs_cards",
      );
      const studiedIds = new Set(studiedRows.map((r) => r.vocab_id));
      const candidatePool = await contentRepo.getFirstItems("vocabulary", {
        limit: Math.min(250, studiedIds.size + throttle.maxNewVocab + 20),
      });
      let addedNew = 0;
      for (const v of candidatePool) {
        if (enriched.length >= 15 || addedNew >= throttle.maxNewVocab) break;
        if (!studiedIds.has(v.id)) {
          const card = await userRepo.getOrCreateFsrsCard(v.id, mode ?? "passive");
          enriched.push({
            card,
            vocab: v,
            dimensions: dimMap.get(v.id) ?? createEmptyDimensionProgress(v.id),
          });
          addedNew++;
        }
      }
    }

    const [statsAfter, dimensionSummary] = await Promise.all([
      userRepo.getFsrsStats(),
      userRepo.getVocabDimensionSummary(),
    ]);

    return c.json({
      items: enriched,
      stats: statsAfter,
      throttle,
      dimensionSummary,
    });
  });

  app.post("/review", async (c) => {
    const body = (await c.req.json()) as {
      vocabId: string;
      mode: "passive" | "active";
      rating: FsrsRating;
      dimension?: VocabMemoryDimension;
      productionText?: string;
    };

    const updated = await userRepo.reviewFsrsCard(body.vocabId, body.mode, body.rating);
    const chosenDim: VocabMemoryDimension =
      body.dimension ?? (body.mode === "passive" ? "recognition" : "active_recall");

    let dims = await userRepo.getVocabDimensions(body.vocabId);
    if (body.rating >= 3) {
      dims = await userRepo.recordVocabDimensionHit(body.vocabId, chosenDim);
      if (body.productionText && body.productionText.trim().split(/\s+/).length >= 5) {
        dims = await userRepo.recordVocabDimensionHit(body.vocabId, "sentence_production");
      }
    }

    if (body.rating === 1) {
      const entry = (await contentRepo.getById("vocabulary", body.vocabId)) as
        | { word: string; viMeaning: string; collocations: string[]; commonErrorVi: string }
        | null;
      if (entry) {
        await userRepo.addOrIncrementError({
          originalText: entry.word,
          category: "collocation_error",
          correction: entry.collocations[0] ?? entry.word,
          explanationVi: `${entry.viMeaning}. ${entry.commonErrorVi}`,
          context: `Vocabulary Lab (${body.mode} - ${chosenDim})`,
          skill: "vocabulary",
          severity: "low",
        });
      }
    }

    return c.json({
      card: updated,
      stats: await userRepo.getFsrsStats(),
      dimensions: dims,
      trulyMastered: isWordTrulyMastered(updated, dims),
    });
  });

  app.post("/save-card", async (c) => {
    const body = (await c.req.json()) as {
      vocabId?: string;
      term?: string;
      viMeaning?: string;
      explanationVi?: string;
      context?: string;
      mode?: "passive" | "active";
    };

    const mode = body.mode === "active" ? "active" : "passive";
    let targetVocabId = body.vocabId?.trim() || "";

    if (!targetVocabId && body.term) {
      const normalized = body.term.trim().toLowerCase();
      const res = await contentRepo.queryVocabulary({ q: normalized, page: 1, limit: 8 });
      const exact = res.items.find((h) => h.word.toLowerCase() === normalized);
      if (exact) {
        targetVocabId = exact.id;
      }
    }

    if (targetVocabId) {
      const entry = (await contentRepo.getById("vocabulary", targetVocabId)) as {
        id: string;
        word: string;
        viMeaning: string;
      } | null;
      if (entry) {
        const card = await userRepo.getOrCreateFsrsCard(entry.id, mode);
        return c.json({
          savedType: "fsrs_card",
          vocabId: entry.id,
          word: entry.word,
          viMeaning: entry.viMeaning,
          card,
          stats: await userRepo.getFsrsStats(),
        });
      }
    }

    const cleanTerm = body.term?.trim();
    if (!cleanTerm) {
      return c.json({ error: "Cần từ vựng hoặc mã vocabId để lưu." }, 400);
    }

    const now = new Date().toISOString();
    const noteId = `note-${crypto.randomUUID().slice(0, 8)}`;
    const smartReviewId = `sr-voc-${crypto.randomUUID().slice(0, 8)}`;
    const noteContent = [
      cleanTerm,
      body.viMeaning ? `Nghĩa: ${body.viMeaning}` : "",
      body.explanationVi ? `Giải thích: ${body.explanationVi}` : "",
      body.context ? `Ngữ cảnh: ${body.context}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    await db.execute(
      `INSERT OR REPLACE INTO personal_notes (id, item_id, title, content, updated_at)
       VALUES (?, NULL, ?, ?, ?)`,
      [noteId, `Từ vựng: ${cleanTerm}`, noteContent, now],
    );

    const existingSmart = await db.queryOne<{ id: string }>(
      "SELECT id FROM smart_review_items WHERE domain = 'vocabulary' AND lower(knowledge_tag) = lower(?) LIMIT 1",
      [cleanTerm],
    );
    if (!existingSmart) {
      await db.execute(
        `INSERT INTO smart_review_items
         (id, domain, source_error_id, knowledge_tag, prompt_vi, stimulus_en, accepted_answers_json,
          explanation_vi, stability, difficulty, scheduled_days, reps, lapses, state, last_review_at, due_at, transfer_passed)
         VALUES (?, 'vocabulary', NULL, ?, ?, ?, ?, ?, 0, 5, 0, 0, 0, 'new', NULL, ?, 0)`,
        [
          smartReviewId,
          cleanTerm,
          `Nhớ lại nghĩa và cách dùng cụm: ${cleanTerm}`,
          cleanTerm,
          JSON.stringify([cleanTerm]),
          body.viMeaning || body.explanationVi || cleanTerm,
          now,
        ],
      );
    }

    return c.json({
      savedType: "note_and_vocab",
      word: cleanTerm,
      viMeaning: body.viMeaning ?? "",
      noteId,
      smartReviewId: existingSmart?.id ?? smartReviewId,
    });
  });

  return app;
}
