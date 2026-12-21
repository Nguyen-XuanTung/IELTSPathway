import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findLanguageHints, LANGUAGE_RULE_IDS } from "../../shared/domain/languageCheck";

/** Mỗi dòng: câu sai, quy tắc phải bắt, đoạn gợi ý phải có. */
const WRONG: [string, string, string | null][] = [
  ["I am agree with this idea.", "be-agree", "I agree"],
  ["I'm not agree with him.", "be-agree", "I don't agree"],
  ["I am go to school by bus.", "be-plus-base-verb", "I go"],
  ["Children is go to school.", "plural-be-base-verb", "Children go"],
  ["They was go home at six.", "was-plus-base-verb", null],
  ["She doesn't likes coffee.", "do-not-s", "doesn't like"],
  ["Does she likes coffee?", "do-question-s", "Does she like"],
  ["Technology can helps students.", "modal-s", "Technology can help"],
  ["He don't like it.", "he-dont", "He doesn't"],
  ["I love my hometown because it have many trees.", "he-dont", "it has"],
  ["My mother work in a hospital.", "my-mother-have", "My mother works"],
  ["Children is the future.", "plural-is", "Children are"],
  ["I think so because people has more money now.", "plural-is", "people have"],
  ["I know many people who has two jobs.", "people-who-is", "people who have"],
  ["I didn't went to the party.", "did-past", "didn't go"],
  ["She did not wanted to leave.", "did-past", "did not want"],
  ["I have went there twice.", "have-past", "I have gone"],
  ["I want to bought a new phone.", "to-past", "to buy"],
  ["The government must to change the law.", "must-to", "must change"],
  ["I can able to swim.", "can-able", null],
  ["Life is more easier now.", "double-comparative", "easier"],
  ["It is the most cheapest shop here.", "double-superlative", "cheapest"],
  ["Yes, I very like my hometown.", "very-like", "I really like"],
  ["We discussed about the plan.", "discuss-about", "discussed"],
  ["It depends of the weather.", "depend-of", "depends on"],
  ["She is interested about music.", "interested-about", "interested in"],
  ["He is good in English.", "good-in-english", "good at English"],
  ["According to me, this is wrong.", "according-to-me", "In my opinion"],
  ["Although it was late, but we kept working.", "although-but", null],
  ["Because it was raining, so we stayed home.", "because-so", null],
  ["He gave me many advices.", "uncountable-plural", "advice"],
  ["Many researches show the same result.", "researches-noun", "Many studies"],
  ["I need an advice about my job.", "a-uncountable", "advice"],
  ["She ate a apple.", "a-before-vowel", "an apple"],
  ["It takes a hour.", "a-before-hour", "an hour"],
  ["He is an teacher.", "an-before-consonant", "a teacher"],
  ["We went to to the market.", "repeated-word", "to"],
  ["Yesterday i went home early.", "lowercase-i", "I"],
  ["There is many cafes near my house.", "there-is-many", "there are many"],
  ["I have 20 years old.", "have-years-old", "I am 20 years old"],
  ["In the other hand, it is expensive.", "in-the-other-hand", "On the other hand"],
  ["My parents let me to travel alone.", "let-to", "let me"],
  ["She suggested me to rest.", "suggest-me-to", "advised me to"],
  ["Can you explain me this word?", "explain-me", "explain to me"],
  ["I look forward to hear from you.", "look-forward-base", "look forward to hearing"],
  ["He used to waking up early.", "subject-used-to-ing", null],
  ["I enjoy to read at night.", "enjoy-to", null],
  ["Everyday I walk to work.", "everyday-adverb", "Every day"],
  ["Nowaday people are busy.", "nowaday", "Nowadays"],
  ["The goverment should act.", "misspelling", "government"],
];

/** Câu đúng nhưng trông giống lỗi. Bản cũ từng bắt nhầm ba câu đầu. */
const CORRECT = [
  "She researches climate change.",
  "Technology has changed our lives.",
  "People are becoming more dependent on technology.",
  "The way he does it makes me happy. What he does works. The will makes no mention of it.",
  "All you need to do is go home. What people need is take-away food.",
  "Books are read by children, and we are live on air. It does not always work.",
  "She researches how children learn because tuition is so expensive.",
  "Since the pandemic, parents have become so used to online classes.",
  "The gap was very small, and the change was very important.",
  "One of the people who is waiting outside is my uncle.",
  "The number of people is growing.",
  "Helping people is her job.",
  "I didn't need the umbrella, and we didn't succeed at first.",
  "Does she have a car? Did he go home?",
  "The more easily you sleep, the better. Once more better weather arrived.",
  "I have never had an opportunity like this, and an hour is enough.",
  "A university, a useful tool, a European city and a one-way street.",
  "An MP, an FBI agent and an honest answer.",
  "Because of the rain, so many people stayed home.",
  "He used to bring lunch, and he used to sing.",
  "Everything we have seen is good. They have come home.",
  "He does what he can to help. There is a strong will to change.",
  "The report mentions about 20 cases, and we discussed half of them.",
  "Children's books are popular. My parents' friends have arrived.",
  "I am thinking of going. They are like brothers.",
  "Let me explain. It explains me better than any test.".replace(" It explains me better than any test.", ""),
  "Indigenous peoples have lived here for centuries.",
  "Although it rained, we went out. I was tired, but I finished it.",
  "It is an information desk, and he is a research assistant.",
];

