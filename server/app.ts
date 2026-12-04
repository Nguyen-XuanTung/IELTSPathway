import { Hono } from "hono";
import type { DatabaseSync } from "node:sqlite";
import { ContentRepository } from "./db/contentRepository.js";
import { TutorService } from "./ai/tutorService.js";
import { GeminiApiProvider } from "./ai/geminiProvider.js";
import { createContentRoutes } from "./routes/content.js";
import { createUserRoutes } from "./routes/user.js";
import { createDiagnosticRoutes } from "./routes/diagnostic.js";
import { createLearningRoutes } from "./routes/learning.js";
import { createWritingRoutes } from "./routes/writing.js";
import { createReadingRoutes } from "./routes/reading.js";
import { createSpeakingRoutes } from "./routes/speaking.js";
import { createVocabularyRoutes } from "./routes/vocabulary.js";
import { createErrorRoutes } from "./routes/errors.js";
import { createMockRoutes } from "./routes/mocks.js";
import { createTutorRoutes } from "./routes/tutor.js";
import { createSmartReviewRoutes } from "./routes/smartReview.js";
import { createWorkbookRoutes } from "./routes/workbook.js";

export interface AppDependencies {
  db: DatabaseSync;
  contentRepo: ContentRepository;
  geminiProvider?: GeminiApiProvider;
}

export function createApiApp(deps: AppDependencies) {
  const app = new Hono();
  const tutorService = new TutorService(deps.db, deps.geminiProvider);

  app.get("/api/health", (c) => {
    return c.json({
      ok: true,
      service: "ielts-pathway-75",
      counts: deps.contentRepo.getCounts(),
    });
  });

  app.route("/api/content", createContentRoutes(deps.contentRepo, deps.db));
  app.route("/api/user", createUserRoutes(deps.db));
  app.route("/api/diagnostic", createDiagnosticRoutes(deps.contentRepo, deps.db));
  app.route("/api/learning", createLearningRoutes(deps.contentRepo, deps.db));
  app.route("/api/writing", createWritingRoutes(deps.contentRepo, deps.db, tutorService));
  app.route("/api/reading", createReadingRoutes(deps.contentRepo, deps.db));
  app.route("/api/speaking", createSpeakingRoutes(deps.db, tutorService));
  app.route("/api/vocabulary", createVocabularyRoutes(deps.contentRepo, deps.db));
  app.route("/api/errors", createErrorRoutes(deps.db));
  app.route("/api/mocks", createMockRoutes(deps.db));
  app.route("/api/tutor", createTutorRoutes(deps.contentRepo, deps.db, tutorService));
  app.route("/api/smart-review", createSmartReviewRoutes(deps.contentRepo, deps.db));
  app.route("/api/workbook", createWorkbookRoutes(deps.contentRepo, deps.db));

  return app;
}
