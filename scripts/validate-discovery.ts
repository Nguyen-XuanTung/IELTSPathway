import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import { scanObjectForSlop, textJaccardSimilarity } from "../shared/domain/antiSlop.js";
import {
  ContextualPhraseEntrySchema,
  DiscoveryMasterIndexSchema,
  DiscoveryStorySchema,
  DiscoveryVideoSchema,
  DiscoveryVisualAssetSchema,
  KnowledgeArticleSchema,
  MeaningExerciseItemSchema,
  NarrowCollectionSchema,
  RetellDiscussItemSchema,
  SerialStorySchema,
  ShadowingDrillItemSchema,
} from "../shared/schemas/discovery.js";

const ROOT = path.resolve("content/discovery");
const PUBLIC_ROOT = path.resolve("public");
const PILOT_MODE = process.argv.includes("--pilot");
const VIET_DIACRITIC_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const BANNED_DISCOVERY_PHRASES = [
  "in today's rapidly evolving world",
  "in this day and age",
  "every coin has two sides",
  "human_reviewed",
  "chắc chắn giúp bạn suy nghĩ bằng tiếng anh",
  "tăng ngay 1.0 band",
];

const errors: string[] = [];

function checkTextSafety(val: unknown, label: string): void {
  for (const v of scanObjectForSlop(val, label)) {
    if (
      v.rule === "no_title_case_heading" &&
      !VIET_DIACRITIC_REGEX.test(v.excerpt) &&
      /\.(title|altEn|captionEn|questionHookEn|premiseEn)$/.test(v.path)
    ) {
      continue;
    }
    errors.push(`[${v.path}] Anti-slop (${v.rule}): "${v.excerpt}"`);
  }
  const walk = (node: unknown, p: string) => {
    if (typeof node === "string") {
      const lower = node.toLowerCase();
      for (const bad of BANNED_DISCOVERY_PHRASES) {
        if (lower.includes(bad)) {
          errors.push(`[${p}] Prohibited claim/cliche: "${bad}"`);
        }
      }
      if (
        (p.endsWith("Vi") || p.endsWith(".viMeaning")) &&
        node.split(/\s+/).length >= 5 &&
        !VIET_DIACRITIC_REGEX.test(node)
      ) {
        errors.push(`[${p}] Vietnamese field missing diacritics: "${node.slice(0, 60)}"`);
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, i) => walk(item, `${p}[${i}]`));
      return;
    }
    if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) {
        walk(v, `${p}.${k}`);
      }
    }
  };
  walk(val, label);
}

function readBatchDir<T extends { id: string }>(
  relDir: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  seenIds: Set<string>,
): T[] {
  const dir = path.join(ROOT, relDir);
  if (!fs.existsSync(dir)) {
    if (!PILOT_MODE) errors.push(`Missing directory content/discovery/${relDir}`);
    return [];
  }
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json") && f !== "manifest.json")
    .sort();
  if (files.length === 0 && !PILOT_MODE) {
    errors.push(`No batch JSON files found in content/discovery/${relDir}`);
  }
  const valid: T[] = [];
  for (const f of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")) as unknown[];
    for (let i = 0; i < raw.length; i++) {
      const parsed = schema.safeParse(raw[i]);
      if (!parsed.success) {
        const iss = parsed.error.issues[0];
        errors.push(`[${relDir}/${f}#${i}] Schema error at ${iss?.path.join(".")}: ${iss?.message}`);
        continue;
      }
      if (seenIds.has(parsed.data.id)) {
        errors.push(`[${relDir}/${f}] Duplicate id "${parsed.data.id}"`);
        continue;
      }
      seenIds.add(parsed.data.id);
      checkTextSafety(parsed.data, `${relDir}/${f}:${parsed.data.id}`);
      valid.push(parsed.data);
    }
  }
  return valid;
}

