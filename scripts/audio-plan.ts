/**
 * npm run audio:plan  ghi ra danh sách file âm thanh còn thiếu hoặc đã đổi lời.
 * npm run audio:merge gộp mốc thời gian mới vào content/learn/audio.json.
 */
import fs from "node:fs";
import path from "node:path";
import { collectPlans } from "./lib/collect.js";
import { planHash } from "./lib/audio-plan.js";

const TIMINGS = "content/learn/audio.json";
const [mode, file, only] = process.argv.slice(2);
type Timing = { hash: string; dur: number; cues: [number, number][] };
const timings: Record<string, Timing> = fs.existsSync(TIMINGS) ? JSON.parse(fs.readFileSync(TIMINGS, "utf8")) : {};

if (mode === "plan" && file) {
  const all = collectPlans().filter((p) => !only || only === "--all" || p.id.startsWith(only));
  const todo = only === "--all" ? all : all.filter((p) => {
    const t = timings[p.id];
    return !t || t.hash !== planHash(p) || !fs.existsSync(path.join("public/audio", `${p.id}.mp3`));
  });
  fs.writeFileSync(
    file,
    JSON.stringify(todo.map((p) => ({ id: p.id, hash: planHash(p), segments: p.segments.map(({ text, voice, gap, speed }) => ({ text, voice, gap, speed })) }))
      .map((p) => ({ ...p, segments: p.segments.map((s) => ({ ...s, speed: s.speed ?? 1 })) }))),
  );
  const chars = todo.flatMap((p) => p.segments).reduce((n, s) => n + s.text.length, 0);
  console.log(`${todo.length}/${all.length} file cần tạo, khoảng ${Math.round(chars / 15 / 60)} phút âm thanh`);
} else if (mode === "merge" && file) {
  for (const f of file.split(",")) {
    if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, "utf8").split("\n").filter(Boolean)) {
      const { id, ...t } = JSON.parse(line) as Timing & { id: string };
      timings[id] = t;
    }
  }
  const live = new Set(collectPlans().map((p) => p.id));
  const sorted = Object.fromEntries(Object.entries(timings).filter(([id]) => live.has(id)).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(TIMINGS, `{\n${Object.entries(sorted).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
  console.log(`${Object.keys(sorted).length} file âm thanh có mốc thời gian`);
} else {
  console.error("Dùng: audio-plan.ts plan <file.json> [tiền tố hoặc --all] | merge <a.jsonl,b.jsonl>");
  process.exit(1);
}
