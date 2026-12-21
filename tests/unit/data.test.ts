import fs from "node:fs";
import { describe, expect, it } from "vitest";
import type { Passage } from "../../shared/schemas/practice";
import { pointAt } from "../../scripts/lib/convert/language";
import { brokenPrompt, hideLocation, relabel } from "../../scripts/lib/convert/reading";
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
  it("lời giải đổi chữ cái theo thứ tự phương án mới, kể cả khi mở đầu bằng chữ đ", () => {
    const map = new Map([["A", "B"], ["B", "A"], ["C", "D"], ["D", "C"], ["i", "iii"]]);
    expect(relabel("Đáp án D sai vì bài nói ngược lại.", map)).toBe("Đáp án C sai vì bài nói ngược lại.");
    expect(relabel("Loại phương án B và D, còn đáp án đúng là A.", map)).toBe("Loại phương án A và C, còn đáp án đúng là B.");
    expect(relabel("Các options A, C đều sai.", map)).toBe("Các options B, D đều sai.");
    expect(relabel("Tiêu đề i và vì thế khác hẳn.", map)).toBe("Tiêu đề iii và vì thế khác hẳn.");
    expect(relabel("Đáp án đúng là C. Vì vậy D không hợp.", map)).toBe("Đáp án đúng là D. Vì vậy D không hợp.");
    const bare = (t: string) => relabel(t, map, true);
    expect(bare("Đáp án A sai vì bài nói khác; C và D không có trong bài.")).toBe("Đáp án B sai vì bài nói khác; D và C không có trong bài.");
    expect(bare("Bài không nhắc tiền thuê (A) hay phí (D), nên B sai.")).toBe("Bài không nhắc tiền thuê (B) hay phí (C), nên A sai.");
    expect(bare("Đoạn D nói phòng mát khoảng 18 độ C, ở các đoạn A-D.")).toBe("Đoạn D nói phòng mát khoảng 18 độ C, ở các đoạn A-D.");
  });
  it("lời giải bẫy nhắc phương án nào thì phương án đó có mặt trong câu hỏi", () => {
    const bad = passages.flatMap((p) => p.groups.filter((g) => g.type === "multiple_choice").flatMap((g) => g.qs)).flatMap((q) =>
      [...(q.trap ?? "").matchAll(/(?<!\p{L})(?:đáp án|phương án)\s+([A-H])(?!\p{L})/giu)].map((m) => m[1]!).filter((k) => !q.options?.some((o) => o.k === k)).map((k) => `${q.id} nhắc ${k}`));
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

describe("câu ví dụ lấy từ kho", () => {
  type Ex = Record<string, { en: string }[]>;
  const topics = read<{ topic: string }[]>("vocab/index.json").map((t) => t.topic);
  const all = topics.flatMap((t) => {
    const ex = read<Ex>(`vocab/ex/${t}.json`);
    return read<{ id: string; w: string }[]>(`vocab/${t}.json`).flatMap((w) => (ex[w.id] ?? []).map((e) => ({ id: w.id, w: w.w, en: e.en })));
  });
  it("câu đã đọc tay và loại vì sai nghĩa thì không quay lại", () => {
    const rules = fs.readFileSync("content/learn/dict/ex-reject.txt", "utf8").split("\n").map((l) => /^([^#|][^|]*?)\s*\|\s*([^=].*?)\s*$/.exec(l)).filter((m) => m !== null);
    const back = all.filter((x) => rules.some((m) => (m[1] === x.w || m[1] === x.id) && (m[2] === "*" || x.en.startsWith(m[2]!))));
    expect(rules.length).toBeGreaterThan(300);
    expect(back).toEqual([]);
  });
  it("từ có danh sách câu đúng nghĩa thì chỉ lấy trong danh sách đó", () => {
    expect(all.filter((x) => x.w === "custom" && /customer/i.test(x.en))).toEqual([]);
    expect(all.filter((x) => x.w === "plot").length).toBeGreaterThan(1);
    expect(all.filter((x) => x.w === "plot" && !/film|critique|storyline|watched/i.test(x.en))).toEqual([]);
  });
});

describe("lời giải ngữ pháp", () => {
  it("gọi đúng câu theo cách trang mới trình bày, không nói trên dưới", () => {
    expect(pointAt("Câu trên dùng thì quá khứ đơn, câu dưới dùng sai thì.", false)).toBe("Câu in đậm dùng thì quá khứ đơn, câu bị gạch dùng sai thì.");
    expect(pointAt("Câu dưới dài dòng.", true)).toBe("Câu chưa hay dài dòng.");
  });
});