function main() {
  if (!fs.existsSync(ROOT)) {
    console.error("Missing content/discovery directory.");
    process.exit(1);
  }

  const seenIds = new Set<string>();

  // 1. Validate Visuals Manifest and SVG disk existence
  const visualsPath = path.join(ROOT, "visuals/manifest.json");
  const visualIds = new Set<string>();
  if (!fs.existsSync(visualsPath)) {
    errors.push("Missing content/discovery/visuals/manifest.json");
  } else {
    const rawVisuals = JSON.parse(fs.readFileSync(visualsPath, "utf-8")) as unknown[];
    for (let i = 0; i < rawVisuals.length; i++) {
      const parsed = DiscoveryVisualAssetSchema.safeParse(rawVisuals[i]);
      if (!parsed.success) {
        errors.push(`[visuals#${i}] ${parsed.error.issues[0]?.message}`);
        continue;
      }
      if (visualIds.has(parsed.data.id)) {
        errors.push(`[visuals] Duplicate visual id "${parsed.data.id}"`);
        continue;
      }
      visualIds.add(parsed.data.id);
      checkTextSafety(parsed.data, `visuals:${parsed.data.id}`);
      const svgDiskPath = path.join(PUBLIC_ROOT, parsed.data.svgPath.replace(/^\//, ""));
      if (!fs.existsSync(svgDiskPath)) {
        errors.push(`[visuals:${parsed.data.id}] Missing SVG file at ${parsed.data.svgPath}`);
      }
    }
  }

  // 2. Validate content packs
  const videos = readBatchDir("videos", DiscoveryVideoSchema, seenIds);
  const stories = readBatchDir("stories", DiscoveryStorySchema, seenIds);
  const serials = readBatchDir("serials", SerialStorySchema, seenIds);
  const worldArticles = readBatchDir("world", KnowledgeArticleSchema, seenIds);
  const whatIfArticles = readBatchDir("what-if", KnowledgeArticleSchema, seenIds);
  const phrases = readBatchDir("phrases", ContextualPhraseEntrySchema, seenIds);
  const shadowing = readBatchDir("shadowing", ShadowingDrillItemSchema, seenIds);
  const retells = readBatchDir("retell", RetellDiscussItemSchema, seenIds);
  const exercises = readBatchDir("exercises", MeaningExerciseItemSchema, seenIds);

  // 3. Semantic & visual reference checks
  const seenVideoIds = new Set<string>();
  for (const v of videos) {
    if (seenVideoIds.has(v.videoId)) {
      errors.push(`[videos:${v.id}] Duplicate YouTube videoId "${v.videoId}"`);
    }
    seenVideoIds.add(v.videoId);
    if (!v.canonicalUrl.endsWith(v.videoId)) {
      errors.push(`[videos:${v.id}] canonicalUrl does not match videoId`);
    }
  }

  // Verify visuals exist for stories, articles, and exercises
  const verifyVisualRef = (owner: string, vid?: string) => {
    if (vid && !visualIds.has(vid)) {
      errors.push(`[${owner}] Referenced visualId "${vid}" not found in visuals/manifest.json`);
    }
  };

  for (const s of stories) {
    verifyVisualRef(`story:${s.id}`, s.coverVisualId);
    for (const ed of s.editions) {
      for (const seg of ed.paragraphs) {
        verifyVisualRef(`story:${s.id}:${seg.id}`, seg.visualId);
        // Check word-by-word glossing anti-pattern inside MeaningChunks
        const wordEqualCount = seg.meaningChunks.filter((c) => /^\w+\s*=\s*\w+/.test(c.roleOrMeaningVi)).length;
        if (wordEqualCount > 0) {
          errors.push(`[story:${s.id}:${seg.id}] MeaningChunks must explain chunks/roles, not word=word glossing`);
        }
      }
    }
  }

  // Check pairwise similarity across unique stories (sample comparisons on openings/plots)
  for (let i = 0; i < stories.length; i++) {
    const aText = `${stories[i]!.summaryEn} ${stories[i]!.editions[0]!.paragraphs.map((p) => p.originalEn).join(" ")}`;
    for (let j = i + 1; j < stories.length; j++) {
      const bText = `${stories[j]!.summaryEn} ${stories[j]!.editions[0]!.paragraphs.map((p) => p.originalEn).join(" ")}`;
      const sim = textJaccardSimilarity(aText, bText);
      if (sim > 0.45) {
        errors.push(`[stories] Stories "${stories[i]!.id}" and "${stories[j]!.id}" are overly similar (Jaccard ${sim.toFixed(2)})`);
      }
    }
  }

  // Verify Serial story consistency against Story Bible
  for (const sr of serials) {
    verifyVisualRef(`serial:${sr.id}`, sr.coverVisualId);
    const charNames = sr.storyBible.characters.map((c) => c.name.split(" ")[0]!.toLowerCase());
    const allText = sr.chapters
      .flatMap((c) => c.paragraphs.map((p) => p.originalEn))
      .join(" ")
      .toLowerCase();
    for (const cname of charNames) {
      if (cname.length >= 3 && !allText.includes(cname)) {
        errors.push(`[serial:${sr.id}] Story Bible character "${cname}" never appears in chapters`);
      }
    }
    sr.chapters.forEach((ch, idx) => {
      if (ch.chapterNumber !== idx + 1) {
        errors.push(`[serial:${sr.id}] Chapter numbering mismatch at index ${idx}: got ${ch.chapterNumber}`);
      }
    });
  }

  for (const a of [...worldArticles, ...whatIfArticles]) {
    verifyVisualRef(`article:${a.id}`, a.visualId);
    for (const s of a.sections) {
      verifyVisualRef(`article:${a.id}:${s.id}`, s.visualId);
    }
  }

  for (const ex of exercises) {
    verifyVisualRef(`exercise:${ex.id}`, ex.visualId);
    for (const opt of ex.options) {
      verifyVisualRef(`exercise:${ex.id}:${opt.id}`, opt.visualId);
    }
    if (!ex.options.some((o) => o.id === ex.correctOptionId)) {
      errors.push(`[exercise:${ex.id}] correctOptionId "${ex.correctOptionId}" not found in options`);
    }
  }

  // 4. Validate Narrow Collections
  const collectionsPath = path.join(ROOT, "collections.json");
  let collectionCount = 0;
  if (!fs.existsSync(collectionsPath)) {
    if (!PILOT_MODE) errors.push("Missing content/discovery/collections.json");
  } else {
    const rawCols = JSON.parse(fs.readFileSync(collectionsPath, "utf-8")) as unknown[];
    const storySet = new Set(stories.map((s) => s.id));
    const articleSet = new Set(worldArticles.map((w) => w.id));
    const whatIfSet = new Set(whatIfArticles.map((w) => w.id));
    const videoSet = new Set(videos.map((v) => v.id));
    const shadowSet = new Set(shadowing.map((s) => s.id));
    const retellSet = new Set(retells.map((r) => r.id));

    for (let i = 0; i < rawCols.length; i++) {
      const parsed = NarrowCollectionSchema.safeParse(rawCols[i]);
      if (!parsed.success) {
        errors.push(`[collections#${i}] ${parsed.error.issues[0]?.message}`);
        continue;
      }
      collectionCount++;
      const c = parsed.data;
      if (!storySet.has(c.storyId)) errors.push(`[collection:${c.id}] Missing storyId ${c.storyId}`);
      if (!articleSet.has(c.articleId)) errors.push(`[collection:${c.id}] Missing articleId ${c.articleId}`);
      if (c.whatIfId && !whatIfSet.has(c.whatIfId)) errors.push(`[collection:${c.id}] Missing whatIfId ${c.whatIfId}`);
      if (!videoSet.has(c.videoId)) errors.push(`[collection:${c.id}] Missing videoId ${c.videoId}`);
      if (!shadowSet.has(c.shadowingId)) errors.push(`[collection:${c.id}] Missing shadowingId ${c.shadowingId}`);
      if (!retellSet.has(c.retellId)) errors.push(`[collection:${c.id}] Missing retellId ${c.retellId}`);
    }
  }

  // 5. Validate master index
  const idxPath = path.join(ROOT, "index.json");
  if (!fs.existsSync(idxPath)) {
    errors.push("Missing content/discovery/index.json (run npm run build:discovery-index)");
  } else {
    const idxParsed = DiscoveryMasterIndexSchema.safeParse(JSON.parse(fs.readFileSync(idxPath, "utf-8")));
    if (!idxParsed.success) {
      errors.push(`index.json invalid: ${idxParsed.error.issues[0]?.message}`);
    }
  }

  const gradedTotal = stories.reduce((sum, s) => sum + s.editions.length, 0);
  const serialChapters = serials.reduce((sum, s) => sum + s.chapters.length, 0);

  if (!PILOT_MODE) {
    if (videos.length < 100) errors.push(`Videos count ${videos.length} < 100 minimum verified milestone`);
    if (stories.length < 100) errors.push(`Unique stories count ${stories.length} < 100 minimum milestone`);
    if (serials.length < 10 || serialChapters < 60) {
      errors.push(`Serials (${serials.length} series / ${serialChapters} chapters) below milestone`);
    }
    if (worldArticles.length < 100) errors.push(`Discover World count ${worldArticles.length} < 100`);
    if (whatIfArticles.length < 50) errors.push(`What If count ${whatIfArticles.length} < 50`);
    if (phrases.length < 800) errors.push(`Contextual phrases count ${phrases.length} < 800`);
    if (shadowing.length < 240) errors.push(`Shadowing drills ${shadowing.length} < 240`);
    if (retells.length < 240) errors.push(`Retell & Discuss ${retells.length} < 240`);
    if (exercises.length < 500) errors.push(`Meaning exercises ${exercises.length} < 500`);
    if (visualIds.size < 250) errors.push(`Discovery visuals ${visualIds.size} < 250`);
  }

  console.log("English Discovery validation summary:", {
    mode: PILOT_MODE ? "pilot" : "full",
    videos: videos.length,
    storiesUnique: stories.length,
    storyGradedEditions: gradedTotal,
    serials: serials.length,
    serialChapters,
    worldArticles: worldArticles.length,
    whatIfArticles: whatIfArticles.length,
    phrases: phrases.length,
    shadowing: shadowing.length,
    retells: retells.length,
    exercises: exercises.length,
    visuals: visualIds.size,
    collections: collectionCount,
    errorCount: errors.length,
  });

  if (errors.length > 0) {
    console.error("Discovery validation errors (first 30):");
    for (const e of errors.slice(0, 30)) {
      console.error(" -", e);
    }
    process.exit(1);
  }

  console.log("Discovery validation PASSED with 0 errors.");
}

main();
