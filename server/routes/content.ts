import { Hono } from "hono";
import type { DatabaseSync } from "node:sqlite";
import type { ContentRepository } from "../db/contentRepository.js";

export function createContentRoutes(contentRepo: ContentRepository, ftsDb: DatabaseSync) {
  const app = new Hono();

  app.get("/counts", (c) => {
    return c.json(contentRepo.getCounts());
  });

  app.get("/search", (c) => {
    const q = c.req.query("q") ?? "";
    const skill = c.req.query("skill") ?? "all";
    if (!q.trim()) return c.json({ items: [] });
    const items = contentRepo.searchFts(ftsDb, q, skill, 40);
    return c.json({ items });
  });

  app.get("/grammar", (c) => {
    const category = c.req.query("category");
    const difficulty = c.req.query("difficulty");
    let items = contentRepo.getBank().grammar;
    if (category && category !== "all") items = items.filter((i) => i.category === category);
    if (difficulty && difficulty !== "all") items = items.filter((i) => i.difficulty === difficulty);
    return c.json({
      total: items.length,
      items: items.map((i) => ({
        id: i.id,
        title: i.title,
        category: i.category,
        topic: i.topic,
        difficulty: i.difficulty,
        estimatedMinutes: i.estimatedMinutes,
        objectives: i.objectives,
      })),
    });
  });

  app.get("/grammar/:id", (c) => {
    const item = contentRepo.getById("grammar", c.req.param("id"));
    if (!item) return c.json({ error: "Không tìm thấy bài học ngữ pháp." }, 404);
    return c.json(item);
  });

  app.get("/vocabulary", (c) => {
    const topic = c.req.query("topic");
    const register = c.req.query("register");
    const difficulty = c.req.query("difficulty");
    const q = c.req.query("q")?.trim().toLowerCase();
    const page = Math.max(1, Number(c.req.query("page") ?? 1));
    const limit = Math.min(100, Math.max(10, Number(c.req.query("limit") ?? 40)));

    let items = contentRepo.getBank().vocabulary;
    if (topic && topic !== "all") items = items.filter((i) => i.topic === topic);
    if (register && register !== "all") items = items.filter((i) => i.register === register);
    if (difficulty && difficulty !== "all") items = items.filter((i) => i.difficulty === difficulty);
    if (q) {
      items = items.filter(
        (i) =>
          i.word.toLowerCase().includes(q) ||
          i.viMeaning.toLowerCase().includes(q) ||
          i.collocations.some((col) => col.toLowerCase().includes(q)),
      );
    }

    const total = items.length;
    const offset = (page - 1) * limit;
    return c.json({
      total,
      page,
      limit,
      items: items.slice(offset, offset + limit),
    });
  });

  app.get("/writing-task-1", (c) => {
    const chartType = c.req.query("chartType");
    const difficulty = c.req.query("difficulty");
    let items = contentRepo.getBank().writingTask1;
    if (chartType && chartType !== "all") items = items.filter((i) => i.chartType === chartType);
    if (difficulty && difficulty !== "all") items = items.filter((i) => i.difficulty === difficulty);
    return c.json({
      total: items.length,
      items: items.map((i) => ({
        id: i.id,
        title: i.title,
        chartType: i.chartType,
        topic: i.topic,
        difficulty: i.difficulty,
        promptEn: i.promptEn,
        provenance: i.provenance,
      })),
    });
  });

  app.get("/writing-task-1/:id", (c) => {
    const item = contentRepo.getById("writing_task_1", c.req.param("id"));
    if (!item) return c.json({ error: "Không tìm thấy đề Task 1." }, 404);
    return c.json(item);
  });

  app.get("/writing-task-2", (c) => {
    const questionType = c.req.query("questionType");
    const topic = c.req.query("topic");
    const difficulty = c.req.query("difficulty");
    let items = contentRepo.getBank().writingTask2;
    if (questionType && questionType !== "all") items = items.filter((i) => i.questionType === questionType);
    if (topic && topic !== "all") items = items.filter((i) => i.topic === topic);
    if (difficulty && difficulty !== "all") items = items.filter((i) => i.difficulty === difficulty);
    return c.json({
      total: items.length,
      items: items.map((i) => ({
        id: i.id,
        title: i.title,
        questionType: i.questionType,
        topic: i.topic,
        difficulty: i.difficulty,
        promptEn: i.promptEn,
        provenance: i.provenance,
      })),
    });
  });

  app.get("/writing-task-2/:id", (c) => {
    const id = c.req.param("id");
    const item = contentRepo.getById("writing_task_2", id);
    if (!item) return c.json({ error: "Không tìm thấy đề Task 2." }, 404);
    const ideaMap = contentRepo.getIdeaMapByTask2Id(id);
    return c.json({ ...(item as Record<string, unknown>), ideaMap });
  });

  app.get("/writing-lab", (c) => {
    const category = c.req.query("category") ?? "all";
    let items = contentRepo.getBank().writingLab;
    if (category !== "all") items = items.filter((i) => i.category === category);
    return c.json({ total: items.length, items });
  });

  app.get("/reading-skills", (c) => {
    return c.json({ items: contentRepo.getBank().readingSkillDrills });
  });

  app.get("/speaking/visual", (c) => {
    const theme = c.req.query("theme") ?? "all";
    const page = Math.max(1, Number(c.req.query("page") ?? 1));
    const limit = Math.min(50, Math.max(10, Number(c.req.query("limit") ?? 24)));
    let items = contentRepo.getBank().speakingVisuals;
    if (theme !== "all") items = items.filter((i) => i.theme === theme);
    const offset = (page - 1) * limit;
    return c.json({ total: items.length, page, limit, items: items.slice(offset, offset + limit) });
  });

  app.get("/visuals/grammar", (c) => {
    const lessonId = c.req.query("lessonId");
    let items = contentRepo.getBank().grammarVisuals;
    if (lessonId) items = items.filter((i) => i.grammarLessonId === lessonId);
    return c.json({ total: items.length, items });
  });

  app.get("/visuals/pronunciation", (c) => {
    const lessonId = c.req.query("lessonId");
    let items = contentRepo.getBank().pronunciationVisuals;
    if (lessonId) items = items.filter((i) => i.lessonId === lessonId);
    return c.json({ total: items.length, items });
  });

  app.get("/visuals/vocab", (c) => {
    const vocabId = c.req.query("vocabId");
    const items = contentRepo.getBank().vocabVisuals;
    if (vocabId) return c.json({ item: items.find((i) => i.vocabId === vocabId) ?? null });
    return c.json({ total: items.length, items: items.slice(0, 60) });
  });

  app.get("/visuals/topics", (c) => {
    const topicId = c.req.query("topicId");
    const topicSlug = c.req.query("topic");
    let items = contentRepo.getBank().topicVisuals;
    if (topicId) items = items.filter((i) => i.topicId === topicId);
    if (topicSlug) items = items.filter((i) => i.topic === topicSlug);
    return c.json({ total: items.length, items });
  });

  app.get("/reading", (c) => {
    const difficulty = c.req.query("difficulty");
    const qType = c.req.query("questionType");
    let passages = contentRepo.getBank().readingPassages;
    if (difficulty && difficulty !== "all") passages = passages.filter((p) => p.difficulty === difficulty);
    if (qType && qType !== "all") {
      passages = passages.filter((p) => p.questions.some((q) => q.type === qType));
    }
    return c.json({
      total: passages.length,
      tests: contentRepo.getBank().readingTests,
      items: passages.map((p) => ({
        id: p.id,
        title: p.title,
        subtitle: p.subtitle,
        topic: p.topic,
        difficulty: p.difficulty,
        questionCount: p.questions.length,
        questionTypes: [...new Set(p.questions.map((q) => q.type))],
        recommendedMinutes: p.recommendedMinutes,
        provenance: p.provenance,
      })),
    });
  });

  app.get("/reading/:id", (c) => {
    const id = c.req.param("id");
    const test = contentRepo.getById("reading_test", id) as
      | { id: string; title: string; difficulty: string; passageIds: [string, string, string]; totalQuestions: number; durationMinutes: number }
      | null;
    if (test) {
      const passages = test.passageIds
        .map((pid) => contentRepo.getById("reading", pid))
        .filter(Boolean);
      return c.json({ kind: "full_test", test, passages });
    }
    const passage = contentRepo.getById("reading", id);
    if (!passage) return c.json({ error: "Không tìm thấy bài đọc." }, 404);
    return c.json({ kind: "passage", passage });
  });

  app.get("/speaking/part-1", (c) => {
    return c.json({ items: contentRepo.getBank().speakingPart1 });
  });

  app.get("/speaking/part-2", (c) => {
    const category = c.req.query("category");
    let items = contentRepo.getBank().speakingPart2;
    if (category && category !== "all") items = items.filter((i) => i.category === category);
    return c.json({ items });
  });

  app.get("/speaking/part-3", (c) => {
    const level = c.req.query("level");
    const topic = c.req.query("topic");
    let items = contentRepo.getBank().speakingPart3;
    if (level && level !== "all") items = items.filter((i) => i.abstractionLevel === level);
    if (topic && topic !== "all") items = items.filter((i) => i.topic === topic);
    return c.json({ items });
  });

  app.get("/pronunciation", (c) => {
    return c.json({ items: contentRepo.getBank().pronunciation });
  });

  app.get("/topics", (c) => {
    const groupType = c.req.query("groupType");
    let items = contentRepo.getBank().topics;
    if (groupType && groupType !== "all") items = items.filter((i) => i.groupType === groupType);
    return c.json({ items });
  });

  app.get("/topics/:id", (c) => {
    const item = contentRepo.getById("topics", c.req.param("id"));
    if (!item) return c.json({ error: "Không tìm thấy chủ đề." }, 404);
    return c.json(item);
  });

  app.get("/exercises", (c) => {
    const targetSkill = c.req.query("targetSkill");
    const difficulty = c.req.query("difficulty");
    const limit = Math.min(100, Math.max(10, Number(c.req.query("limit") ?? 40)));
    const page = Math.max(1, Number(c.req.query("page") ?? 1));
    let items = contentRepo.getBank().exercises;
    if (targetSkill && targetSkill !== "all") items = items.filter((i) => i.targetSkill === targetSkill);
    if (difficulty && difficulty !== "all") items = items.filter((i) => i.difficulty === difficulty);
    const total = items.length;
    const offset = (page - 1) * limit;
    return c.json({ total, page, limit, items: items.slice(offset, offset + limit) });
  });

  return app;
}
