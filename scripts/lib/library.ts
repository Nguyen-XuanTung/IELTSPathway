/** Dựng toàn bộ kho luyện IELTS từ học liệu trong content/. */
import { topicName, TOPICS, VOCAB_TOPIC } from "../../shared/domain/topics.js";
import { convertExplore } from "./convert/explore.js";
import { convertExercises, convertGrammar, convertPhrases, convertVocab } from "./convert/language.js";
import { loadReading, summary } from "./convert/reading.js";
import { convertSpeaking } from "./convert/speaking.js";
import { convertWriting } from "./convert/writing.js";
import { readBatches, readJson, type Write } from "./io.js";
import { readGuide } from "./guide-text.js";
import { deepNoBand } from "./no-band.js";

export interface SearchItem {
  t: string;
  s: string;
  k: string;
  to: string;
}
type Any = Record<string, unknown>;

/** Part 1 có tên chủ đề riêng, nối về chủ đề chung để trang chủ đề gom đủ. */
const P1_TO_TOPIC: Record<string, string> = {
  hometown: "hometown", accommodation: "accommodation", work: "work_and_employment", studies: "daily_study", "daily-routine": "daily_routines", "morning-habits": "daily_routines", weekends: "hobbies", family: "family", friends: "friends", neighbours: "friends",
  cooking: "food_and_diet", "food-and-restaurants": "food_and_diet", "tea-and-coffee": "food_and_diet", shopping: "shopping", "online-shopping": "shopping", clothes_fashion: "clothing", shoes: "clothing", weather_seasons: "weather", rain: "weather", sunlight: "weather",
  public_transport: "local_commuting", driving_bicycles: "local_commuting", walking: "local_commuting", travel_holidays: "tourism", maps_navigation: "tourism", reading_books: "books", newspapers_news: "media", music: "music", singing: "music", films_cinema: "media", photography: "art", "art-museums": "art",
  "sports-exercise": "sports", swimming: "sports", "parks-gardens": "environment", "trees-plants": "environment", "pets-animals": "animals", wildlife: "animals", "technology-smartphones": "technology", "social-media": "social_media", "emails-messaging": "social_media", television: "media", "video-games": "hobbies",
  concentration: "daily_study", "time-management": "daily_routines", punctuality: "daily_routines", patience: "mental_health", "gifts-and-presents": "gifts", "festivals-and-celebrations": "festivals", birthdays: "festivals", "numbers-and-maths": "education", "science-in-school": "science", history: "history", languages: "education", colours: "art",
  handwriting: "education", recycling: "environment", "noise-and-quiet-places": "urbanisation", study: "daily_study", weather: "weather", reading: "books", food: "food_and_diet", transport: "local_commuting", hobbies: "hobbies", gifts: "gifts", internet: "technology", travelling: "tourism", holidays: "tourism", art: "art", sports: "sports", movies: "media", technology: "technology",
};

