import { Hono } from "hono";
import type { DiscoverySearchEntry } from "../../shared/schemas/discovery.js";
import type { PlaybookMasterIndex } from "../../shared/schemas/playbook.js";
import {
  expandSearchQuery,
  normalizeSearchText,
  scoreTextMatch,
  stripVietnameseDiacritics,
} from "../../shared/utils/vietnameseSearch.js";
import type { ContentStore } from "../db/contentStore.js";
import type { DbAdapter } from "../db/types.js";
import type { DiscoveryAssetLoader } from "./discovery.js";
import type { PlaybookAssetLoader } from "./playbook.js";

export function createContentRoutes(
  contentRepo: ContentStore,
  playbookLoader?: PlaybookAssetLoader,
  discoveryLoader?: DiscoveryAssetLoader,
  db?: DbAdapter,
) {
  const app = new Hono();

  app.get("/counts", async (c) => {
    return c.json(await contentRepo.getCounts());
  });

  app.get("/search", async (c) => {
    const q = c.req.query("q") ?? "";
    const skill = c.req.query("skill") ?? "all";
    if (!q.trim()) return c.json({ items: [] });

    const intent = expandSearchQuery(q);
    const items: Array<{
      id: string;
      skill: string;
      topic: string;
      difficulty: string;
      title: string;
      snippet: string;
      route?: string;
      score?: number;
      packFile?: string;
      hasSubtitles?: boolean;
    }> = [];

    const coreSkip = new Set(["playbook", "story", "serial", "video", "discover_world", "what_if", "phrase", "collection", "saved"]);
    if (!coreSkip.has(skill)) {
      const coreHits = await contentRepo.search(q, skill, 25);
      // Fallback with expanded ASCII/English/Vietnamese terms when direct FTS hits few items
      if (coreHits.length < 5 && intent.expandedTerms.length > 0) {
        const singleWords = [
          ...new Set(
            intent.expandedTerms
              .flatMap((t) => t.split(/\s+/))
              .filter((w) => w.length >= 3),
          ),
        ].slice(0, 4);
        const altQuery = singleWords.join(" OR ");
        let altHits: typeof coreHits = [];
        try {
          if (altQuery) altHits = await contentRepo.search(altQuery, skill, 20);
        } catch {
          altHits = [];
        }
        const seen = new Set(coreHits.map((h) => `${h.skill}:${h.id}`));
        for (const h of altHits) {
          if (!seen.has(`${h.skill}:${h.id}`)) {
            seen.add(`${h.skill}:${h.id}`);
            coreHits.push(h);
          }
        }
      }
      for (const h of coreHits.slice(0, 20)) {
        items.push({ ...h, score: 6 });
      }
    }

    if ((skill === "all" || skill === "playbook") && playbookLoader) {
      const [pbIndexRaw, storiesRaw, sentencesRaw] = await Promise.all([
        playbookLoader("index.json").catch(() => null),
        playbookLoader("personal-stories/batch-01.json").catch(() => null),
        playbookLoader("sentence-bank/batch-01.json").catch(() => null),
      ]);
      const pbIndex = pbIndexRaw as PlaybookMasterIndex | null;
      if (pbIndex) {
        for (const t of pbIndex.templateSummaries) {
          const hay = normalizeSearchText(
            `${t.groupTitleVi} ${t.groupKey} ${t.skill} cap ${t.level} ${t.levelLabelVi}`,
          );
          const sc = scoreTextMatch(hay, intent, { type: "playbook" });
          if (sc > 0) {
            items.push({
              id: t.id,
              skill: "playbook",
              topic: t.groupKey,
              difficulty: `Cấp ${t.level}`,
              title: `[Playbook] ${t.groupTitleVi} (${t.levelLabelVi})`,
              snippet: `Bộ khung ${t.skill} | ${t.isRecommendedDefault ? "Khung mặc định khuyên dùng" : t.levelLabelVi}`,
              route: `/playbook/writing?group=${t.groupKey}`,
              score: sc + 2,
            });
          }
        }
      }
      if (Array.isArray(storiesRaw)) {
        for (const st of storiesRaw as Array<{ id: string; titleVi: string; category: string; summaryVi: string }>) {
          const hay = normalizeSearchText(`${st.titleVi} ${st.category} ${st.summaryVi} story`);
          const sc = scoreTextMatch(hay, intent, { type: "playbook" });
          if (sc > 0) {
            items.push({
              id: st.id,
              skill: "playbook",
              topic: st.category,
              difficulty: "Speaking P2",
              title: `[Story Bank] ${st.titleVi}`,
              snippet: st.summaryVi,
              route: "/playbook/stories",
              score: sc + 3,
            });
          }
        }
      }
      if (Array.isArray(sentencesRaw)) {
        for (const sb of sentencesRaw as Array<{ id: string; category: string; patternEn: string; meaningVi: string }>) {
          const hay = normalizeSearchText(`${sb.category} ${sb.patternEn} ${sb.meaningVi} sentence`);
          const sc = scoreTextMatch(hay, intent, { type: "phrase" });
          if (sc > 0) {
            items.push({
              id: sb.id,
              skill: "playbook",
              topic: sb.category,
              difficulty: "Sentence Bank",
              title: `[Mẫu câu] ${sb.patternEn}`,
              snippet: sb.meaningVi,
              route: "/playbook/banks",
              score: sc + 2,
            });
          }
        }
      }
    }

    const discoveryKinds = new Set([
      "all",
      "video",
      "story",
      "serial",
      "discover_world",
      "what_if",
      "phrase",
      "collection",
      "saved",
    ]);

    if (discoveryKinds.has(skill) && discoveryLoader) {
      const [searchIdxRaw, stateRows, bookmarkRows] = await Promise.all([
        discoveryLoader("search-index.json").catch(() => null),
        db
          ? db
              .queryAll<{ item_key: string; consume_status: string; saved: number }>(
                "SELECT item_key, consume_status, saved FROM discovery_item_states",
              )
              .catch(() => [])
          : Promise.resolve([]),
        db && skill === "saved"
          ? db.queryAll<{ id: string; item_id: string; skill: string; title: string; route: string }>(
              "SELECT id, item_id, skill, title, route FROM bookmarks ORDER BY created_at DESC LIMIT 30",
            ).catch(() => [])
          : Promise.resolve([]),
      ]);

      const stateMap = new Map(stateRows.map((r) => [r.item_key, r]));
      if (Array.isArray(searchIdxRaw)) {
        const entries = searchIdxRaw as DiscoverySearchEntry[];
        for (const entry of entries) {
          const st = stateMap.get(entry.key);
          const isSaved = Number(st?.saved ?? 0) === 1;
          const isUnseen = !st || st.consume_status === "unseen";

          if (skill === "saved" && !isSaved) continue;
          if (skill !== "all" && skill !== "saved" && entry.kind !== skill) continue;

          const hay = entry.searchTextNormalized || stripVietnameseDiacritics(`${entry.title} ${entry.subtitleVi} ${entry.topic}`);
          const sc = scoreTextMatch(hay, intent, {
            type: entry.kind,
            difficulty: entry.level,
            isUnseen,
          });
          if (sc > 0) {
            items.push({
              id: entry.id,
              skill: entry.kind,
              topic: entry.topic,
              difficulty: entry.level,
              title: entry.title,
              snippet: entry.subtitleVi || entry.topic,
              route: entry.route,
              score: sc + (isSaved ? 2 : 0),
              packFile: entry.packFile,
              hasSubtitles: entry.hasSubtitles,
            });
          }
        }
      }

      for (const bm of bookmarkRows) {
        const hay = normalizeSearchText(`${bm.title} ${bm.skill} ${bm.item_id}`);
        if (scoreTextMatch(hay, intent) > 0) {
          items.push({
            id: bm.item_id,
            skill: bm.skill,
            topic: "bookmark",
            difficulty: "Đã lưu",
            title: `[Đã lưu] ${bm.title}`,
            snippet: bm.route,
            route: bm.route,
            score: 8,
          });
        }
      }
    }

    items.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    return c.json({
      items: items.slice(0, 50),
      intent: {
        filterUnreadOnly: intent.filterUnreadOnly,
        preferredTypes: intent.preferredTypes,
      },
    });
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
