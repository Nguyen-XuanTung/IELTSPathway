/**
 * Gợi ý ngôn ngữ chạy trên máy người học.
 *
 * Nguyên tắc: thà bỏ sót còn hơn bắt nhầm. Mỗi quy tắc chỉ nhận một lỗi gần như
 * không thể đúng trong ngữ cảnh nào khác, và được thử trên toàn bộ văn bản tiếng
 * Anh đúng của dự án (xem tests/unit/languageCheck.test.ts). Kết quả chỉ là gợi ý:
 * không chấm điểm và không tự lưu vào sổ lỗi.
 *
 * Gợi ý thay thế luôn được thử lại: chỗ vừa sửa mà vẫn còn lỗi thì gộp thành một lần
 * sửa trọn vẹn, còn không chắc thì chỉ giải thích, không đưa câu thay thế.
 */

export interface LanguageHint {
  ruleId: string;
  start: number;
  end: number;
  text: string;
  suggestion: string | null;
  reasonVi: string;
}

interface Rule {
  id: string;
  pattern: RegExp;
  /** Nhóm bắt chứa phần cần đánh dấu. Mặc định là cả đoạn khớp. */
  group?: string;
  suggest: (m: RegExpExecArray) => string | null;
  reasonVi: string;
  accept?: (m: RegExpExecArray, text: string) => boolean;
}

// Đầu câu, hoặc ngay sau từ nối mở một mệnh đề mới.
const CLAUSE_START = String.raw`(?:^|[.!?;:]\s+|\n\s*|\b(?:because|but|although|when|while|if|and)\s+)`;
const SENTENCE_START = String.raw`(?:^|[.!?]\s+|\n\s*)`;

const BASE_TO_S: Record<string, string> = {
  have: "has", go: "goes", do: "does", like: "likes", want: "wants", need: "needs", make: "makes",
  work: "works", live: "lives", study: "studies", think: "thinks", know: "knows", take: "takes",
  get: "gets", help: "helps", play: "plays", eat: "eats", love: "loves", teach: "teaches",
  speak: "speaks", cook: "cooks", "don't": "doesn't", "do not": "does not",
};
const BASE_VERBS = Object.keys(BASE_TO_S)
  .sort((a, b) => b.length - a.length)
  .join("|");

/**
 * Động từ không bao giờ đứng ngay sau am/is/are ở dạng nguyên mẫu. Bỏ read, run, cut, put, live, open
 * vì chúng có thể là bị động hoặc tính từ ("books are read", "we are live").
 */
const AFTER_BE = "go|want|have|eat|think|know|need|make|take|see|learn|study|play|speak|teach|buy|spend|enjoy|depend|believe|prefer|choose|give|understand|write|watch|listen|travel|use|follow|contain|require|include";
/** Dạng thêm -s của động từ thường gặp, trỏ về nguyên mẫu. */
const S_FORMS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(BASE_TO_S).filter(([b]) => !b.includes(" ") && !b.includes("'")).map(([b, x]) => [x, b])),
  ...Object.fromEntries(AFTER_BE.split("|").filter((b) => !(b in BASE_TO_S)).map((b) => [/(?:ch|sh|s|x|o)$/.test(b) ? `${b}es` : /[^aeiou]y$/.test(b) ? `${b.slice(0, -1)}ies` : `${b}s`, b])),
  comes: "come", gives: "give", uses: "use", reads: "read", runs: "run", looks: "look", feels: "feel", seems: "seem", becomes: "become",
  allows: "allow", causes: "cause", affects: "affect", provides: "provide", improves: "improve", increases: "increase", wakes: "wake", sleeps: "sleep",
  drinks: "drink", drives: "drive", stays: "stay", starts: "start", finishes: "finish", says: "say", tells: "tell", asks: "ask", leaves: "leave", pays: "pay",
};
const S_VERBS = Object.keys(S_FORMS).sort((a, b) => b.length - a.length).join("|");
const PLURAL = "children|people|students|men|women|parents|teenagers|adults|workers|teachers";

const S_TO_BASE: Record<string, string> = {
  is: "are", was: "were", has: "have", does: "do", "doesn't": "don't", goes: "go", likes: "like",
  thinks: "think", wants: "want", needs: "need", works: "work", lives: "live",
};

