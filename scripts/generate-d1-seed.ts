import fs from "node:fs";
import path from "node:path";
import { ContentRepository } from "../server/db/contentRepository.js";
import type { ContentCollectionKey } from "../server/db/contentStore.js";

function sqlStr(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return "''";
  const s = String(val).replace(/\0/g, "");
  return `'${s.replace(/'/g, "''")}'`;
}

function writeSqlChunks(
  outDir: string,
  prefix: string,
  statements: string[],
  maxBytesPerFile = 120_000,
  maxStatementsPerFile = 120,
): string[] {
  const files: string[] = [];
  let batch: string[] = [];
  let bytes = 0;
  let chunkIdx = 1;

  const flush = () => {
    if (batch.length === 0) return;
    const fname = `${prefix}-${String(chunkIdx).padStart(3, "0")}.sql`;
    const full = path.join(outDir, fname);
    fs.writeFileSync(full, `${batch.join("\n")}\n`, "utf-8");
    files.push(fname);
    chunkIdx++;
    batch = [];
    bytes = 0;
  };

  for (const stmt of statements) {
    const stmtBytes = Buffer.byteLength(stmt, "utf8") + 1;
    if (
      batch.length > 0 &&
      (batch.length >= maxStatementsPerFile || bytes + stmtBytes > maxBytesPerFile)
    ) {
      flush();
    }
    batch.push(stmt);
    bytes += stmtBytes;
  }
  flush();
  return files;
}

function extractItemMeta(col: ContentCollectionKey, item: Record<string, unknown>, idx: number) {
  const itemId = typeof item.id === "string" && item.id ? item.id : `${col}-${idx}`;
  const topic = typeof item.topic === "string" ? item.topic : "";
  const difficulty = typeof item.difficulty === "string" ? item.difficulty : "";

  let subType = "";
  let extraKey = "";
  let searchText = "";

  switch (col) {
    case "grammar":
      subType = typeof item.category === "string" ? item.category : "";
      break;
    case "vocabulary": {
      const word = typeof item.word === "string" ? item.word : "";
      const vi = typeof item.viMeaning === "string" ? item.viMeaning : "";
      const cols = Array.isArray(item.collocations)
        ? item.collocations.filter((c): c is string => typeof c === "string").join(" ")
        : "";
      subType = typeof item.register === "string" ? item.register : "";
      extraKey = word.toLowerCase();
      searchText = `${word} ${vi} ${cols}`.toLowerCase();
      break;
    }
    case "writingTask1":
      subType = typeof item.chartType === "string" ? item.chartType : "";
      break;
    case "writingTask2":
      subType = typeof item.questionType === "string" ? item.questionType : "";
      break;
    case "wt2IdeaMaps":
      extraKey = typeof item.task2Id === "string" ? item.task2Id : "";
      break;
    case "writingLab":
      subType = typeof item.category === "string" ? item.category : "";
      extraKey = typeof item.errorCategory === "string" ? item.errorCategory : "";
      break;
    case "speakingPart2":
      subType = typeof item.category === "string" ? item.category : "";
      break;
    case "speakingVisuals":
      subType = typeof item.theme === "string" ? item.theme : "";
      break;
    case "grammarVisuals":
      extraKey = typeof item.grammarLessonId === "string" ? item.grammarLessonId : "";
      break;
    case "pronunciationVisuals":
      extraKey = typeof item.lessonId === "string" ? item.lessonId : "";
      break;
    case "vocabVisuals":
      extraKey = typeof item.vocabId === "string" ? item.vocabId : "";
      break;
    case "topicVisuals":
      extraKey = typeof item.topicId === "string" ? item.topicId : "";
      break;
    case "topics":
      subType = typeof item.groupType === "string" ? item.groupType : "";
      break;
    case "exercises":
      subType = typeof item.targetSkill === "string" ? item.targetSkill : "";
      extraKey = typeof item.errorCategory === "string" ? item.errorCategory : "";
      break;
    default:
      break;
  }

  return { itemId, topic, difficulty, subType, extraKey, searchText };
}

