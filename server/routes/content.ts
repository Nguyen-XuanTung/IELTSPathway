import { Hono } from "hono";
import type { ContentStore } from "../db/contentStore.js";

export function createContentRoutes(contentRepo: ContentStore) {
  const app = new Hono();

  app.get("/counts", async (c) => {
    return c.json(await contentRepo.getCounts());
  });

  app.get("/search", async (c) => {
    const q = c.req.query("q") ?? "";
    const skill = c.req.query("skill") ?? "all";
    if (!q.trim()) return c.json({ items: [] });
    const items = await contentRepo.search(q, skill, 40);
    return c.json({ items });
  });

  app.get("/grammar", async (c) => {
    const category = c.req.query("category");
    const difficulty = c.req.query("difficulty");
    let items = await contentRepo.getGrammarSummaries();
    if (category && category !== "all") items = items.filter((i) => i.category === category);
    if (difficulty && difficulty !== "all") items = items.filter((i) => i.difficulty === difficulty);
    return c.json({
      total: items.length,
      items,
    });
  });

  app.get("/grammar/:id", async (c) => {
    const item = await contentRepo.getById("grammar", c.req.param("id"));
    if (!item) return c.json({ error: "Không tìm thấy bài học ngữ pháp." }, 404);
    return c.json(item);
  });

  app.get("/vocabulary", async (c) => {
    const topic = c.req.query("topic");
    const register = c.req.query("register");
    const difficulty = c.req.query("difficulty");
    const q = c.req.query("q");
    const page = Math.max(1, Number(c.req.query("page") ?? 1));
    const limit = Math.min(100, Math.max(10, Number(c.req.query("limit") ?? 40)));

    const { total, items } = await contentRepo.queryVocabulary({
      topic,
      register,
      difficulty,
      q,
      page,
      limit,
    });
    return c.json({
      total,
      page,
      limit,
      items,
    });
  });

  app.get("/writing-task-1", async (c) => {
    const chartType = c.req.query("chartType");
    const difficulty = c.req.query("difficulty");
    let items = await contentRepo.getWritingTask1Summaries();
    if (chartType && chartType !== "all") items = items.filter((i) => i.chartType === chartType);
    if (difficulty && difficulty !== "all") items = items.filter((i) => i.difficulty === difficulty);
    return c.json({
      total: items.length,
      items,
    });
  });

  app.get("/writing-task-1/:id", async (c) => {
    const item = await contentRepo.getById("writing_task_1", c.req.param("id"));
    if (!item) return c.json({ error: "Không tìm thấy đề Task 1." }, 404);
    return c.json(item);
  });

  app.get("/writing-task-2", async (c) => {
    const questionType = c.req.query("questionType");
    const topic = c.req.query("topic");
    const difficulty = c.req.query("difficulty");
    let items = await contentRepo.getWritingTask2Summaries();
    if (questionType && questionType !== "all") items = items.filter((i) => i.questionType === questionType);
    if (topic && topic !== "all") items = items.filter((i) => i.topic === topic);
    if (difficulty && difficulty !== "all") items = items.filter((i) => i.difficulty === difficulty);
    return c.json({
      total: items.length,
      items,
    });
  });

  app.get("/writing-task-2/:id", async (c) => {
    const id = c.req.param("id");
    const item = await contentRepo.getById("writing_task_2", id);
    if (!item) return c.json({ error: "Không tìm thấy đề Task 2." }, 404);
    const ideaMap = await contentRepo.getIdeaMapByTask2Id(id);
    return c.json({ ...(item as Record<string, unknown>), ideaMap });
  });

  app.get("/writing-lab", async (c) => {
    const category = c.req.query("category") ?? "all";
    let items = await contentRepo.getCollection("writingLab");
    if (category !== "all") items = items.filter((i) => i.category === category);
    return c.json({ total: items.length, items });
  });

  app.get("/reading-skills", async (c) => {
    return c.json({ items: await contentRepo.getCollection("readingSkillDrills") });
  });

  app.get("/speaking/visual", async (c) => {
    const theme = c.req.query("theme") ?? "all";
    const page = Math.max(1, Number(c.req.query("page") ?? 1));
    const limit = Math.min(50, Math.max(10, Number(c.req.query("limit") ?? 24)));
    const { total, items } = await contentRepo.querySpeakingVisuals({ theme, page, limit });
    return c.json({ total, page, limit, items });
  });

  app.get("/visuals/grammar", async (c) => {
    const lessonId = c.req.query("lessonId");
    let items = await contentRepo.getCollection("grammarVisuals");
    if (lessonId) items = items.filter((i) => i.grammarLessonId === lessonId);
    return c.json({ total: items.length, items });
  });

  app.get("/visuals/pronunciation", async (c) => {
    const lessonId = c.req.query("lessonId");
    let items = await contentRepo.getCollection("pronunciationVisuals");
    if (lessonId) items = items.filter((i) => i.lessonId === lessonId);
    return c.json({ total: items.length, items });
  });

  app.get("/visuals/vocab", async (c) => {
    const vocabId = c.req.query("vocabId");
    if (vocabId) {
      return c.json({ item: await contentRepo.getVocabVisualByVocabId(vocabId) });
    }
    const [counts, items] = await Promise.all([
      contentRepo.getCounts(),
      contentRepo.getFirstItems("vocabVisuals", { limit: 60 }),
    ]);
    return c.json({ total: counts.vocabVisuals ?? items.length, items });
  });

  app.get("/visuals/topics", async (c) => {
    const topicId = c.req.query("topicId");
    const topicSlug = c.req.query("topic");
    let items = await contentRepo.getCollection("topicVisuals");
    if (topicId) items = items.filter((i) => i.topicId === topicId);
    if (topicSlug) items = items.filter((i) => i.topic === topicSlug);
    return c.json({ total: items.length, items });
  });

  app.get("/reading", async (c) => {
    const difficulty = c.req.query("difficulty");
    const qType = c.req.query("questionType");
    const [allPassages, readingTests] = await Promise.all([
      contentRepo.getReadingPassageSummaries(),
      contentRepo.getCollection("readingTests"),
    ]);
    let passages = allPassages;
    if (difficulty && difficulty !== "all") passages = passages.filter((p) => p.difficulty === difficulty);
    if (qType && qType !== "all") {
      passages = passages.filter((p) => p.questionTypes.includes(qType));
    }
    return c.json({
      total: passages.length,
      tests: readingTests,
      items: passages,
    });
  });

  app.get("/reading/:id", async (c) => {
    const id = c.req.param("id");
    const test = (await contentRepo.getById("reading_test", id)) as
      | { id: string; title: string; difficulty: string; passageIds: [string, string, string]; totalQuestions: number; durationMinutes: number }
      | null;
    if (test) {
      const passages = (
        await Promise.all(test.passageIds.map((pid) => contentRepo.getById("reading", pid)))
      ).filter(Boolean);
      return c.json({ kind: "full_test", test, passages });
    }
    const passage = await contentRepo.getById("reading", id);
    if (!passage) return c.json({ error: "Không tìm thấy bài đọc." }, 404);
    return c.json({ kind: "passage", passage });
  });

  app.get("/speaking/part-1", async (c) => {
    return c.json({ items: await contentRepo.getCollection("speakingPart1") });
  });

  app.get("/speaking/part-2", async (c) => {
    const category = c.req.query("category");
    let items = await contentRepo.getCollection("speakingPart2");
    if (category && category !== "all") items = items.filter((i) => i.category === category);
    return c.json({ items });
  });

  app.get("/speaking/part-3", async (c) => {
    const level = c.req.query("level");
    const topic = c.req.query("topic");
    let items = await contentRepo.getCollection("speakingPart3");
    if (level && level !== "all") items = items.filter((i) => i.abstractionLevel === level);
    if (topic && topic !== "all") items = items.filter((i) => i.topic === topic);
    return c.json({ items });
  });

  app.get("/pronunciation", async (c) => {
    return c.json({ items: await contentRepo.getCollection("pronunciation") });
  });

  app.get("/topics", async (c) => {
    const groupType = c.req.query("groupType");
    let items = await contentRepo.getCollection("topics");
    if (groupType && groupType !== "all") items = items.filter((i) => i.groupType === groupType);
    return c.json({ items });
  });

  app.get("/topics/:id", async (c) => {
    const item = await contentRepo.getById("topics", c.req.param("id"));
    if (!item) return c.json({ error: "Không tìm thấy chủ đề." }, 404);
    return c.json(item);
  });

  app.get("/exercises", async (c) => {
    const targetSkill = c.req.query("targetSkill");
    const difficulty = c.req.query("difficulty");
    const limit = Math.min(100, Math.max(10, Number(c.req.query("limit") ?? 40)));
    const page = Math.max(1, Number(c.req.query("page") ?? 1));
    const { total, items } = await contentRepo.queryExercises({
      targetSkill,
      difficulty,
      page,
      limit,
    });
    return c.json({ total, page, limit, items });
  });

  return app;
}