const PAST_TO_BASE: Record<string, string> = {
  went: "go", saw: "see", ate: "eat", came: "come", took: "take", gave: "give", wrote: "write",
  bought: "buy", brought: "bring", thought: "think", knew: "know", spoke: "speak", found: "find",
  told: "tell", said: "say", got: "get", made: "make", met: "meet", slept: "sleep", left: "leave",
  had: "have", was: "be", were: "be", felt: "feel", kept: "keep", paid: "pay", sold: "sell",
  began: "begin", forgot: "forget", chose: "choose", drove: "drive", understood: "understand",
};
const PAST_TO_PARTICIPLE: Record<string, string> = {
  went: "gone", saw: "seen", ate: "eaten", came: "come", took: "taken", gave: "given",
  wrote: "written", spoke: "spoken", drank: "drunk", began: "begun", broke: "broken",
  chose: "chosen", drove: "driven", forgot: "forgotten", knew: "known", wore: "worn",
};

const ED_BASE_VERBS = new Set([
  "need", "feed", "bleed", "speed", "succeed", "exceed", "proceed", "breed", "embed", "shed",
  "heed", "seed", "weed", "plead", "shred", "wed", "bed", "knead",
]);

const COMPARATIVES: Record<string, string> = {
  better: "better", worse: "worse", easier: "easier", harder: "harder", bigger: "bigger",
  smaller: "smaller", faster: "faster", cheaper: "cheaper", cleaner: "cleaner", safer: "safer",
  happier: "happier", healthier: "healthier", stronger: "stronger", higher: "higher",
  lower: "lower", larger: "larger", longer: "longer", older: "older", younger: "younger",
  busier: "busier", closer: "closer",
};
const SUPERLATIVES = [
  "best", "worst", "easiest", "hardest", "biggest", "smallest", "fastest", "cheapest", "cleanest",
  "safest", "happiest", "healthiest", "strongest", "highest", "lowest", "largest", "longest",
  "oldest", "youngest", "busiest",
];

const MISSPELLINGS: Record<string, string> = {
  definately: "definitely", recieve: "receive", recieved: "received", goverment: "government",
  goverments: "governments", enviroment: "environment", enviromental: "environmental",
  seperate: "separate", seperately: "separately", occured: "occurred", begining: "beginning",
  beleive: "believe", belive: "believe", wich: "which", alot: "a lot", untill: "until",
  tommorow: "tomorrow", tomorow: "tomorrow", neccessary: "necessary", necessery: "necessary",
  accomodation: "accommodation", adress: "address", bussiness: "business", busines: "business",
  diffrent: "different", diferent: "different", experiance: "experience", grammer: "grammar",
  knowlege: "knowledge", oppotunity: "opportunity", oportunity: "opportunity", sucess: "success",
  succesful: "successful", successfull: "successful", technolgy: "technology",
  writting: "writing", convinient: "convenient", developement: "development",
  importan: "important", beautifull: "beautiful", usefull: "useful", helpfull: "helpful",
  freind: "friend", freinds: "friends", becuase: "because", beacuse: "because", teh: "the",
  thier: "their", peoples: "people",
};

const UNCOUNTABLE: Record<string, string> = {
  informations: "information", advices: "advice", equipments: "equipment",
  furnitures: "furniture", homeworks: "homework", knowledges: "knowledge",
  softwares: "software", luggages: "luggage", baggages: "baggage", sceneries: "scenery",
  housework: "housework",
};
delete UNCOUNTABLE.housework;

const VOWEL_SOUND_EXCEPTIONS =
  /^(?:uni(?!n|m)|unanim|eu|ewe|one|once|us(?:e|a|u)|ut(?:i|o)|ur(?:i|a)|ubiq|ufo|ukulele|uk|us$)/i;
const SKIP_AFTER_A = new Set([
  "is", "are", "and", "or", "in", "as", "at", "of", "on", "if", "it", "i", "a", "an", "all",
  "also", "any", "even", "only", "above", "about", "after", "against", "under", "until", "am",
]);
const SILENT_H = /^(?:hour|honest|honou?r|heir)/i;

function keepCase(original: string, replacement: string): string {
  const first = original.charAt(0);
  return first && first === first.toUpperCase() && first !== first.toLowerCase()
    ? replacement.charAt(0).toUpperCase() + replacement.slice(1)
    : replacement;
}