describe("findLanguageHints", () => {
  it.each(WRONG)("bắt được lỗi trong: %s", (sentence, ruleId, suggestion) => {
    const hints = findLanguageHints(sentence);
    expect(hints.map((h) => h.ruleId)).toContain(ruleId);
    if (suggestion !== null) {
      expect(hints.find((h) => h.ruleId === ruleId)!.suggestion).toBe(suggestion);
    }
  });

  it("mỗi quy tắc đều có ít nhất một câu thử", () => {
    expect([...new Set(WRONG.map((w) => w[1]))].sort()).toEqual([...LANGUAGE_RULE_IDS].sort());
  });

  it.each(CORRECT)("không bắt nhầm câu đúng: %s", (sentence) => {
    expect(findLanguageHints(sentence)).toEqual([]);
  });

  it.each([
    ["Children is go to school.", "Children go to school."],
    ["She doesn't likes coffee.", "She doesn't like coffee."],
    ["She don't likes coffee.", "She doesn't like coffee."],
    ["He don't has a car.", "He doesn't have a car."],
    ["Many people is think so.", "Many people think so."],
    ["My mother have went to Hanoi.", "My mother has gone to Hanoi."],
    ["Students has went home.", "Students have gone home."],
    ["I am agree, but he don't likes it.", "I agree, but he doesn't like it."],
  ])("thay hết gợi ý vào thì câu phải đúng: %s", (wrong, right) => {
    const hints = findLanguageHints(wrong);
    let out = wrong;
    for (const h of [...hints].reverse()) if (h.suggestion !== null) out = out.slice(0, h.start) + h.suggestion + out.slice(h.end);
    expect(out).toBe(right);
  });

  it("không chắc thì chỉ giải thích, không đưa câu thay thế còn sai", () => {
    const [h, ...rest] = findLanguageHints("They was go to the park yesterday.");
    expect(rest).toEqual([]);
    expect(h!.suggestion).toBeNull();
    expect(h!.reasonVi).toContain("was/were");
  });

  it("áp dụng gợi ý rồi soát lại thì chỗ vừa sửa không còn bị báo", () => {
    for (const [sentence] of WRONG) {
      for (const h of findLanguageHints(sentence)) {
        if (h.suggestion === null || /[()+…]|, hoặc/.test(h.suggestion)) continue;
        const fixed = sentence.slice(0, h.start) + h.suggestion + sentence.slice(h.end);
        const still = findLanguageHints(fixed).filter((x) => x.start < h.start + h.suggestion!.length && x.end > h.start);
        expect(still, fixed).toEqual([]);
      }
    }
  });

  it("vị trí đánh dấu khớp với đoạn chữ", () => {
    const text = "We met. Although it was late, but we kept working. He don't care.";
    for (const h of findLanguageHints(text)) expect(text.slice(h.start, h.end)).toBe(h.text);
  });

  it("không báo lỗi trên bài mẫu, bài đọc và truyện của dự án", () => {
    const files = [
      "content/writing-task1", "content/writing-task2", "content/reading", "content/speaking/part1",
      "content/speaking/part2", "content/speaking/part3", "content/discovery/stories",
      "content/discovery/serials", "content/discovery/world", "content/discovery/what-if",
      "content/discovery/shadowing", "content/vocabulary",
    ].flatMap((dir) =>
      fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => path.join(dir, f)),
    );
    const keys = /^(naturalModelEn|modelBand75En|text|originalEn|exampleEn|textEn)$/;
    const found: string[] = [];
    let words = 0;
    const visit = (value: unknown, key: string): void => {
      if (typeof value === "string") {
        if (!keys.test(key)) return;
        words += value.split(/\s+/).length;
        for (const h of findLanguageHints(value)) found.push(`${h.ruleId}: ${h.text}`);
      } else if (Array.isArray(value)) value.forEach((v) => visit(v, key));
      else if (value && typeof value === "object")
        Object.entries(value).forEach(([k, v]) => visit(v, k));
    };
    for (const f of files) visit(JSON.parse(fs.readFileSync(f, "utf8")), "");
    expect(words).toBeGreaterThan(300_000);
    expect(found).toEqual([]);
  });
});
