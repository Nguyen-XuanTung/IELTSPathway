import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { estimateBand, markAnswer, scoreGroups } from "@shared/domain/practice";
import type { QuestionGroup, TestSummary } from "@shared/schemas/practice";
import { parseListening } from "../../scripts/lib/listening.js";
import { toIpa } from "../../scripts/build-ipa.js";
import { mcq } from "../../scripts/lib/convert/language.js";
import { saveMisses, type Miss } from "@/lib/attempts";
import { list, read } from "@/lib/store";

const text = (limit?: number) => ({ type: "sentence_completion" as const, ...(limit ? { limit } : {}) });

describe("chấm câu hỏi", () => {
  it("ô trống là bỏ trống, không phải sai hay đúng", () => {
    for (const v of [undefined, "", "   ", "..."]) expect(markAnswer(text(2), { accepted: ["coal"] }, v)).toBe("blank");
  });

  it("chữ F ở dạng nối đoạn là đoạn F, không phải FALSE", () => {
    expect(markAnswer({ type: "matching_information" }, { accepted: ["F"] }, "F")).toBe("right");
    expect(markAnswer({ type: "matching_information" }, { accepted: ["F"] }, "FALSE")).toBe("wrong");
    expect(markAnswer({ type: "tfng" }, { accepted: ["FALSE"] }, "f")).toBe("right");
    expect(markAnswer({ type: "tfng" }, { accepted: ["NOT GIVEN"] }, "FALSE")).toBe("wrong");
    expect(markAnswer({ type: "ynng" }, { accepted: ["NO"] }, "n")).toBe("right");
  });

  it("bỏ qua hoa thường, gạch nối, dấu phẩy hàng nghìn, nhưng giữ giới hạn số từ", () => {
    expect(markAnswer(text(2), { accepted: ["wind-farm"] }, "Wind farm")).toBe("right");
    expect(markAnswer(text(1), { accepted: ["1,200"] }, "1200")).toBe("right");
    expect(markAnswer(text(1), { accepted: ["coal"] }, "the coal")).toBe("limit");
    expect(markAnswer(text(2), { accepted: ["coal"] }, "coal and gas")).toBe("limit");
  });

  it("sai chính tả vẫn mất điểm nhưng được gọi đúng tên, số sai thì không được coi là sai chính tả", () => {
    expect(markAnswer(text(1), { accepted: ["equipment"] }, "equipmemt")).toBe("spelling");
    expect(markAnswer(text(1), { accepted: ["12450"] }, "12540")).toBe("wrong");
    expect(scoreGroups([{ ...text(1), en: "", viNote: "", qs: [{ id: "a", n: 1, prompt: "", accepted: ["equipment"], why: "" }] }], { a: "equipmemt" }).right).toBe(0);
  });
});

describe("ước lượng band", () => {
  it("không có band khi nộp trắng, bỏ dở, đúng quá ít hoặc không phải đề 40 câu", () => {
    for (const skill of ["reading", "listening"] as const) {
      expect(estimateBand(skill, { total: 40, answered: 0, right: 0 })).toBeNull();
      expect(estimateBand(skill, { total: 40, answered: 29, right: 29 })).toBeNull();
      expect(estimateBand(skill, { total: 40, answered: 40, right: 5 })).toBeNull();
      expect(estimateBand(skill, { total: 13, answered: 13, right: 13 })).toBeNull();
    }
  });
  it("khớp các mốc ielts.org công bố", () => {
    const b = (skill: "reading" | "listening", right: number) => estimateBand(skill, { total: 40, answered: 40, right });
    expect([16, 23, 30, 35].map((n) => b("listening", n))).toEqual([5, 6, 7, 8]);
    expect([15, 23, 30, 35].map((n) => b("reading", n))).toEqual([5, 6, 7, 8]);
  });
});

describe("Sổ lỗi từ bài làm", () => {
  const g: QuestionGroup[] = [{ type: "tfng", en: "", viNote: "", qs: [1, 2, 3].map((n) => ({ id: `t-${n}`, n, prompt: `Câu ${n}`, accepted: ["TRUE"], why: "vì thế" })) }];
  const from = { skill: "reading", title: "Bài thử", to: "/reading/rd-001" } as const;
  it("chỉ ghi câu làm sai, bỏ qua câu trống, và gỡ ra khi làm lại đúng", () => {
    saveMisses(from, g, { "t-1": "FALSE", "t-2": "TRUE" });
    expect(list("miss").map((x) => x.id)).toEqual(["t-1"]);
    expect(read<Miss>("miss", "t-1")).toMatchObject({ given: "FALSE", answer: "TRUE", to: "/reading/rd-001" });
    saveMisses(from, g, { "t-1": "TRUE" });
    expect(list("miss")).toEqual([]);
  });
});

describe("trắc nghiệm tạo lúc build", () => {
  it("chỉ số đáp án luôn trỏ đúng nội dung và không dồn vào vị trí đầu", () => {
    const at = [0, 0, 0];
    for (let i = 0; i < 300; i++) {
      const q = mcq(`câu-${i}`, "hỏi", ["đúng", "sai 1", "sai 2"], "đúng", "")!;
      expect(q.options[q.answer]).toBe("đúng");
      at[q.answer]!++;
    }
    for (const n of at) expect(n).toBeGreaterThan(70);
  });
  it("bỏ câu không có đáp án trong danh sách", () => expect(mcq("a", "hỏi", ["x", "y"], "z", "")).toBeNull());
});