function main() {
  const outDir = path.resolve("data/d1-seed");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const repo = new ContentRepository();
  const bank = repo.getBank();

  const metaEntries: Array<[string, unknown]> = [
    ["counts", repo.getCounts()],
    ["diagnostic", repo.getDiagnostic()],
    ["unseenReadiness", repo.getUnseenReadiness()],
    ["summary:grammar", repo.getGrammarSummaries()],
    ["summary:writingTask1", repo.getWritingTask1Summaries()],
    ["summary:writingTask2", repo.getWritingTask2Summaries()],
    ["summary:readingPassages", repo.getReadingPassageSummaries()],
  ];

  const metaStmts = metaEntries.map(
    ([key, val]) =>
      `INSERT OR REPLACE INTO content_meta (key, value_json) VALUES (${sqlStr(key)}, ${sqlStr(JSON.stringify(val))});`,
  );
  const metaFiles = writeSqlChunks(outDir, "00-meta", metaStmts, 450_000, 20);

  const collectionKeys: ContentCollectionKey[] = [
    "grammar",
    "vocabulary",
    "writingTask1",
    "writingTask2",
    "wt2IdeaMaps",
    "writingLab",
    "readingPassages",
    "readingTests",
    "readingSkillDrills",
    "speakingPart1",
    "speakingPart2",
    "speakingPart3",
    "speakingVisuals",
    "pronunciation",
    "pronunciationVisuals",
    "grammarVisuals",
    "vocabVisuals",
    "topicVisuals",
    "topics",
    "exercises",
  ];

  const itemStmts: string[] = [];
  const updateColStmts: string[] = [];
  for (const col of collectionKeys) {
    const arr = bank[col] as Array<Record<string, unknown>>;
    arr.forEach((item, idx) => {
      const m = extractItemMeta(col, item, idx);
      itemStmts.push(
        `INSERT OR REPLACE INTO content_items (collection, item_id, sort_order, topic, difficulty, sub_type, extra_key, search_text, data_json) VALUES (${sqlStr(col)}, ${sqlStr(m.itemId)}, ${idx}, ${sqlStr(m.topic)}, ${sqlStr(m.difficulty)}, ${sqlStr(m.subType)}, ${sqlStr(m.extraKey)}, ${sqlStr(m.searchText)}, ${sqlStr(JSON.stringify(item))});`,
      );
      if (m.topic || m.difficulty || m.subType || m.extraKey || m.searchText) {
        updateColStmts.push(
          `UPDATE content_items SET topic = ${sqlStr(m.topic)}, difficulty = ${sqlStr(m.difficulty)}, sub_type = ${sqlStr(m.subType)}, extra_key = ${sqlStr(m.extraKey)}, search_text = ${sqlStr(m.searchText)} WHERE collection = ${sqlStr(col)} AND item_id = ${sqlStr(m.itemId)};`,
        );
      }
    });
  }
  const itemFiles = writeSqlChunks(outDir, "01-items", itemStmts, 450_000, 400);
  const updateFiles = writeSqlChunks(outDir, "04-update-cols", updateColStmts, 450_000, 800);

  const ftsEntries: Array<{
    id: string;
    skill: string;
    topic: string;
    difficulty: string;
    title: string;
    body: string;
  }> = [];

  for (const g of bank.grammar) {
    ftsEntries.push({
      id: g.id,
      skill: g.skill,
      topic: g.topic,
      difficulty: g.difficulty,
      title: g.title,
      body: `${g.category} ${g.explanationVi}`.slice(0, 180),
    });
  }
  for (const v of bank.vocabulary) {
    ftsEntries.push({
      id: v.id,
      skill: v.skill,
      topic: v.topic,
      difficulty: v.difficulty,
      title: `${v.word} - ${v.viMeaning}`,
      body: `${v.collocations.slice(0, 3).join(" ")} ${v.exampleEn}`.slice(0, 160),
    });
  }
  for (const w1 of bank.writingTask1) {
    ftsEntries.push({
      id: w1.id,
      skill: w1.skill,
      topic: w1.topic,
      difficulty: w1.difficulty,
      title: w1.title,
      body: `${w1.chartType} ${w1.promptEn}`.slice(0, 180),
    });
  }
  for (const w2 of bank.writingTask2) {
    ftsEntries.push({
      id: w2.id,
      skill: w2.skill,
      topic: w2.topic,
      difficulty: w2.difficulty,
      title: w2.title,
      body: `${w2.questionType} ${w2.promptEn}`.slice(0, 180),
    });
  }
  for (const r of bank.readingPassages) {
    ftsEntries.push({
      id: r.id,
      skill: r.skill,
      topic: r.topic,
      difficulty: r.difficulty,
      title: r.title,
      body: `${r.subtitle} ${r.paragraphs[0]?.text ?? ""}`.slice(0, 180),
    });
  }
  for (const s1 of bank.speakingPart1) {
    ftsEntries.push({
      id: s1.id,
      skill: s1.skill,
      topic: s1.topic,
      difficulty: s1.difficulty,
      title: s1.title,
      body: s1.questions
        .slice(0, 2)
        .map((q) => q.questionEn)
        .join(" ")
        .slice(0, 180),
    });
  }
  for (const s2 of bank.speakingPart2) {
    ftsEntries.push({
      id: s2.id,
      skill: s2.skill,
      topic: s2.topic,
      difficulty: s2.difficulty,
      title: s2.title,
      body: `${s2.category} ${s2.cuePromptEn}`.slice(0, 180),
    });
  }
  for (const s3 of bank.speakingPart3) {
    ftsEntries.push({
      id: s3.id,
      skill: s3.skill,
      topic: s3.topic,
      difficulty: s3.difficulty,
      title: s3.title,
      body: `${s3.questionEn} ${s3.followUpEn}`.slice(0, 180),
    });
  }
  for (const p of bank.pronunciation) {
    ftsEntries.push({
      id: p.id,
      skill: p.skill,
      topic: p.topic,
      difficulty: p.difficulty,
      title: p.title,
      body: `${p.focusType} ${p.explanationVi}`.slice(0, 180),
    });
  }
  for (const t of bank.topics) {
    ftsEntries.push({
      id: t.id,
      skill: t.skill,
      topic: t.topic,
      difficulty: t.difficulty,
      title: t.title,
      body: `${t.keyCollocations.slice(0, 4).join(" ")} ${t.backgroundVi}`.slice(0, 180),
    });
  }

  fs.writeFileSync(path.join(outDir, "02-fts-reset.sql"), "DELETE FROM content_fts;\n", "utf-8");
  const ftsStmts = ftsEntries.map(
    (e) =>
      `INSERT INTO content_fts (id, skill, topic, difficulty, title, body) VALUES (${sqlStr(e.id)}, ${sqlStr(e.skill)}, ${sqlStr(e.topic)}, ${sqlStr(e.difficulty)}, ${sqlStr(e.title)}, ${sqlStr(e.body)});`,
  );
  const ftsFiles = writeSqlChunks(outDir, "03-fts", ftsStmts, 450_000, 400);

  console.log(
    `Generated D1 seed SQL in data/d1-seed/: ${metaFiles.length} meta files (${metaStmts.length} rows), ${itemFiles.length} item files (${itemStmts.length} rows), ${ftsFiles.length + 1} fts files (${ftsStmts.length} rows), ${updateFiles.length} metadata update files (${updateColStmts.length} rows).`,
  );
}

main();
