import crypto from "node:crypto";
import { Hono } from "hono";
import type { DbAdapter } from "../db/adapter.js";
import { UserRepository } from "../db/userRepository.js";
import {
  calculateOverallBand,
  calculateWritingCombinedBand,
  roundIeltsBand,
} from "../../shared/domain/ieltsScoring.js";

export function createMockRoutes(db: DbAdapter) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  app.get("/", async (c) => {
    const [items, profile] = await Promise.all([
      db.queryAll("SELECT * FROM mock_attempts ORDER BY created_at DESC LIMIT 30"),
      userRepo.getProfile(),
    ]);
    return c.json({ items, manualListeningBand: profile.manualListeningBand });
  });

  app.post("/record", async (c) => {
    const body = (await c.req.json()) as {
      mockType:
        | "reading_mock"
        | "writing_mock"
        | "speaking_mock"
        | "three_skill_simulation"
        | "module_check";
      title: string;
      readingBand?: number | null;
      writingTask1Band?: number | null;
      writingTask2Band?: number | null;
      writingBand?: number | null;
      speakingBand?: number | null;
      listeningManualBand?: number | null;
      details?: Record<string, unknown>;
    };

    const profile = await userRepo.getProfile();
    const writingBand =
      body.writingBand ??
      (body.writingTask1Band !== undefined &&
      body.writingTask1Band !== null &&
      body.writingTask2Band !== undefined &&
      body.writingTask2Band !== null
        ? calculateWritingCombinedBand(body.writingTask1Band, body.writingTask2Band)
        : null);

    const listeningBand = body.listeningManualBand ?? profile.manualListeningBand;
    const readingBand = body.readingBand ?? null;
    const speakingBand = body.speakingBand ?? null;

    let overallEstimated: number | null = null;
    if (
      listeningBand !== null &&
      readingBand !== null &&
      writingBand !== null &&
      speakingBand !== null
    ) {
      overallEstimated = calculateOverallBand({
        listening: listeningBand,
        reading: readingBand,
        writing: writingBand,
        speaking: speakingBand,
      });
    } else {
      const available = [readingBand, writingBand, speakingBand].filter(
        (v): v is number => v !== null,
      );
      if (available.length > 0) {
        overallEstimated = roundIeltsBand(
          available.reduce((a, b) => a + b, 0) / available.length,
        );
      }
    }

    const id = `mock-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    await db.execute(
      `INSERT INTO mock_attempts
       (id, mock_type, title, reading_band, writing_band, speaking_band, listening_manual_band, overall_estimated_band, details_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.mockType,
        body.title,
        readingBand,
        writingBand,
        speakingBand,
        listeningBand,
        overallEstimated,
        JSON.stringify({
          ...(body.details ?? {}),
          noteVi:
            body.mockType === "three_skill_simulation"
              ? "Mô phỏng 3 kỹ năng (Reading, Writing, Speaking), chưa bao gồm Listening trừ khi nhập điểm Listening thủ công."
              : "Kết quả ước lượng phục vụ theo dõi tiến độ.",
        }),
        now,
      ],
    );

    return c.json({
      id,
      readingBand,
      writingBand,
      speakingBand,
      listeningManualBand: listeningBand,
      overallEstimatedBand: overallEstimated,
      createdAt: now,
    });
  });

  return app;
}
