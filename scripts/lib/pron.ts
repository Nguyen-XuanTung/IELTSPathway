/**
 * Phiên âm theo từ loại cho từ viết giống nhau mà đọc khác (record, graduate, increase).
 * Danh sách chọn tay ở content/learn/dict/heteronyms.txt, phiên âm sinh bởi scripts/build-ipa.ts.
 */
import fs from "node:fs";
import { readJson } from "./io.js";

type Forms = [label: string, us: string, uk: string][];
const FILE = "content/learn/dict/ipa-pos.json";
const het: Record<string, Forms> = fs.existsSync(FILE) ? readJson<Record<string, Forms>>(FILE) : {};
const LABEL: Record<string, string> = { v: "động từ", verb: "động từ", n: "danh từ", noun: "danh từ", adj: "tính từ", adjective: "tính từ", adv: "trạng từ", adverb: "trạng từ" };

/** Mọi cách đọc của từ, và cách đọc đúng với từ loại của mục đang xét nếu tìm được. */
export function pronFor(word: string, pos: string): { pron?: Forms; us?: string; uk?: string } {
  const forms = het[word.toLowerCase()];
  if (!forms) return {};
  const label = LABEL[pos.toLowerCase()];
  const mine = label ? forms.find(([l]) => l.replace(/\([^)]*\)/g, "").split(",").map((x) => x.trim()).includes(label)) : undefined;
  return { pron: forms, ...(mine ? { us: mine[1], uk: mine[2] } : {}) };
}
