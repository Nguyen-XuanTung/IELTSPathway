import fs from "node:fs";
import { describe, expect, it } from "vitest";
import type { Passage } from "../../shared/schemas/practice";
import { brokenPrompt, hideLocation } from "../../scripts/lib/convert/reading";
import { noBand } from "../../scripts/lib/convert/writing";
import { makeCounter, wordLevel } from "../../scripts/lib/difficulty";

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(`public/data/${f}`, "utf8")) as T;
const passages = fs.readdirSync("public/data/reading").filter((f) => /rd-\d+\.json$/.test(f)).map((f) => read<Passage>(`reading/${f}`));

describe("câu hỏi Reading sau khi bỏ chỉ dẫn đoạn", () => {
  it("giữ câu hỏi đủ động từ", () => {
    expect(hideLocation("What limitation of the software is highlighted in paragraph E?")).toBe("What limitation of the software is highlighted?");
    expect(hideLocation("What project in Seoul is cited in paragraph G as evidence that traffic falls?")).toBe("What project in Seoul is cited as evidence that traffic falls?");
    expect(hideLocation("According to paragraph C, why do students cram?")).toBe("Why do students cram?");
    expect(hideLocation("What do the designers described in paragraph B reject?")).toBe("What do the designers reject?");
  });
  it("nhận ra câu bị cắt hỏng", () => {
    expect(brokenPrompt("What limitation of spaced-repetition software is?")).toBe(true);
    expect(brokenPrompt("What urban project in Seoul is as evidence that traffic falls?")).toBe(true);
    expect(brokenPrompt("What did the trial show?")).toBe(false);
  });
  it("cả kho không còn câu nào gãy", () => {
    const bad = passages.flatMap((p) => p.groups.filter((g) => g.type !== "matching_headings").flatMap((g) => g.qs).filter((q) => brokenPrompt(q.prompt)).map((q) => `${q.id}: ${q.prompt}`));
    expect(passages.length).toBe(123);
    expect(bad).toEqual([]);
  });
  it("các câu nối nửa sau trong một bài dùng chung một danh sách, như bài thi", () => {
    expect(passages.filter((p) => p.groups.filter((g) => g.type === "matching_sentence_endings").length > 1).map((p) => p.id)).toEqual([]);
    for (const g of passages.flatMap((p) => p.groups).filter((x) => x.type === "matching_sentence_endings")) expect(g.options!.length).toBeGreaterThan(g.qs.length);
  });
});

describe("không tự cho điểm", () => {
  it("ghi chú bài mẫu giữ phần giải thích, bỏ phần band", () => {
    expect(noBand("Bài đạt Band 7.5 nhờ cấu trúc bốn đoạn rõ ràng.")).toBe("Bài viết tốt nhờ cấu trúc bốn đoạn rõ ràng.");
  });
  it("không còn ghi chú bài viết nào nhắc band", () => {
    const bad = fs.readdirSync("public/data/writing").filter((f) => /^(wt|pb|sample)/.test(f)).filter((f) => /\bband (?:\d|cao|điểm)|nâng band/i.test(read<{ note?: string }>(`writing/${f}`).note ?? ""));
    expect(bad).toEqual([]);
  });
});

describe("mức từ", () => {
  it("xếp theo danh sách thông dụng và số bài gặp, không theo band", () => {
    const seen = makeCounter(["Droughts are common.", "A drought began.", "She studied symbiosis."]);
    expect(seen("drought")).toBe(2);
    expect([wordLevel("give up", 0), wordLevel("drought", seen("drought")), wordLevel("symbiosis", seen("symbiosis"))]).toEqual([1, 2, 3]);
  });
});
