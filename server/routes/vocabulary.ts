import { Hono } from "hono";
import type { DatabaseSync } from "node:sqlite";
import type { ContentRepository } from "../db/contentRepository.js";
import { UserRepository } from "../db/userRepository.js";
import {
  computeBacklogThrottle,
  isWordTrulyMastered,
  type FsrsRating,
  type VocabMemoryDimension,
} from "../../shared/domain/fsrs.js";

export function createVocabularyRoutes(contentRepo: ContentRepository, db: DatabaseSync) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  app.get("/due", (c) => {
    const mode = c.req.query("mode") as "passive" | "active" | undefined;
    const dueCards = userRepo.listDueFsrsCards(40);
    const vocabList = contentRepo.getBank().vocabulary;
    const vocabMap = new Map(vocabList.map((v) => [v.id, v]));
    const profile = userRepo.getProfile();
    const fsrsStats = userRepo.getFsrsStats();
    const dueErrorsCount = userRepo.listErrors({ resolved: false, dueOnly: true }).length;
    const dueSmartCount = userRepo.getDueSmartReviewCount();

    const throttle = computeBacklogThrottle({
      dueVocabCount: fsrsStats.due,
      dueErrorCount: dueErrorsCount,
      dueSmartReviewCount: dueSmartCount,
      dailyMinutes: profile.dailyMinutes,
    });

    const enriched = dueCards
      .filter((card) => !mode || card.mode === mode)
      .map((card) => ({
        card,
        vocab: vocabMap.get(card.vocabId) ?? null,
        dimensions: userRepo.getVocabDimensions(card.vocabId),
      }))
      .filter((x) => x.vocab !== null);

    // Apply adaptive backlog throttling before appending fresh unseen words
    if (throttle.maxNewVocab > 0 && enriched.length < 15) {
      const studiedIds = new Set(
        (
          db.prepare("SELECT DISTINCT vocab_id FROM fsrs_cards").all() as { vocab_id: string }[]
        ).map((r) => r.vocab_id),
      );
      let addedNew = 0;
      for (const v of vocabList) {
        if (enriched.length >= 15 || addedNew >= throttle.maxNewVocab) break;
        if (!studiedIds.has(v.id)) {
          const card = userRepo.getOrCreateFsrsCard(v.id, mode ?? "passive");
          enriched.push({
            card,
            vocab: v,
            dimensions: userRepo.getVocabDimensions(v.id),
          });
          addedNew++;
        }
      }
    }

    return c.json({
      items: enriched,
      stats: userRepo.getFsrsStats(),
      throttle,
      dimensionSummary: userRepo.getVocabDimensionSummary(),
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

    const updated = userRepo.reviewFsrsCard(body.vocabId, body.mode, body.rating);
    const chosenDim: VocabMemoryDimension =
      body.dimension ?? (body.mode === "passive" ? "recognition" : "active_recall");

    let dims = userRepo.getVocabDimensions(body.vocabId);
    if (body.rating >= 3) {
      dims = userRepo.recordVocabDimensionHit(body.vocabId, chosenDim);
      if (body.productionText && body.productionText.trim().split(/\s+/).length >= 5) {
        dims = userRepo.recordVocabDimensionHit(body.vocabId, "sentence_production");
      }
    }

    if (body.rating === 1) {
      const entry = contentRepo.getById("vocabulary", body.vocabId) as
        | { word: string; viMeaning: string; collocations: string[]; commonErrorVi: string }
        | null;
      if (entry) {
        userRepo.addOrIncrementError({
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
      stats: userRepo.getFsrsStats(),
      dimensions: dims,
      trulyMastered: isWordTrulyMastered(updated, dims),
    });
  });

  return app;
}