export function buildLibrary({ write: rawWrite, problems, ipa, rankOf }: { write: Write; problems: string[]; ipa: Record<string, [string, string]>; rankOf: (w: string) => number }): { search: SearchItem[]; vocabLink: Map<string, string> } {
  const write: Write = (file, data) => rawWrite(file, deepNoBand(data));
  const { passages, tests } = loadReading(problems);
  for (const p of passages) write(`reading/${p.id}.json`, p);
  write("reading/index.json", passages.map(summary));
  write("reading/tests.json", tests);
  write("reading/skills.json", readJson<Any[]>("content/reading/skill-drills.json").map((s) => ({
    id: s.id, title: (s.title as string).replace(/\s*\(.*\)$/, ""), how: s.explanationVi, trap: s.pitfallVi,
    items: (s.items as Any[]).map((i) => ({ text: i.miniTextEn, ask: i.questionPrompt, options: i.options ?? [], accepted: i.acceptedAnswers, why: i.explanationVi })),
  })));

  write("reading/guides.json", readJson("content/learn/guides/reading.json"));
  write("listening/guides.json", readJson("content/learn/guides/listening.json"));

  // Trang "Lập luận cho thuyết phục": phần "bai-mau" ghi chú từng đoạn của vài bài tham khảo,
  // gắn luôn vào file đề để hiện ngay dưới bài trong trang đề.
  const argue = readGuide("content/learn/writing/lap-luan.txt", problems, {
    "doc-de": { "-": 2 }, "cau-chu-de": { x: 2, v: 2, "!": 1 }, "giai-thich": { "+": 3, x: 3, "!": 1 }, "lap-luan-yeu": { x: 2, v: 2, "!": 1 }, "bai-mau": { p: 3 },
  });
  const paraNotes = new Map((argue.find((s) => s.id === "bai-mau")?.items ?? []).map((it) => [
    `writing/${it.head[0]}.json`, it.lines.filter((l) => l.k === "p").map(({ parts: [does = "", strong = "", better = ""] }) => ({ does, strong, better })),
  ]));
  const writeWriting: Write = (file, data) => {
    const notes = paraNotes.get(file);
    if (!notes) return write(file, data);
    paraNotes.delete(file);
    const n = new Set((data as { model: { p: number }[] }).model.map((s) => s.p)).size;
    if (n !== notes.length) problems.push(`lap-luan.txt: ${file} có ${n} đoạn nhưng ${notes.length} dòng ghi chú`);
    write(file, { ...(data as object), paras: notes });
  };
  const writing = convertWriting(writeWriting, problems);
  for (const f of paraNotes.keys()) problems.push(`lap-luan.txt: không có bài ${f}`);
  write("writing/argue.json", argue);
  write("speaking/build.json", readGuide("content/learn/speaking/mo-rong.txt", problems, { xay: { "?": 2, x: 2, "+": 3, "!": 1 }, "cach-noi": { "=": 3 } }));
  const speaking = convertSpeaking(write, problems);
  const grammar = convertGrammar(write, problems);
  write("writing/mistakes.json", grammar.mistakes);
  write("writing/letters.json", readJson("content/learn/letters.json"));
  convertExercises(write, problems);
  const vocab = convertVocab(write, ipa, passages.map((p) => p.paras.map((x) => x.text).join(" ")), problems);
  convertPhrases(write);
  const explore = convertExplore(write, rankOf, problems);

  /* Mỗi chủ đề gom từ vựng, ý tưởng, đề nói, đề viết và bài đọc về một chỗ. */
  const ideaIndex = readBatches<Any>("content/playbook/idea-bank").filter((i) => i.linkedTopicChapterId);
  const t2 = readBatches<Any>("content/writing-task2");
  const topics = readBatches<Any>("content/topics").map((t) => {
    const key = t.topic as string;
    const bank = t.ideaBank as Record<string, string[]>;
    const ideas = [...new Set(ideaIndex.filter((i) => i.linkedTopicChapterId === t.id).map((i) => i.topicKey as string))];
    const data = {
      id: key, name: TOPICS[key] ?? (t.title as string), title: t.title, about: t.backgroundVi, angles: t.commonExamAnglesVi, collocations: t.keyCollocations,
      views: bank.perspectivesVi ?? [], pro: bank.proArgumentsVi ?? [], con: bank.conArgumentsVi ?? [], causes: bank.causesVi ?? [], effects: bank.effectsVi ?? [], solutions: bank.solutionsVi ?? [],
      ideas, vocab: vocab.topics.find((v) => v.topic === key)?.n ?? 0,
      p1: speaking.p1.filter((p) => P1_TO_TOPIC[p.topic] === key).map(({ id, name, n }) => ({ id, name, n })),
      p3: speaking.p3.find((p) => p.topic === key)?.n ?? 0,
      writing: t2.filter((x) => x.topic === key).map((x) => ({ id: x.id, title: x.title })),
      reading: passages.filter((p) => p.topic === key).map((p) => ({ id: p.id, title: p.title, vi: p.vi, level: p.level })),
    };
    write(`topics/${key}.json`, data);
    return { id: key, name: data.name, n: data.vocab, writing: data.writing.length, speaking: data.p3 };
  });
  write("topics/index.json", topics);
  for (const v of Object.values(VOCAB_TOPIC)) if (!TOPICS[v]) problems.push(`chủ đề từ vựng lạ: ${v}`);

  return {
    vocabLink: vocab.link,
    search: [
      ...topics.map((t) => ({ t: topicName(t.id), s: "Từ vựng, ý tưởng, đề nói và viết", k: "Chủ đề", to: `/topics/${t.id}` })),
      ...grammar.search, ...writing, ...speaking.search,
      ...passages.map((p) => ({ t: p.title, s: p.vi, k: "Reading", to: `/reading/${p.id}` })),
      ...vocab.search, ...explore.search,
    ],
  };
}
