import { Hono } from "hono";
import type { DbAdapter } from "./db/types.js";
import type { ContentStore } from "./db/contentStore.js";
import { TutorService } from "./ai/tutorService.js";
import { GeminiApiProvider } from "./ai/geminiProvider.js";
import {
  AuthService,
  timingSafeEqualStrings,
} from "./auth/authService.js";
import { createAuthRoutes, isSameOriginRequest } from "./routes/auth.js";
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
import {
  createTranslationRoutes,
  type TranslationAssetLoader,
} from "./routes/translations.js";
import {
  createPlaybookRoutes,
  type PlaybookAssetLoader,
} from "./routes/playbook.js";
import {
  createDiscoveryRoutes,
  type DiscoveryAssetLoader,
} from "./routes/discovery.js";

export interface AppDependencies {
  db: DbAdapter;
  contentRepo: ContentStore;
  geminiProvider?: GeminiApiProvider;
  authEnv?: Record<string, string | undefined>;
  translationLoader?: TranslationAssetLoader;
  playbookLoader?: PlaybookAssetLoader;
  discoveryLoader?: DiscoveryAssetLoader;
}

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function createApiApp(deps: AppDependencies) {
  const app = new Hono();
  const env = deps.authEnv ?? process.env;

  const tutorService = new TutorService(deps.db, deps.geminiProvider, env);
  const authService = new AuthService(deps.db, env);

  app.use("*", async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "SAMEORIGIN");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header("Permissions-Policy", "microphone=(self)");
    c.header(
      "Content-Security-Policy",
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com; object-src 'none'; base-uri 'self'",
    );
    if (c.req.path.startsWith("/api/")) {
      c.header("Cache-Control", "no-store");
    }
  });

  app.onError((err, c) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[API Error] ${c.req.method} ${c.req.path}: ${message}`);
    const isDbError =
      /LIBSQL|SQLITE|TURSO|ECONNREFUSED|fetch failed|database/i.test(message);
    if (isDbError) {
      return c.json(
        {
          error:
            "Không thể kết nối cơ sở dữ liệu cloud. Hệ thống từ chối ghi sang bộ nhớ tạm để bảo toàn dữ liệu.",
        },
        503,
      );
    }
    return c.json({ error: "Lỗi xử lý yêu cầu phía máy chủ." }, 500);
  });

  // Minimal public health endpoint (never leaks user data or secrets)
  app.get("/api/health", (c) => {
    return c.json({
      ok: true,
      status: "ok",
      mode: deps.db.mode,
    });
  });

  app.route("/api/auth", createAuthRoutes(authService, env));

  // Fail-closed authentication and CSRF guard for all protected /api/* routes
  app.use("/api/*", async (c, next) => {
    if (c.req.path === "/api/health" || c.req.path.startsWith("/api/auth/")) {
      return next();
    }

    if (!authService.isAuthRequired()) {
      return next();
    }

    if (!authService.isConfigured()) {
      return c.json(
        { error: "Cấu hình bảo mật trên máy chủ chưa hoàn tất. Truy cập bị từ chối." },
        503,
      );
    }

    const session = await authService.validateRequest({
      cookieHeader: c.req.header("cookie"),
      cfAccessJwt: c.req.header("cf-access-jwt-assertion"),
    });
    if (!session) {
      return c.json({ error: "Vui lòng đăng nhập để truy cập dữ liệu học tập." }, 401);
    }

    if (MUTATING_METHODS.has(c.req.method)) {
      if (!isSameOriginRequest(c)) {
        return c.json({ error: "Nguồn gốc yêu cầu không hợp lệ." }, 403);
      }
      const csrfHeader = c.req.header("x-csrf-token") ?? "";
      if (!timingSafeEqualStrings(csrfHeader, session.csrfToken)) {
        return c.json({ error: "Yêu cầu không vượt qua kiểm tra bảo mật CSRF." }, 403);
      }
    }

    return next();
  });

  app.route(
    "/api/content",
    createContentRoutes(deps.contentRepo, deps.playbookLoader, deps.discoveryLoader, deps.db),
  );
  app.route("/api/user", createUserRoutes(deps.db, env));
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
  app.route(
    "/api/translations",
    createTranslationRoutes(deps.translationLoader ?? (async () => null)),
  );
  app.route(
    "/api/playbook",
    createPlaybookRoutes(deps.playbookLoader ?? (async () => null), deps.contentRepo, deps.db),
  );
  app.route(
    "/api/discovery",
    createDiscoveryRoutes(deps.discoveryLoader ?? (async () => null), deps.contentRepo, deps.db),
  );

  return app;
}
