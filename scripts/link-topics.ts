import fs from "node:fs";
import path from "node:path";
import { loadContentBank } from "../server/db/contentRepository.js";
import type { TopicChapter } from "../shared/schemas/content.js";

const bank = loadContentBank();

const wt2ByTopic = new Map<string, string[]>();
for (const w of bank.writingTask2) {
  const list = wt2ByTopic.get(w.topic) ?? [];
  list.push(w.id);
  wt2ByTopic.set(w.topic, list);
}

const readByTopic = new Map<string, string[]>();
for (const r of bank.readingPassages) {
  const list = readByTopic.get(r.topic) ?? [];
  list.push(r.id);
  readByTopic.set(r.topic, list);
}

const sp1ByTopic = new Map<string, string[]>();
for (const s of bank.speakingPart1) {
  const list = sp1ByTopic.get(s.topic) ?? [];
  list.push(s.id);
  sp1ByTopic.set(s.topic, list);
}

const sp2ByTopic = new Map<string, string[]>();
for (const s of bank.speakingPart2) {
  const list = sp2ByTopic.get(s.topic) ?? [];
  list.push(s.id);
  sp2ByTopic.set(s.topic, list);
}

const sp3ByTopic = new Map<string, string[]>();
for (const s of bank.speakingPart3) {
  const list = sp3ByTopic.get(s.topic) ?? [];
  list.push(s.id);
  sp3ByTopic.set(s.topic, list);
}

const vocabByTopic = new Map<string, string[]>();
for (const v of bank.vocabulary) {
  const list = vocabByTopic.get(v.topic) ?? [];
  list.push(v.id);
  vocabByTopic.set(v.topic, list);
}

const topicsDir = path.resolve("content/topics");
const files = fs.readdirSync(topicsDir).filter((f) => f.endsWith(".json")).sort();
let updatedCount = 0;

for (const file of files) {
  const full = path.join(topicsDir, file);
  const chapters = JSON.parse(fs.readFileSync(full, "utf-8")) as TopicChapter[];
  for (const ch of chapters) {
    const t = ch.topic;
    ch.linkedWritingTask2Ids = (wt2ByTopic.get(t) ?? []).slice(0, 6);
    ch.linkedReadingIds = (readByTopic.get(t) ?? []).slice(0, 4);
    ch.linkedSpeakingPart1Ids = (sp1ByTopic.get(t) ?? []).slice(0, 4);
    ch.linkedSpeakingPart2Ids = (sp2ByTopic.get(t) ?? []).slice(0, 4);
    ch.linkedSpeakingPart3Ids = (sp3ByTopic.get(t) ?? []).slice(0, 8);
    ch.coreVocabularyIds = (vocabByTopic.get(t) ?? []).slice(0, 25);
    updatedCount++;
  }
  fs.writeFileSync(full, JSON.stringify(chapters, null, 2), "utf-8");
}

console.log(`Linked cross-skill references across ${updatedCount} topic chapters.`);
