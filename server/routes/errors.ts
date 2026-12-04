import { Hono } from "hono";
import type { DbAdapter } from "../db/adapter.js";
import { UserRepository } from "../db/userRepository.js";
import type { ErrorCategory } from "../../shared/schemas/user.js";

export function createErrorRoutes(db: DbAdapter) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  app.get("/", async (c) => {
    const category = c.req.query("category");
    const resolvedParam = c.req.query("resolved");
    const dueOnly = c.req.query("dueOnly") === "true";
    const resolved =
      resolvedParam === "true" ? true : resolvedParam === "false" ? false : undefined;

    const items = await userRepo.listErrors({ category, resolved, dueOnly });

    const byCategory: Record<string, { active: number; totalRecurrences: number }> = {};
    for (const item of items) {
      const bucket = (byCategory[item.category] ??= { active: 0, totalRecurrences: 0 });
      if (!item.resolved) bucket.active++;
      bucket.totalRecurrences += item.recurrenceCount;
    }

    return c.json({ items, byCategory });
  });

  app.post("/", async (c) => {
    const body = (await c.req.json()) as {
      originalText: string;
      category: ErrorCategory;
      correction: string;
      explanationVi: string;
      context?: string;
      skill?: string;
      severity?: "low" | "medium" | "high";
    };
    const entry = await userRepo.addOrIncrementError({
      originalText: body.originalText,
      category: body.category ?? "other",
      correction: body.correction,
      explanationVi: body.explanationVi,
      context: body.context ?? "Thêm thủ công",
      skill: body.skill ?? "general",
      severity: body.severity ?? "medium",
    });
    return c.json({ item: entry });
  });

  app.post("/:id/review", async (c) => {
    const body = (await c.req.json()) as { success: boolean };
    const updated = await userRepo.reviewErrorEntry(c.req.param("id"), Boolean(body.success));
    if (!updated) return c.json({ error: "Không tìm thấy lỗi." }, 404);
    return c.json({ item: updated });
  });

  app.patch("/:id/resolved", async (c) => {
    const body = (await c.req.json()) as { resolved: boolean };
    const updated = await userRepo.setErrorResolved(c.req.param("id"), Boolean(body.resolved));
    if (!updated) return c.json({ error: "Không tìm thấy lỗi." }, 404);
    return c.json({ item: updated });
  });

  app.get("/remediation-drill", async (c) => {
    const active = await userRepo.listErrors({ resolved: false });
    const drills = active.slice(0, 6).map((err) => ({
      errorId: err.id,
      category: err.category,
      promptVi: `Sửa lại lỗi thuộc nhóm '${err.category}' (đã lặp ${err.recurrenceCount} lần):`,
      faultyText: err.originalText,
      expectedCorrection: err.correction,
      explanationVi: err.explanationVi,
    }));
    return c.json({ drills });
  });

  return app;
}
