import { Hono } from "hono";
import type { DbAdapter } from "../db/adapter.js";
import type { ContentRepository } from "../db/contentRepository.js";
import { UserRepository } from "../db/userRepository.js";
import { TutorService } from "../ai/tutorService.js";
import { TutorModeSchema } from "../../shared/schemas/ai.js";
import type { ReadingPassage, WritingTask1Item } from "../../shared/schemas/content.js";

export function createTutorRoutes(
  contentRepo: ContentRepository,
  db: DbAdapter,
  tutorService: TutorService,
) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  app.post("/ask", async (c) => {
    const body = (await c.req.json()) as {
      mode: string;
      skill?: string;
      itemId?: string;
      userInput?: string;
      learnerQuestion?: string;
      preferLive?: boolean;
    };

    const modeParsed = TutorModeSchema.safeParse(body.mode);
    if (!modeParsed.success) {
      return c.json({ error: "Chế độ gia sư không hợp lệ." }, 400);
    }

    let itemTitle: string | undefined;
    let promptEn: string | undefined;
    let visualDataJson: string | undefined;
    let passageText: string | undefined;

    if (body.skill && body.itemId) {
      const item = contentRepo.getById(body.skill, body.itemId) as Record<string, unknown> | null;
      if (item) {
        itemTitle = typeof item.title === "string" ? item.title : undefined;
        promptEn = typeof item.promptEn === "string" ? item.promptEn : undefined;
        if (body.skill === "writing_task_1") {
          visualDataJson = JSON.stringify((item as unknown as WritingTask1Item).visualSpec);
        }
        if (body.skill === "reading") {
          const p = item as unknown as ReadingPassage;
          passageText = p.paragraphs.map((para) => `${para.label}. ${para.text}`).join("\n");
        }
      }
    }

    const [latestDiag, activeErrors] = await Promise.all([
      userRepo.getLatestDiagnostic(),
      userRepo.listErrors({ resolved: false }),
    ]);

    const weakSubskills = latestDiag
      ? Object.entries(latestDiag.subskillRatings)
          .filter(([, r]) => r === "yeu" || r === "trung_binh")
          .map(([k]) => k)
      : [];
    const recentErrors = activeErrors
      .slice(0, 5)
      .map((e) => `${e.category}: ${e.originalText} -> ${e.correction}`);

    const reply = await tutorService.ask(
      {
        mode: modeParsed.data,
        skill: body.skill,
        itemId: body.itemId,
        itemTitle,
        promptEn,
        visualDataJson,
        passageText,
        userInput: body.userInput,
        learnerQuestion: body.learnerQuestion,
        weakSubskills,
        recentErrors,
      },
      body.preferLive ?? true,
    );

    return c.json({ reply });
  });

  return app;
}
