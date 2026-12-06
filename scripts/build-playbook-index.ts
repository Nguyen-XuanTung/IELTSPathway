import fs from "node:fs";
import path from "node:path";
import {
  IdeaBankIndexEntrySchema,
  PlaybookMasterIndexSchema,
  type IdeaBankIndexEntry,
  type IdeaBankItem,
  type PlaybookMasterIndex,
  type PlaybookTemplate,
  type ReusedMappings,
} from "../shared/schemas/playbook.js";

const PLAYBOOK_ROOT = path.resolve("content/playbook");

function readJson<T>(relPath: string): T {
  return JSON.parse(fs.readFileSync(path.join(PLAYBOOK_ROOT, relPath), "utf-8")) as T;
}

function listBatchFiles(relDir: string): string[] {
  const full = path.join(PLAYBOOK_ROOT, relDir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith(".json") && f !== "index.json")
    .sort()
    .map((f) => `${relDir}/${f}`);
}

function countDirItems(relDir: string): number {
  return listBatchFiles(relDir).reduce((sum, rel) => {
    const arr = readJson<unknown[]>(rel);
    return sum + arr.length;
  }, 0);
}

function main() {
  const reused = readJson<ReusedMappings>("reused-mappings.json");

  const templateFiles = [
    "writing-task1-templates.json",
    "writing-task2-templates.json",
    "speaking-part1-templates.json",
    "speaking-part2-templates.json",
    "speaking-part3-templates.json",
  ];

  const templatesByFile = templateFiles.map((file) => ({
    file,
    items: readJson<PlaybookTemplate[]>(file),
  }));

  const templateSummaries: PlaybookMasterIndex["templateSummaries"] = [];
  let wt1Tpl = 0;
  let wt2Tpl = 0;
  let spTpl = 0;
  const wt1Groups = new Set<string>();
  const wt2Groups = new Set<string>();

  for (const { file, items } of templatesByFile) {
    for (const t of items) {
      if (t.skill === "writing_task_1") {
        wt1Tpl++;
        wt1Groups.add(t.groupKey);
      } else if (t.skill === "writing_task_2") {
        wt2Tpl++;
        wt2Groups.add(t.groupKey);
      } else {
        spTpl++;
      }
      templateSummaries.push({
        id: t.id,
        skill: t.skill,
        groupKey: t.groupKey,
        groupTitleVi: t.groupTitleVi,
        level: t.level,
        levelLabelVi: t.levelLabelVi,
        isRecommendedDefault: t.isRecommendedDefault,
        file,
      });
    }
  }

  // Build idea-bank/index.json from idea-bank/batch-*.json
  const ideaBatches = listBatchFiles("idea-bank");
  const ideaIndexEntries: IdeaBankIndexEntry[] = [];
  const topicCounts = new Map<string, { topicTitleVi: string; topicTitleEn: string; count: number }>();

  for (const batchRel of ideaBatches) {
    const items = readJson<IdeaBankItem[]>(batchRel);
    for (const item of items) {
      const entry = IdeaBankIndexEntrySchema.parse({
        id: item.id,
        topicKey: item.topicKey,
        topicTitleVi: item.topicTitleVi,
        topicTitleEn: item.topicTitleEn,
        batchFile: batchRel,
        stance: item.stance,
        angles: item.angles,
        keywords: item.keywords,
        claimVi: item.claimVi,
        claimEn: item.claimEn,
        suitableQuestionTypes: item.suitableQuestionTypes,
      });
      ideaIndexEntries.push(entry);
      const prev = topicCounts.get(item.topicKey);
      if (prev) {
        prev.count += 1;
      } else {
        topicCounts.set(item.topicKey, {
          topicTitleVi: item.topicTitleVi,
          topicTitleEn: item.topicTitleEn,
          count: 1,
        });
      }
    }
  }

  fs.writeFileSync(
    path.join(PLAYBOOK_ROOT, "idea-bank", "index.json"),
    `${JSON.stringify(ideaIndexEntries, null, 2)}\n`,
    "utf-8",
  );

  const wt1New = countDirItems("writing-task1-samples");
  const wt2New = countDirItems("writing-task2-samples");
  const sp1New = countDirItems("speaking-part1-samples");
  const storiesCount = countDirItems("personal-stories");
  const cuesCount = countDirItems("cue-card-mappings");
  const sp3New = countDirItems("speaking-part3-samples");
  const sentencesCount = countDirItems("sentence-bank");
  const drillsCount = countDirItems("drills");

  const unseen = readJson<{
    task1Prompts: unknown[];
    task2Prompts: unknown[];
    speakingPrompts: unknown[];
  }>("unseen-transfer.json");
  const unseenCount =
    unseen.task1Prompts.length + unseen.task2Prompts.length + unseen.speakingPrompts.length;

  const reusedTotal =
    reused.writingTask1.length +
    reused.writingTask2.length +
    reused.speakingPart1.length +
    reused.speakingPart2.length +
    reused.speakingPart3.length;

  const brandNewCount =
    wt1Tpl +
    wt2Tpl +
    spTpl +
    wt1New +
    wt2New +
    ideaIndexEntries.length +
    sentencesCount +
    sp1New +
    storiesCount +
    cuesCount +
    sp3New +
    drillsCount +
    unseenCount;

  const masterIndex: PlaybookMasterIndex = {
    version: 1,
    generatedAt: new Date().toISOString(),
    methodologyNoticeVi:
      "Bộ khung cá nhân chỉ giúp tổ chức ý rõ ràng và tránh bí từ khi gặp đề khó. Không có khung nào bảo đảm điểm band cố định nếu nội dung lệch đề hoặc ngữ pháp sai.",
    counts: {
      writingTask1Groups: wt1Groups.size,
      writingTask2Groups: wt2Groups.size,
      writingTemplatesTotal: wt1Tpl + wt2Tpl,
      speakingTemplatesTotal: spTpl,
      totalTemplates: wt1Tpl + wt2Tpl + spTpl,
      task1SamplesReused: reused.writingTask1.length,
      task1SamplesNew: wt1New,
      task1SamplesTotal: reused.writingTask1.length + wt1New,
      task2SamplesReused: reused.writingTask2.length,
      task2SamplesNew: wt2New,
      task2SamplesTotal: reused.writingTask2.length + wt2New,
      writingTopicsCount: topicCounts.size,
      ideaBankArguments: ideaIndexEntries.length,
      sentenceBankEntries: sentencesCount,
      speakingPart1Reused: reused.speakingPart1.length,
      speakingPart1New: sp1New,
      speakingPart1Total: reused.speakingPart1.length + sp1New,
      personalStoriesCount: storiesCount,
      cueCardMappingsCount: cuesCount,
      speakingPart3Reused: reused.speakingPart3.length,
      speakingPart3New: sp3New,
      speakingPart3Total: reused.speakingPart3.length + sp3New,
      playbookDrillsCount: drillsCount,
      unseenTransferPromptsCount: unseenCount,
      reusedTotal,
      translationEnrichedCount: wt1New + wt2New + sp1New + sp3New + storiesCount,
      improvedCount: reused.speakingPart2.length,
      brandNewCount,
    },
    templateSummaries,
    topics: [...topicCounts.entries()].map(([topicKey, v]) => ({
      topicKey,
      topicTitleVi: v.topicTitleVi,
      topicTitleEn: v.topicTitleEn,
      count: v.count,
    })),
    drillBatches: listBatchFiles("drills"),
    ideaBatches,
    sentenceBatches: listBatchFiles("sentence-bank"),
    storyBatches: listBatchFiles("personal-stories"),
    cueBatches: listBatchFiles("cue-card-mappings"),
  };

  const validated = PlaybookMasterIndexSchema.parse(masterIndex);
  fs.writeFileSync(
    path.join(PLAYBOOK_ROOT, "index.json"),
    `${JSON.stringify(validated, null, 2)}\n`,
    "utf-8",
  );

  console.log("Built Playbook index:", validated.counts);
}

main();
