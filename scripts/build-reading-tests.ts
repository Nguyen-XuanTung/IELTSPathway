import fs from "node:fs";
import path from "node:path";
import { loadContentBank } from "../server/db/contentRepository.js";
import type { ReadingFullTest, ReadingPassage } from "../shared/schemas/content.js";

const bank = loadContentBank();
const passages = bank.readingPassages;

// Group passages by question count so we can form 30 distinct 40-question Full Tests
// Wait: 13 + 13 + 14 = 40!
const p13 = passages.filter((p) => p.questions.length === 13);
const p14 = passages.filter((p) => p.questions.length === 14);

const tests: ReadingFullTest[] = [];
const usedPairs = new Set<string>();

if (p13.length >= 60 && p14.length >= 30) {
  for (let i = 0; i < 30; i++) {
    const a = p13[i * 2]!;
    const b = p13[i * 2 + 1]!;
    const c = p14[i]!;
    tests.push({
      id: `rt-${String(i + 1).padStart(2, "0")}`,
      title: `IELTS Academic Reading Full Test ${i + 1} (${a.topic}, ${b.topic}, ${c.topic})`,
      difficulty: i < 10 ? "6.0" : i < 20 ? "6.5" : "7.5",
      passageIds: [a.id, b.id, c.id],
      totalQuestions: 40,
      durationMinutes: 60,
      provenance: "original_practice",
      validationStatus: "validated",
    });
  }
} else {
  // General solver finding 3-tuples summing to 40 across available passages
  const byCount = new Map<number, ReadingPassage[]>();
  for (const p of passages) {
    const arr = byCount.get(p.questions.length) ?? [];
    arr.push(p);
    byCount.set(p.questions.length, arr);
  }
  const counts = [...byCount.keys()];
  outer: for (let t = 0; t < 30; t++) {
    for (let i = 0; i < passages.length; i++) {
      for (let j = i + 1; j < passages.length; j++) {
        const needed = 40 - passages[i]!.questions.length - passages[j]!.questions.length;
        const candidates = byCount.get(needed) ?? [];
        const third = candidates.find((c) => c.id !== passages[i]!.id && c.id !== passages[j]!.id);
        if (third) {
          const triple = [passages[i]!.id, passages[j]!.id, third.id].sort().join("|");
          if (!usedPairs.has(triple)) {
            usedPairs.add(triple);
            tests.push({
              id: `rt-${String(tests.length + 1).padStart(2, "0")}`,
              title: `IELTS Academic Reading Full Test ${tests.length + 1}`,
              difficulty: tests.length < 10 ? "6.0" : tests.length < 20 ? "6.5" : "7.5",
              passageIds: [passages[i]!.id, passages[j]!.id, third.id],
              totalQuestions: 40,
              durationMinutes: 60,
              provenance: "original_practice",
              validationStatus: "validated",
            });
            if (tests.length >= 30) break outer;
          }
        }
      }
    }
    if (counts.length === 0) break;
  }
}

const outPath = path.resolve("content/reading/tests.json");
fs.writeFileSync(outPath, JSON.stringify(tests, null, 2), "utf-8");
console.log(`Generated ${tests.length} Reading Full Tests (40 questions each) in content/reading/tests.json`);
