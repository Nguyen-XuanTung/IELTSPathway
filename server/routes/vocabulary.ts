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
      dueCards.map((card) => card.vocabId),
    );
    const vocabMap = new Map(dueVocabList.map((v) => [v.id, v]));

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

  return app;
}