const RULES: Rule[] = [
  {
    id: "be-agree",
    pattern: /\b(?<s>I|we|they|you)(?:\s+(?:am|are)|['’](?:m|re))\s+(?<neg>not\s+)?agree\b/gi,
    suggest: (m) => `${m.groups!.s} ${m.groups!.neg ? "don't " : ""}agree`,
    reasonVi: "“Agree” đã là động từ nên không đi cùng am/is/are.",
  },
  {
    id: "be-plus-base-verb",
    pattern:
      new RegExp(`\\b(?<s>I|he|she|we|they)(?:\\s+(?:am|is|are)|['’](?:m|s|re))\\s+(?<v>${AFTER_BE}|come)\\b(?!-)`, "gi"),
    suggest: (m) => {
      const s = m.groups!.s!;
      const v = m.groups!.v!.toLowerCase();
      return `${s} ${/^(he|she)$/i.test(s) ? (Object.keys(S_FORMS).find((x) => S_FORMS[x] === v) ?? `${v}s`) : v}`;
    },
    accept: (m) => !/['’]s/.test(m[0]),
    reasonVi: "Không dùng am/is/are ngay trước động từ nguyên mẫu. Chọn một: “I go” hoặc “I am going”.",
  },
  {
    id: "plural-be-base-verb",
    pattern: new RegExp(`${CLAUSE_START}(?<x>(?<s>(?:(?:many|some|most|these|those|other|a lot of|the|my|our|their)\\s+)?(?:${PLURAL}))\\s+(?:is|are)\\s+(?<v>${AFTER_BE}|come))\\b(?!-)`, "gim"),
    group: "x",
    suggest: (m) => `${m.groups!.s} ${m.groups!.v}`,
    reasonVi: "Không dùng is/are ngay trước động từ nguyên mẫu. Nói thói quen: “Children go to school”. Nói việc đang xảy ra: “Children are going to school”.",
  },
  {
    id: "was-plus-base-verb",
    pattern: new RegExp(`\\b(?:I|he|she|we|they|${PLURAL})\\s+(?:was|were)\\s+(?:${AFTER_BE}|come)\\b(?!-)`, "gi"),
    suggest: () => null,
    reasonVi: "Sau was/were không có động từ nguyên mẫu. Kể việc đã xong thì dùng quá khứ đơn (“they went”), tả việc đang xảy ra lúc đó thì dùng “they were going”.",
  },
  {
    id: "do-not-s",
    pattern: new RegExp(`\\b(?<d>(?:do|does|did)(?:n['’]t|\\s+not))\\s+(?<adv>(?:really|always|often|usually|even|just|only|still)\\s+)?(?<v>${S_VERBS}|has|goes|does)\\b`, "gi"),
    suggest: (m) => `${m.groups!.d} ${m.groups!.adv ?? ""}${S_FORMS[m.groups!.v!.toLowerCase()]}`,
    reasonVi: "Sau don’t/doesn’t/didn’t dùng động từ nguyên mẫu. Đuôi -s đã nằm ở “does” rồi: “She doesn’t like coffee”.",
  },
  {
    id: "do-question-s",
    pattern: new RegExp(`(?:${SENTENCE_START}|\\b(?:what|where|when|why|how|who|which)\\s+)(?<x>(?<d>do|does|did)\\s+(?<s>he|she|they|you|we|${PLURAL})\\s+(?<v>${S_VERBS}))\\b(?=[^.!\\n]*\\?)`, "gim"),
    group: "x",
    suggest: (m) => `${m.groups!.d} ${m.groups!.s} ${S_FORMS[m.groups!.v!.toLowerCase()]}`,
    reasonVi: "Trong câu hỏi đã có do/does/did thì động từ chính về nguyên mẫu: “Does she like coffee?”.",
  },
  {
    id: "modal-s",
    pattern: new RegExp(`\\b(?<s>I|you|he|she|it|we|they|${PLURAL}|technology)\\s+(?<m>(?:can|could|will|would|should|must|may|might)(?:\\s+not)?|can['’]t|cannot|won['’]t|shouldn['’]t|couldn['’]t|wouldn['’]t)\\s+(?<v>${S_VERBS})\\b`, "gi"),
    suggest: (m) => `${m.groups!.s} ${m.groups!.m} ${S_FORMS[m.groups!.v!.toLowerCase()]}`,
    reasonVi: "Sau can, will, should, must… dùng động từ nguyên mẫu, không thêm -s.",
  },
  {
    id: "he-dont",
    pattern: new RegExp(`${CLAUSE_START}(?<x>(?<s>he|she|it)\\s+(?<v>${BASE_VERBS}))\\b`, "gim"),
    group: "x",
    suggest: (m) => `${m.groups!.s} ${BASE_TO_S[m.groups!.v!.toLowerCase()] ?? m.groups!.v}`,
    // "and" có thể nối hai bổ ngữ ("let him and her go"), nên chỉ nhận khi "and" không đứng trước.
    accept: (m) => !/\band\s+(?:he|she|it)\b/i.test(m[0]),
    reasonVi: "Chủ ngữ he/she/it ở hiện tại đơn cần động từ thêm -s/-es (hoặc doesn't, has).",
  },
  {
    id: "my-mother-have",
    pattern: new RegExp(
      `${SENTENCE_START}(?<x>(?<s>(?:My|His|Her|Our|Their)\\s+(?:mother|father|mum|mom|dad|brother|sister|friend|teacher|hometown|school|city|boss|house|job))\\s+(?<v>${BASE_VERBS}))\\b`,
      "gm",
    ),
    group: "x",
    suggest: (m) => `${m.groups!.s} ${BASE_TO_S[m.groups!.v!.toLowerCase()] ?? m.groups!.v}`,
    reasonVi: "Chủ ngữ số ít ở hiện tại đơn cần động từ thêm -s/-es.",
  },
  {
    id: "plural-is",
    pattern: new RegExp(
      `${CLAUSE_START}(?<x>(?<s>(?:(?:many|some|most|these|those|other|a lot of)\\s+)?(?:${PLURAL}|they|we))\\s+(?<v>is|was|has|does|doesn't|goes|likes|thinks|wants|needs|works|lives))\\b`,
      "gim",
    ),
    group: "x",
    suggest: (m) => `${m.groups!.s} ${S_TO_BASE[m.groups!.v!.toLowerCase()]}`,
    reasonVi: "Chủ ngữ số nhiều đi với are/were/have và động từ không thêm -s.",
  },
  {
    id: "people-who-is",
    pattern: /\b(?<s>(?:people|children|students|women|men)\s+who)\s+(?<v>is|was|has|does|doesn't)\b/gi,
    suggest: (m) => `${m.groups!.s} ${S_TO_BASE[m.groups!.v!.toLowerCase()]}`,
    accept: (m, text) => !/\b(?:one|none|each|any)\s+of\s+(?:the|those|these)?\s*(?:\w+\s+)?$/i.test(text.slice(Math.max(0, m.index - 30), m.index)),
    reasonVi: "“Who” thay cho danh từ số nhiều đứng trước nên động từ phải ở dạng số nhiều.",
  },
  {
    id: "did-past",
    pattern: /\b(?<d>did(?:n['’]t|\s+not))\s+(?<v>[a-z]+)\b/gi,
    suggest: (m) => {
      const v = m.groups!.v!.toLowerCase();
      return `${m.groups!.d} ${PAST_TO_BASE[v] ?? v.replace(/ied$/, "y").replace(/(?:([b-df-hj-np-tv-z])\1)ed$/, "$1").replace(/ed$/, "")}`;
    },
    accept: (m) => {
      const v = m.groups!.v!.toLowerCase();
      return v in PAST_TO_BASE || (v.length > 4 && v.endsWith("ed") && !ED_BASE_VERBS.has(v));
    },
    reasonVi: "Sau did/didn't dùng động từ nguyên mẫu, vì did đã mang nghĩa quá khứ.",
  },
  {
    id: "have-past",
    pattern: new RegExp(
      `\\b(?<h>I have|you have|we have|they have|(?:${PLURAL}) have|my \\w+ has|I['’]ve|we['’]ve|they['’]ve|he has|she has|it has|I had|we had|they had|he had|she had)\\s+(?:(?<adv>already|just|never|ever|also)\\s+)?(?<v>${Object.keys(PAST_TO_PARTICIPLE).join("|")})\\b`,
      "gi",
    ),
    suggest: (m) =>
      `${m.groups!.h} ${m.groups!.adv ? `${m.groups!.adv} ` : ""}${PAST_TO_PARTICIPLE[m.groups!.v!.toLowerCase()]}`,
    reasonVi: "Sau have/has/had cần dạng quá khứ phân từ (cột 3), không phải quá khứ đơn.",
  },
  {
    id: "to-past",
    pattern: /\bto\s+(?<v>went|saw|ate|came|took|gave|wrote|bought|brought|knew|spoke|told)\b(?!-)/gi,
    suggest: (m) => `to ${PAST_TO_BASE[m.groups!.v!.toLowerCase()]}`,
    reasonVi: "Sau “to” dùng động từ nguyên mẫu, không chia quá khứ.",
  },
  {
    id: "must-to",
    pattern: /\b(?<m>must|should)\s+to\s+(?<v>[a-z]+)\b/gi,
    suggest: (m) => `${m.groups!.m} ${m.groups!.v}`,
    accept: (m, text) => !/\b(?:a|an|the)\s+$/i.test(text.slice(Math.max(0, m.index - 5), m.index)),
    reasonVi: "Sau must/should dùng động từ nguyên mẫu không có “to”.",
  },
  {
    id: "can-able",
    pattern: /\b(?<m>can|could|will can|will could)\s+(?<a>able\s+to\b|(?<=will can )|(?<=will could ))/gi,
    suggest: (m) => (/^will/i.test(m[0]) ? "will be able to" : `${m.groups!.m} (bỏ “able to”)`),
    reasonVi: "“Can” và “be able to” cùng nghĩa, chỉ dùng một. Nói về tương lai: “will be able to”.",
  },
  {
    id: "double-comparative",
    pattern: new RegExp(`\\bmore\\s+(?<c>${Object.keys(COMPARATIVES).join("|")})\\b(?!-)`, "gi"),
    suggest: (m) => m.groups!.c!,
    accept: (m, text) => {
      const before = text.slice(Math.max(0, m.index - 14), m.index);
      return !/\b(?:once|no|any|what's|the|many|some|for|and)\s+$/i.test(before);
    },
    reasonVi: "Tính từ đã ở dạng so sánh hơn thì không thêm “more”. Muốn nhấn mạnh, dùng “much”.",
  },
  {
    id: "double-superlative",
    pattern: new RegExp(`\\bmost\\s+(?<c>${SUPERLATIVES.join("|")})\\b(?!-)`, "gi"),
    suggest: (m) => m.groups!.c!,
    reasonVi: "Tính từ đã ở dạng so sánh nhất thì không thêm “most”.",
  },
  {
    id: "very-like",
    pattern: /\b(?<s>I|we|they|you|he|she)\s+(?:also\s+)?very\s+(?<v>likes?|loves?|enjoys?|wants?|hates?)\b/gi,
    suggest: (m) => `${m.groups!.s} really ${m.groups!.v}`,
    reasonVi: "“Very” không đứng trước động từ. Dùng “really like” hoặc “like … very much”.",
  },
  {
    id: "discuss-about",
    pattern: /\b(?<v>discuss(?:es|ed|ing)?|mention(?:s|ed|ing)?)\s+about\b(?!\s+(?:\d|half|a (?:dozen|hundred|third|quarter)))/gi,
    suggest: (m) => m.groups!.v!,
    reasonVi: "Động từ này đi thẳng với tân ngữ, không cần “about”.",
  },
  {
    id: "depend-of",
    pattern: /\b(?<v>depend(?:s|ed|ing)?)\s+of\b/gi,
    suggest: (m) => `${m.groups!.v} on`,
    reasonVi: "Cấu trúc đúng là “depend on”.",
  },
  {
    id: "interested-about",
    pattern: /\binterested\s+about\b/gi,
    suggest: () => "interested in",
    reasonVi: "Cấu trúc đúng là “interested in”.",
  },
  {
    id: "good-in-english",
    pattern: /\b(?<a>good|bad)\s+in\s+(?<x>english|maths?|cooking|singing|drawing|swimming)\b(?!\s+(?:class|lessons?|tests?|exams?))/gi,
    suggest: (m) => `${m.groups!.a} at ${m.groups!.x}`,
    reasonVi: "Nói giỏi hoặc kém một việc: “good at / bad at”.",
  },
  {
    id: "according-to-me",
    pattern: /\baccording\s+to\s+(?:me|my\s+(?:opinion|view))\b/gi,
    suggest: (m) => keepCase(m[0], "in my opinion"),
    reasonVi: "“According to” dùng để dẫn nguồn khác. Ý kiến của mình: “in my opinion”.",
  },
  {
    id: "although-but",
    pattern: new RegExp(
      `${SENTENCE_START}(?:Although|Even though|Though)\\s+[^.!?;\\n,]{3,120},\\s*(?<x>but)\\s+(?=I|we|you|he|she|it|they|the|my|there|this|that|many|some|people)`,
      "gm",
    ),
    group: "x",
    suggest: () => "(bỏ “but”)",
    reasonVi: "Tiếng Việt nói “tuy… nhưng…”, còn tiếng Anh chỉ dùng một: “although” hoặc “but”.",
  },
  {
    id: "because-so",
    pattern: new RegExp(
      `${SENTENCE_START}Because\\s+(?!of\\b)[^.!?;\\n,]{3,120},\\s*(?<x>so)\\s+(?=I|we|you|he|she|it|they|the|my|there|this|that|many|some|people)`,
      "gm",
    ),
    group: "x",
    suggest: () => "(bỏ “so”)",
    reasonVi: "Tiếng Việt nói “vì… nên…”, còn tiếng Anh chỉ dùng một: “because” hoặc “so”.",
  },
  {
    id: "uncountable-plural",
    pattern: new RegExp(`\\b(?<w>${Object.keys(UNCOUNTABLE).join("|")})\\b`, "gi"),
    suggest: (m) => keepCase(m[0], UNCOUNTABLE[m.groups!.w!.toLowerCase()]!),
    reasonVi: "Danh từ này không đếm được nên không có dạng số nhiều.",
  },
  {
    id: "researches-noun",
    pattern: /\b(?<d>many|some|these|several|those|various|a lot of|a number of)\s+(?:(?<a>recent|new|scientific|different)\s+)?researches\b/gi,
    suggest: (m) =>
      `${m.groups!.d} ${m.groups!.a ? `${m.groups!.a} ` : ""}studies`,
    reasonVi: "Khi là danh từ, “research” thường không đếm được. Muốn đếm, dùng “studies”.",
  },
  {
    id: "a-uncountable",
    pattern:
      /\b(?<d>an|a)\s+(?:(?<adj>good|useful|important|new|great)\s+)?(?<w>information|advice|equipment|furniture|homework|luggage|research)(?=\s*[.,;!?]|\s+(?:about|for|that|which|is|was|from|on|to|and)\b)/gi,
    suggest: (m) => `${m.groups!.adj ? `${m.groups!.adj} ` : ""}${m.groups!.w}`,
    reasonVi: "Danh từ này không đếm được nên không đi với a/an. Có thể nói “a piece of …”.",
  },
  {
    id: "a-before-vowel",
    pattern: /\b(?<d>a)\s+(?<w>[aeiou][a-z]{2,})\b/g,
    suggest: (m) => `an ${m.groups!.w}`,
    accept: (m) => !SKIP_AFTER_A.has(m.groups!.w!) && !VOWEL_SOUND_EXCEPTIONS.test(m.groups!.w!),
    reasonVi: "Trước âm nguyên âm dùng “an”.",
  },
  {
    id: "a-before-hour",
    pattern: /\ba\s+(?<w>hours?|honest|honou?r|heir)\b/g,
    suggest: (m) => `an ${m.groups!.w}`,
    reasonVi: "Chữ h ở đầu từ này là âm câm, nên dùng “an”.",
  },
  {
    id: "an-before-consonant",
    pattern: /\ban\s+(?<w>[b-df-hj-np-tv-z][a-z]{2,})\b/g,
    suggest: (m) => `a ${m.groups!.w}`,
    accept: (m) => !SILENT_H.test(m.groups!.w!) && !/^(?:historic|hotel|hypoth|herb)/i.test(m.groups!.w!),
    reasonVi: "Trước âm phụ âm dùng “a”.",
  },
  {
    id: "repeated-word",
    pattern: /\b(?<w>the|an|to|of|and|for|with|we|they|are|my)\s+\k<w>\b/gi,
    suggest: (m) => m.groups!.w!,
    reasonVi: "Từ này bị lặp hai lần liền nhau.",
  },
  {
    id: "lowercase-i",
    pattern: /(?<=^|\s)(?<w>i)(?=['’](?:m|ve|ll|d)\b|\s+(?:am|was|have|had|think|like|want|can|will|would|do|don't|go|went|live|love|need|really|also|feel|believe|usually|often)\b)/g,
    suggest: () => "I",
    reasonVi: "“I” luôn viết hoa.",
  },
  {
    id: "there-is-many",
    pattern: /\bthere\s+is\s+(?<q>many|several|two|three|four|five)\b(?!-)/gi,
    suggest: (m) => `there are ${m.groups!.q}`,
    reasonVi: "Theo sau là danh từ số nhiều nên dùng “there are”.",
  },
  {
    id: "have-years-old",
    pattern: /\bI\s+have\s+(?<n>\d{1,2}|[a-z]+(?:-[a-z]+)?)\s+years\s+old\b/gi,
    suggest: (m) => `I am ${m.groups!.n} years old`,
    reasonVi: "Nói tuổi bằng “be”: I am … years old.",
  },
  {
    id: "in-the-other-hand",
    pattern: new RegExp(`${SENTENCE_START}(?<x>In the other hand),`, "gm"),
    group: "x",
    suggest: () => "On the other hand",
    reasonVi: "Cụm cố định là “on the other hand”.",
  },
  {
    id: "let-to",
    pattern: /\b(?<v>let|lets)\s+(?<o>me|us|him|them|you)\s+to\b/gi,
    suggest: (m) => `${m.groups!.v} ${m.groups!.o}`,
    reasonVi: "Sau “let + người” dùng động từ nguyên mẫu không có “to”.",
  },
  {
    id: "suggest-me-to",
    pattern: /\bsuggest(?<t>s|ed)?\s+(?<o>me|us|him|them|you)\s+to\b/gi,
    suggest: (m) => `advise${m.groups!.t === "ed" ? "d" : (m.groups!.t ?? "")} ${m.groups!.o} to`,
    reasonVi: "“Suggest” không đi với “someone to do”. Dùng “advise me to…” hoặc “suggest that I…”.",
  },
  {
    id: "explain-me",
    pattern: /\bexplain(?<t>s|ed)?\s+(?<o>me)\b(?!\s+to)/gi,
    suggest: (m) => `explain${m.groups!.t ?? ""} to ${m.groups!.o}`,
    reasonVi: "“Explain” cần “to” trước người nghe: explain something to me.",
  },
  {
    id: "look-forward-base",
    pattern: /\b(?<v>look(?:ing|s)?\s+forward\s+to)\s+(?<b>see|hear|meet|work|visit|receive|join|learn|talk)\b/gi,
    suggest: (m) => `${m.groups!.v} ${m.groups!.b}ing`,
    accept: (m, text) => !/^\s*(?:experience|place|day)/i.test(text.slice(m.index + m[0].length)),
    reasonVi: "Trong “look forward to”, “to” là giới từ nên động từ theo sau thêm -ing.",
  },
  {
    id: "subject-used-to-ing",
    pattern: /\b(?<s>I|we|they|he|she)\s+used\s+to\s+(?<v>[a-z]{2,}ing)\b/gi,
    suggest: (m) => `${m.groups!.s} used to (động từ nguyên mẫu), hoặc ${m.groups!.s} ${/^(he|she)$/i.test(m.groups!.s!) ? "is" : m.groups!.s === "I" ? "am" : "are"} used to ${m.groups!.v}`,
    accept: (m) => !/^(?:bring|sing|ring|swing|cling|fling|sting|string|spring|wring)$/i.test(m.groups!.v!),
    reasonVi: "“Used to + nguyên mẫu” là thói quen đã bỏ. “Be used to + -ing” là đã quen với việc gì.",
  },
  {
    id: "enjoy-to",
    pattern: /\b(?<v>enjoy|enjoys|enjoyed|avoid|avoids|avoided)\s+to\s+(?<b>[a-z]+)\b/gi,
    suggest: (m) => `${m.groups!.v} + -ing`,
    reasonVi: "Sau enjoy/avoid dùng động từ thêm -ing.",
  },
  {
    id: "everyday-adverb",
    pattern: new RegExp(`${SENTENCE_START}(?<x>Everyday),?\\s+(?=(?:I|we|he|she|they|my|people)\\b)`, "gm"),
    group: "x",
    suggest: () => "Every day",
    reasonVi: "“Every day” (hai chữ) là trạng từ. “Everyday” (một chữ) là tính từ, ví dụ “everyday life”.",
  },
  {
    id: "nowaday",
    pattern: /\bnowaday\b/gi,
    suggest: (m) => keepCase(m[0], "nowadays"),
    reasonVi: "Từ đúng là “nowadays”, luôn có -s.",
  },
  {
    id: "misspelling",
    pattern: new RegExp(`\\b(?<w>${Object.keys(MISSPELLINGS).join("|")})\\b`, "gi"),
    suggest: (m) => keepCase(m[0], MISSPELLINGS[m.groups!.w!.toLowerCase()]!),
    // "peoples" đúng khi nói về các dân tộc.
    accept: (m, text) =>
      m[0].toLowerCase() !== "peoples" ||
      !/\b(?:indigenous|native|ethnic|of|these|different)\s+$/i.test(text.slice(Math.max(0, m.index - 14), m.index)),
    reasonVi: "Có vẻ sai chính tả.",
  },
];

export const LANGUAGE_RULE_IDS = RULES.map((r) => r.id);

function rawHints(text: string): LanguageHint[] {
  const hints: LanguageHint[] = [];
  for (const rule of RULES) {
    rule.pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.pattern.exec(text))) {
      if (m[0].length === 0) {
        rule.pattern.lastIndex++;
        continue;
      }
      if (rule.accept && !rule.accept(m, text)) continue;
      const piece = rule.group ? (m.groups?.[rule.group] ?? m[0]) : m[0];
      const start = m.index + (rule.group ? m[0].lastIndexOf(piece) : 0);
      hints.push({ ruleId: rule.id, start, end: start + piece.length, text: piece, suggestion: rule.suggest(m), reasonVi: rule.reasonVi });
    }
  }
  return hints.sort((a, b) => a.start - b.start || b.end - a.end);
}

/** Gợi ý là chữ thay thẳng vào bài được, không phải lời hướng dẫn như “(bỏ but)”. */
const replaceable = (s: string | null): s is string => s !== null && !/[()+…]|, hoặc/.test(s);

/** Thử thay gợi ý vào bài. Chỗ vừa thay còn lỗi thì sửa tiếp cho trọn, không sửa được thì chỉ giữ lời giải thích. */
function complete(text: string, h: LanguageHint): LanguageHint {
  if (!replaceable(h.suggestion)) return h;
  let { start, end, suggestion } = h as LanguageHint & { suggestion: string };
  const reasons = [h.reasonVi];
  const done = (final: string | null): LanguageHint => ({ ...h, start, end, text: text.slice(start, end), suggestion: final, reasonVi: [...new Set(reasons)].join(" ") });
  for (let round = 0; round < 4; round++) {
    const next = text.slice(0, start) + suggestion + text.slice(end);
    const stop = start + suggestion.length;
    const left = rawHints(next).find((x) => x.start < stop && x.end > start);
    if (!left) return done(suggestion);
    reasons.push(left.reasonVi);
    const from = Math.min(start, left.start);
    const to = Math.max(stop, left.end);
    end += to - stop;
    start = from;
    if (!replaceable(left.suggestion)) return done(null);
    suggestion = next.slice(from, left.start) + left.suggestion + next.slice(left.end, to);
  }
  return done(null);
}

export function findLanguageHints(text: string): LanguageHint[] {
  // Hai quy tắc chạm cùng một đoạn: giữ gợi ý bao trùm, tránh báo hai lần một lỗi.
  const kept: LanguageHint[] = [];
  for (const raw of rawHints(text)) {
    if (kept.length && raw.start < kept[kept.length - 1]!.end) continue;
    kept.push(complete(text, raw));
  }
  return kept;
}
