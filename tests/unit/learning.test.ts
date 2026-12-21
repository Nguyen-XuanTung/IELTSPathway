import { describe, expect, it } from "vitest";
import { diffWords, judge, looksLikeSentence, normalise } from "../../shared/domain/answers";
import { clozeOf, isSecure, newCard, nextTask, review } from "../../shared/domain/cards";
import { findTarget, inflections, lemmaCandidates } from "../../shared/domain/morph";

const cut = (s: string, t: string) => {
  const r = findTarget(s, t);
  return r && s.slice(...r);
};

describe("tìm từ trong câu", () => {
  it.each([
    ["I ran into my old teacher at the market.", "run into someone", "ran into"],
    ["Sorry, I'm stuck in traffic.", "be stuck in traffic", "'m stuck in traffic"],
    ["I hate getting stuck in traffic after work.", "be stuck in traffic", "stuck in traffic"],
    ["My phone keeps freezing.", "keep + -ing", "keeps"],
    ["She realised her dream.", "realise", "realised"],
    ["He is planning a trip.", "plan", "planning"],
    ["They tried again.", "try", "tried"],
  ])("%s | %s", (sentence, target, found) => {
    expect(cut(sentence, target)).toBe(found);
  });
  it("không nhận nhầm từ khác", () => {
    expect(cut("The category is wide.", "cat")).toBeNull();
    expect(cut("We met at noon.", "run into someone")).toBeNull();
  });
  it("đưa dạng đã chia về từ gốc", () => {
    expect(lemmaCandidates("children")).toContain("child");
    expect(lemmaCandidates("studies")).toContain("study");
    expect(lemmaCandidates("stopped")).toContain("stop");
    expect(lemmaCandidates("making")).toContain("make");
    expect(lemmaCandidates("lying")).toContain("lie");
    expect(lemmaCandidates("teacher's")).toContain("teacher");
    expect(inflections("study")).toEqual(expect.arrayContaining(["studies", "studied", "studying"]));
  });
});

describe("chấm câu trả lời gõ tay", () => {
  it("bỏ qua hoa thường, dấu câu, dạng rút gọn và chính tả Anh/Mỹ", () => {
    expect(judge("i am stuck in traffic", "I'm stuck in traffic.")).toBe("right");
    expect(judge("I realized it", "I realised it.")).toBe("right");
    expect(judge("twenty minutes", "20 minutes")).toBe("right");
    expect(normalise("$2,500")).toBe("$2500");
  });
  it("phân biệt gần đúng với sai", () => {
    expect(judge("achive", "achieve")).toBe("close");
    expect(judge("zzzz", "achieve")).toBe("wrong");
    expect(judge("", "achieve")).toBe("wrong");
    expect(judge("lend", "borrow")).toBe("wrong");
  });
  it("chỉ ra từng từ thiếu, thừa và sai khi chép chính tả", () => {
    const d = diffWords("Nothing moving I think there was a accident", "Nothing is moving. I think there was an accident.");
    expect(d.tokens.filter((t) => t.state === "missing").map((t) => t.text)).toEqual(["is", "an"]);
    expect(d.right).toBe(7);
    expect(diffWords("", "Hello there.").right).toBe(0);
  });
  it("không chấp nhận chữ gõ bừa là một câu", () => {
    expect(looksLikeSentence("asdf asdf asdf asdf asdf")).toBe(false);
    expect(looksLikeSentence("banana curriculum sleep wrong")).toBe(false);
    expect(looksLikeSentence("I ran into my cousin at the station.")).toBe(true);
  });
});

describe("thẻ ôn", () => {
  const card = () =>
    newCard("w:borrow", {
      en: "borrow", vi: "mượn", type: "item",
      examples: [{ en: "Can I borrow your pen?", vi: "Cho mình mượn bút nhé?", src: "/audio/w/borrow.mp3", t: [1, 2] }],
    }, new Date("2026-01-01T08:00:00Z"));

  it("bắt đầu bằng nhận ra nghĩa, rồi mới tới điền câu, nghe, nhớ lại và tự dùng", () => {
    let c = card();
    const seen: string[] = [];
    for (let d = 1; d <= 5; d++) {
      const task = nextTask(c);
      seen.push(task);
      c = review(c, task, 3, new Date(Date.UTC(2026, 0, d * 5)));
    }
    expect(seen).toEqual(["meaning", "cloze", "listen", "recall", "use"]);
  });
  it("trả lời sai thì quay về câu dễ hơn và hẹn ôn trong một ngày", () => {
    const c = review(card(), "meaning", 1, new Date("2026-01-01T08:00:00Z"));
    expect(nextTask(c)).toBe("cloze");
    expect(c.memory.scheduledDays).toBe(1);
  });
  it("không coi là nhớ chắc nếu chỉ nhận ra nghĩa hoặc mới ôn trong một ngày", () => {
    let c = card();
    for (let i = 0; i < 6; i++) c = review(c, "meaning", 4, new Date(Date.UTC(2026, i, 1)));
    expect(isSecure(c)).toBe(false);
    let d = card();
    for (let i = 0; i < 6; i++) d = review(d, "cloze", 4, new Date(Date.UTC(2026, 0, 1, i)));
    expect(isSecure(d)).toBe(false);
    let e = card();
    for (let i = 0; i < 4; i++) e = review(e, "cloze", 3, new Date(Date.UTC(2026, i, 1)));
    expect(isSecure(e)).toBe(true);
  });
  it("tạo được chỗ trống từ câu ví dụ", () => {
    const [c] = clozeOf(card());
    expect(c!.example.en.slice(...c!.range)).toBe("borrow");
  });
});