describe("đọc file bài nghe", () => {
  const body = (q: string) => `@id ls-99
@title Thử
@section 1
@voices An=af_heart
--- script
An: [1] The room costs forty pounds. | Phòng giá bốn mươi bảng.
--- questions note_completion | 1 |
${q}
@end
`;
  const parse = (q: string) => {
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "nghe-")), "a.txt");
    fs.writeFileSync(f, body(q));
    return parseListening(f);
  };
  it("nối câu hỏi với đúng câu thoại", () => {
    const [u] = parse("1. Cost: ____ pounds = forty / 40 :: nghe thấy forty");
    expect(u!.groups[0]!.qs[0]).toMatchObject({ accepted: ["forty", "40"], line: 0 });
  });
  it("báo lỗi khi đáp án vượt giới hạn từ hoặc chưa chỉ ra chỗ nghe", () => {
    expect(() => parse("1. Cost: ____ = forty whole pounds :: x")).toThrow(/giới hạn từ/);
    expect(() => parse("2. Cost: ____ = forty :: x")).toThrow(/\[2\]/);
  });
});

/* Kiểm tra trên toàn bộ dữ liệu đã build: những điều người học sẽ chạm vào. */
describe("học liệu luyện đề", () => {
  const data = <T>(f: string): T => JSON.parse(fs.readFileSync(`public/data/${f}`, "utf8")) as T;
  type Set = { id: string; title: string; groups: QuestionGroup[]; paras?: { k: string; t: string }[]; lines?: { en: string }[]; audio?: { src: string } };
  let reading: Set[] = [];
  let listening: Set[] = [];
  beforeAll(() => {
    reading = fs.readdirSync("public/data/reading").filter((f) => /^(rd|unseen)/.test(f)).map((f) => data<Set>(`reading/${f}`));
    listening = fs.readdirSync("public/data/listening").filter((f) => f.startsWith("ls-")).map((f) => data<Set>(`listening/${f}`));
  });
  it("mọi đáp án mẫu tự chấm ra đúng, không câu nào thiếu lời giải", () => {
    expect(reading.length).toBeGreaterThan(50);
    expect(listening.length).toBeGreaterThanOrEqual(8);
    for (const s of [...reading, ...listening])
      for (const g of s.groups)
        for (const q of g.qs) {
          for (const a of q.accepted) expect(markAnswer(g, q, a), `${q.id}: ${a}`).toBe("right");
          expect(q.why.length, q.id).toBeGreaterThan(10);
        }
  });
  it("mã câu không trùng nhau", () => {
    const ids = [...reading, ...listening].flatMap((s) => s.groups.flatMap((g) => g.qs.map((q) => q.id)));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("đề đủ 40 câu", () => {
    for (const [file, sets] of [["reading/tests.json", reading], ["listening/tests.json", listening]] as const)
      for (const t of data<TestSummary[]>(file)) expect(t.parts.reduce((a, p) => a + sets.find((s) => s.id === p)!.groups.reduce((b, g) => b + g.qs.length, 0), 0), t.id).toBe(40);
  });
  it("file âm thanh của mọi bài nghe đều có thật", () => {
    for (const s of listening) expect(fs.existsSync(`public${s.audio!.src.split("?")[0]}`), s.id).toBe(true);
  });
  it("mọi mục ngữ pháp có cách dùng kèm ví dụ, cặp đúng sai, bài thử và lỗi hay gặp", () => {
    const { items } = data<{ items: { id: string }[] }>("grammar/index.json");
    for (const { id } of items) {
      const g = data<{ rules: { ex: { en: string; vi: string }[] }[]; examples: unknown[]; quiz: unknown[]; traps: unknown[]; own: unknown }>(`grammar/${id}.json`);
      expect(g.rules.length, id).toBeGreaterThan(0);
      expect(g.rules.every((r) => r.ex.length > 0 && r.ex.every((x) => x.en && x.vi)), id).toBe(true);
      for (const k of ["examples", "quiz", "traps"] as const) expect(g[k].length, `${id} ${k}`).toBeGreaterThan(0);
      expect(g.own, id).toBeTruthy();
    }
  });
});

describe("phiên âm", () => {
  it("giữ nguyên âm đôi /eə/ kiểu Anh và vị trí dấu nhấn", () => {
    expect(toIpa("ʧˈɛː", true)).toBe("tʃeə");
    expect(toIpa("pˈɛːɹᵊnt", true)).toBe("ˈpeərənt");
    expect(toIpa("ʧˈɛɹ", false)).toBe("tʃer");
  });
  it("từ điển không còn ký hiệu nội bộ của nguồn", () => {
    for (const [w, [us, uk]] of Object.entries(JSON.parse(fs.readFileSync("content/learn/dict/ipa.json", "utf8")) as Record<string, [string, string]>)) {
      expect(us + uk, w).not.toMatch(/[ᵻᵊɐɹʤʧAIWYOQT]/);
      expect(uk, w).not.toMatch(/(?:^|[^aeə])e$/);
    }
  });
});

it("tên chủ đề hiện cho người học đều là tiếng Việt, không phải mã nội bộ", () => {
  const names = (f: string, pick: (x: never) => { name: string }[]) => pick(JSON.parse(fs.readFileSync(`public/data/${f}`, "utf8")) as never).map((x) => x.name);
  const all = [...names("vocab/index.json", (x) => x), ...names("topics/index.json", (x) => x), ...names("phrases/index.json", (x) => x), ...names("speaking/index.json", (x: { p1: { name: string }[]; p3: { name: string }[] }) => [...x.p1, ...x.p3])];
  // Mã chưa có tên sẽ hiện thành tiếng Anh không dấu, trừ vài tên vốn không có dấu.
  expect(all.filter((n) => n === n.normalize("NFD").replace(/\p{M}|[đĐ]/gu, "") && !["Kinh doanh", "Internet"].includes(n))).toEqual([]);
});
