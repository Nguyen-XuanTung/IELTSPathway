import fs from "node:fs";
import path from "node:path";
import type {
  ContextualPhraseEntry,
  DiscoveryCatalogSummary,
  DiscoveryMasterIndex,
  DiscoverySearchEntry,
  DiscoveryStory,
  DiscoveryVideo,
  DiscoveryVisualAsset,
  KnowledgeArticle,
  MeaningExerciseItem,
  NarrowCollection,
  RetellDiscussItem,
  SerialStory,
  ShadowingDrillItem,
} from "../shared/schemas/discovery.js";
import { normalizeSearchText } from "../shared/utils/vietnameseSearch.js";

const ROOT = path.resolve("content/discovery");

function listBatchFiles(subDir: string): string[] {
  const dir = path.join(ROOT, subDir);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json") && f !== "manifest.json" && f !== "index.json")
    .sort()
    .map((f) => `${subDir}/${f}`);
}

function readJsonArray<T>(relPath: string): T[] {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return [];
  const raw = JSON.parse(fs.readFileSync(full, "utf-8")) as unknown;
  return Array.isArray(raw) ? (raw as T[]) : [];
}

function main() {
  fs.mkdirSync(ROOT, { recursive: true });

  const videoFiles = listBatchFiles("videos");
  const storyFiles = listBatchFiles("stories");
  const serialFiles = listBatchFiles("serials");
  const worldFiles = listBatchFiles("world");
  const whatIfFiles = listBatchFiles("what-if");
  const phraseFiles = listBatchFiles("phrases");
  const shadowingFiles = listBatchFiles("shadowing");
  const retellFiles = listBatchFiles("retell");
  const exerciseFiles = listBatchFiles("exercises");

  const visualsPath = path.join(ROOT, "visuals/manifest.json");
  const visuals: DiscoveryVisualAsset[] = fs.existsSync(visualsPath)
    ? (JSON.parse(fs.readFileSync(visualsPath, "utf-8")) as DiscoveryVisualAsset[])
    : [];

  const collectionsPath = path.join(ROOT, "collections.json");
  const narrowCollections: NarrowCollection[] = fs.existsSync(collectionsPath)
    ? (JSON.parse(fs.readFileSync(collectionsPath, "utf-8")) as NarrowCollection[])
    : [];

  const summaries: DiscoveryCatalogSummary[] = [];
  const searchEntries: DiscoverySearchEntry[] = [];

  let videoCount = 0;
  for (const rel of videoFiles) {
    const arr = readJsonArray<DiscoveryVideo>(rel);
    for (const v of arr) {
      videoCount++;
      const hasSubtitles =
        v.captionAvailability === "english_manual" ||
        v.captionAvailability === "english_auto" ||
        v.captionAvailability === "vietnamese_manual";
      summaries.push({
        key: `video:${v.id}`,
        id: v.id,
        kind: "video",
        title: v.title,
        subtitleVi: `${v.channel} | ${v.durationLabel} | ${v.summaryVi}`,
        topic: v.topic,
        genreOrDomain: v.categoryKey,
        level: v.estimatedDifficulty,
        estimatedMinutes: Math.max(1, Math.round(v.durationMinutes)),
        packFile: rel,
        extra: {
          videoId: v.videoId,
          channel: v.channel,
          durationLabel: v.durationLabel,
          accent: v.accent,
          speechRate: v.speechRate,
          captionAvailability: v.captionAvailability,
          hasSubtitles,
        },
      });
      searchEntries.push({
        key: `video:${v.id}`,
        kind: "video",
        id: v.id,
        title: v.title,
        subtitleVi: `${v.channel} | ${v.captionSourceNoteVi}`,
        topic: v.topic,
        level: v.estimatedDifficulty,
        hasSubtitles,
        route: `/discover/video/${v.id}`,
        packFile: rel,
        searchTextNormalized: normalizeSearchText(
          `video ${v.title} ${v.channel} ${v.topic} ${v.categoryKey} ${v.summaryEn} ${v.summaryVi} ${v.usefulChunks.map((c) => c.chunkEn).join(" ")}`,
        ),
      });
    }
  }

  let storiesUnique = 0;
  let storyGradedEditions = 0;
  for (const rel of storyFiles) {
    const arr = readJsonArray<DiscoveryStory>(rel);
    for (const s of arr) {
      storiesUnique++;
      storyGradedEditions += s.editions.length;
      const firstEd = s.editions[0];
      summaries.push({
        key: `story:${s.id}`,
        id: s.id,
        kind: "story",
        title: s.title,
        subtitleVi: s.summaryVi,
        topic: s.topicTags.join(", "),
        genreOrDomain: s.genre,
        level: s.primaryLevel,
        estimatedMinutes: firstEd?.estimatedMinutes ?? 3,
        packFile: rel,
        visualId: s.coverVisualId,
        extra: {
          genre: s.genre,
          editionsCount: s.editions.length,
          levels: s.editions.map((e) => e.level),
          wordCount: firstEd?.wordCount ?? 0,
        },
      });
      searchEntries.push({
        key: `story:${s.id}`,
        kind: "story",
        id: s.id,
        title: s.title,
        subtitleVi: s.summaryVi,
        topic: s.genre,
        level: s.primaryLevel,
        hasGradedEditions: s.editions.length > 1,
        route: `/discover/story/${s.id}`,
        packFile: rel,
        searchTextNormalized: normalizeSearchText(
          `story truyen ${s.title} ${s.genre} ${s.topicTags.join(" ")} ${s.summaryEn} ${s.summaryVi} ${s.targetChunks.join(" ")} ${s.primaryLevel}`,
        ),
      });
    }
  }

  let serialCount = 0;
  let serialChapterCount = 0;
  for (const rel of serialFiles) {
    const arr = readJsonArray<SerialStory>(rel);
    for (const sr of arr) {
      serialCount++;
      serialChapterCount += sr.chapters.length;
      summaries.push({
        key: `serial:${sr.seriesId}`,
        id: sr.seriesId,
        kind: "serial",
        title: sr.title,
        subtitleVi: sr.premiseVi,
        topic: sr.genre,
        genreOrDomain: sr.genre,
        level: sr.primaryLevel,
        estimatedMinutes: sr.chapters.reduce((sum, ch) => sum + ch.estimatedMinutes, 0),
        packFile: rel,
        visualId: sr.coverVisualId,
        extra: {
          chaptersCount: sr.chapters.length,
          genre: sr.genre,
        },
      });
      searchEntries.push({
        key: `serial:${sr.seriesId}`,
        kind: "serial",
        id: sr.seriesId,
        title: `${sr.title} (${sr.chapters.length} chương)`,
        subtitleVi: sr.premiseVi,
        topic: sr.genre,
        level: sr.primaryLevel,
        route: `/discover/serial/${sr.seriesId}/1`,
        packFile: rel,
        searchTextNormalized: normalizeSearchText(
          `serial truyen dai nhieu chuong ${sr.title} ${sr.genre} ${sr.premiseEn} ${sr.premiseVi} ${sr.storyBible.targetVocabulary.join(" ")}`,
        ),
      });
    }
  }

  let worldCount = 0;
  for (const rel of worldFiles) {
    const arr = readJsonArray<KnowledgeArticle>(rel);
    for (const a of arr) {
      worldCount++;
      summaries.push({
        key: `world:${a.id}`,
        id: a.id,
        kind: "discover_world",
        title: a.title,
        subtitleVi: a.questionHookVi,
        topic: a.domain,
        genreOrDomain: a.domain,
        level: a.level,
        estimatedMinutes: a.estimatedMinutes,
        packFile: rel,
        visualId: a.visualId,
        extra: { domain: a.domain },
      });
      searchEntries.push({
        key: `world:${a.id}`,
        kind: "discover_world",
        id: a.id,
        title: a.title,
        subtitleVi: a.questionHookVi,
        topic: a.domain,
        level: a.level,
        route: `/discover/world/${a.id}`,
        packFile: rel,
        searchTextNormalized: normalizeSearchText(
          `discover world kien thuc khoa hoc ${a.title} ${a.domain} ${a.questionHookEn} ${a.questionHookVi}`,
        ),
      });
    }
  }

  let whatIfCount = 0;
  for (const rel of whatIfFiles) {
    const arr = readJsonArray<KnowledgeArticle>(rel);
    for (const a of arr) {
      whatIfCount++;
      summaries.push({
        key: `whatif:${a.id}`,
        id: a.id,
        kind: "what_if",
        title: a.title,
        subtitleVi: a.questionHookVi,
        topic: a.domain,
        genreOrDomain: a.domain,
        level: a.level,
        estimatedMinutes: a.estimatedMinutes,
        packFile: rel,
        visualId: a.visualId,
        extra: { domain: a.domain, isThoughtExperiment: a.isThoughtExperiment },
      });
      searchEntries.push({
        key: `whatif:${a.id}`,
        kind: "what_if",
        id: a.id,
        title: a.title,
        subtitleVi: a.questionHookVi,
        topic: a.domain,
        level: a.level,
        route: `/discover/what-if/${a.id}`,
        packFile: rel,
        searchTextNormalized: normalizeSearchText(
          `what if gia dinh khoa hoc ${a.title} ${a.domain} ${a.questionHookEn} ${a.questionHookVi}`,
        ),
      });
    }
  }

  let phraseCount = 0;
  for (const rel of phraseFiles) {
    const arr = readJsonArray<ContextualPhraseEntry>(rel);
    for (const p of arr) {
      phraseCount++;
      searchEntries.push({
        key: `phrase:${p.id}`,
        kind: "phrase",
        id: p.id,
        title: p.headwordOrChunkEn,
        subtitleVi: `${p.meaningInContextVi} | ${p.originalSentenceEn}`,
        topic: p.category,
        level: p.level,
        route: `/discover/phrases?q=${encodeURIComponent(p.headwordOrChunkEn)}`,
        packFile: rel,
        searchTextNormalized: normalizeSearchText(
          `phrase cum tu ${p.headwordOrChunkEn} ${p.category} ${p.topic} ${p.meaningInContextVi} ${p.originalSentenceEn} ${p.collocations.join(" ")}`,
        ),
      });
    }
  }

  for (const c of narrowCollections) {
    searchEntries.push({
      key: `collection:${c.id}`,
      kind: "collection",
      id: c.id,
      title: `${c.titleEn} (${c.titleVi})`,
      subtitleVi: c.themeDescriptionVi,
      topic: c.playbookTopicKey,
      level: "developing",
      route: `/discover/collections?slug=${c.slug}`,
      searchTextNormalized: normalizeSearchText(
        `collection narrow reading ${c.titleEn} ${c.titleVi} ${c.themeDescriptionVi} ${c.targetChunks.join(" ")}`,
      ),
    });
  }

  let shadowingCount = 0;
  for (const rel of shadowingFiles) {
    shadowingCount += readJsonArray<ShadowingDrillItem>(rel).length;
  }

  let retellCount = 0;
  for (const rel of retellFiles) {
    retellCount += readJsonArray<RetellDiscussItem>(rel).length;
  }

  let exerciseCount = 0;
  for (const rel of exerciseFiles) {
    exerciseCount += readJsonArray<MeaningExerciseItem>(rel).length;
  }

  const index: DiscoveryMasterIndex = {
    version: "1.0.0",
    generatedAt: new Date().toISOString(),
    counts: {
      videos: videoCount,
      storiesUnique,
      storyGradedEditions,
      serials: serialCount,
      serialChapters: serialChapterCount,
      discoverWorld: worldCount,
      whatIf: whatIfCount,
      contextualPhrases: phraseCount,
      shadowingDrills: shadowingCount,
      retellDiscussItems: retellCount,
      meaningExercises: exerciseCount,
      narrowCollections: narrowCollections.length,
      discoveryVisuals: visuals.length,
    },
    packManifest: {
      videos: videoFiles,
      stories: storyFiles,
      serials: serialFiles,
      world: worldFiles,
      whatIf: whatIfFiles,
      phrases: phraseFiles,
      shadowing: shadowingFiles,
      retell: retellFiles,
      exercises: exerciseFiles,
    },
    summaries,
    narrowCollections,
  };

  fs.writeFileSync(path.join(ROOT, "index.json"), JSON.stringify(index), "utf-8");
  fs.writeFileSync(path.join(ROOT, "search-index.json"), JSON.stringify(searchEntries), "utf-8");
  console.log("Built English Discovery index:", index.counts);
}

main();
