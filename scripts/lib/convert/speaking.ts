import fs from "node:fs";
import { readBatches, readJson, type Write } from "../io.js";
import { topicName } from "../../../shared/domain/topics.js";
import type { SearchItem } from "../library.js";

type Any = Record<string, unknown>;
type Pair = { en: string; vi: string };
export interface SpeakingAnswer {
  id: string;
  q: string;
  vi: string;
  follow?: string;
  how?: string;
  ideas: string[];
  model: Pair[];
  phrases: { en: string; vi: string; note?: string }[];
}

const P1_VI: Record<string, string> = {};
const phrases = (l: { term: string; viMeaning: string; explanationVi?: string }[] | undefined) => (l ?? []).map((p) => ({ en: p.term, vi: p.viMeaning, ...(p.explanationVi ? { note: p.explanationVi } : {}) }));
const P1_TOPIC: Record<string, string> = {
  hometown: "Quê quán", accommodation: "Chỗ ở", work: "Công việc", studies: "Việc học", "daily-routine": "Một ngày thường", "morning-habits": "Buổi sáng", weekends: "Cuối tuần", family: "Gia đình", friends: "Bạn bè", neighbours: "Hàng xóm",
  cooking: "Nấu ăn", "food-and-restaurants": "Món ăn và quán ăn", "tea-and-coffee": "Trà và cà phê", shopping: "Mua sắm", "online-shopping": "Mua hàng trên mạng", clothes_fashion: "Quần áo", shoes: "Giày dép", weather_seasons: "Thời tiết và mùa", rain: "Trời mưa", sunlight: "Nắng",
  public_transport: "Phương tiện công cộng", driving_bicycles: "Lái xe và xe đạp", walking: "Đi bộ", travel_holidays: "Du lịch", maps_navigation: "Bản đồ và tìm đường", reading_books: "Đọc sách", newspapers_news: "Tin tức", music: "Âm nhạc", singing: "Ca hát", films_cinema: "Phim ảnh", photography: "Chụp ảnh", "art-museums": "Nghệ thuật và bảo tàng",
  "sports-exercise": "Thể thao", swimming: "Bơi lội", "parks-gardens": "Công viên", "trees-plants": "Cây cối", "pets-animals": "Thú cưng", wildlife: "Động vật hoang dã", "technology-smartphones": "Điện thoại", "social-media": "Mạng xã hội", "emails-messaging": "Email và tin nhắn", television: "Truyền hình", "video-games": "Trò chơi điện tử",
  concentration: "Sự tập trung", "time-management": "Quản lý thời gian", punctuality: "Đúng giờ", patience: "Kiên nhẫn", "gifts-and-presents": "Quà tặng", "festivals-and-celebrations": "Lễ hội", birthdays: "Sinh nhật", "numbers-and-maths": "Con số và toán", "science-in-school": "Khoa học ở trường", history: "Lịch sử", languages: "Ngoại ngữ", colours: "Màu sắc",
  mirrors: "Gương", handwriting: "Viết tay", "keys-and-bags": "Chìa khóa và túi", recycling: "Tái chế", "noise-and-quiet-places": "Ồn ào và yên tĩnh",
};
export const P2_CAT: Record<string, string> = { person: "Con người", place: "Nơi chốn", object: "Đồ vật", event: "Sự kiện", experience: "Trải nghiệm", activity: "Hoạt động", skill: "Kỹ năng", memory: "Kỷ niệm", book_film: "Sách và phim", decision: "Quyết định", challenge: "Thử thách", other: "Khác" };

export function convertSpeaking(write: Write, problems: string[]): { search: SearchItem[]; p1: { id: string; topic: string; name: string; n: number }[]; p2: { id: string; title: string; cat: string; topic: string }[]; p3: { topic: string; name: string; n: number }[] } {
  const viDir = "content/translations/speaking";
  const viAll = fs.readdirSync(viDir).flatMap((f) => readJson<Any[]>(`${viDir}/${f}`));
  const vi = new Map(viAll.map((x) => [x.id as string, x]));
  const search: SearchItem[] = [];

  /* Part 1: mỗi chủ đề gồm câu hỏi có sẵn và câu bổ sung cùng chủ đề. */
  const more = readBatches<Any>("content/playbook/speaking-part1-samples");
  const p1: { id: string; topic: string; name: string; n: number }[] = [];
  const used = new Set<string>();
  const extraOf = (topic: string) => more.filter((m) => !used.has(m.id as string) && norm(m.topic as string) === norm(topic) && used.add(m.id as string));
  const extraAnswer = (m: Any): SpeakingAnswer => {
    const b = (m.breakdown ?? {}) as Record<string, string>;
    const parts = ["direct", "reason", "example"].filter((k) => b[`${k}En`]).map((k) => ({ en: b[`${k}En`]!, vi: b[`${k}Vi`] ?? "" }));
    const whole = parts.map((p) => p.en).join(" ").length >= (m.answerEn as string).length - 4;
    return { id: m.id as string, q: m.questionEn as string, vi: m.questionVi as string, ideas: [], model: whole ? parts : [{ en: m.answerEn as string, vi: m.answerVi as string }], phrases: [] };
  };
  for (const s of readBatches<Any>("content/speaking/part1")) {
    const v = vi.get(s.id as string) as (Any & { questions: Any[]; usefulPhrases: never }) | undefined;
    const name = P1_TOPIC[s.topic as string] ?? (s.title as string);
    P1_VI[s.topic as string] = name;
    const qs: SpeakingAnswer[] = (s.questions as Any[]).map((q) => {
      const t = v?.questions.find((x) => x.id === q.id);
      if (!t) problems.push(`${q.id as string}: thiếu bản dịch`);
      const here = phrases(v?.usefulPhrases).filter((p) => (q.usefulPhrases as string[]).some((u) => u === p.en));
      return { id: q.id as string, q: q.questionEn as string, vi: (t?.questionVi as string) ?? "", how: q.strategyVi as string, ideas: q.sampleIdeaPointsVi as string[], model: (t?.sampleSentences as Pair[]) ?? [{ en: q.naturalModelEn as string, vi: "" }], phrases: here };
    });
    qs.push(...extraOf(s.topic as string).map(extraAnswer));
    write(`speaking/${s.id as string}.json`, { id: s.id, part: 1, title: name, en: s.title, topic: s.topic, qs });
    p1.push({ id: s.id as string, topic: s.topic as string, name, n: qs.length });
    search.push({ t: name, s: s.title as string, k: "Speaking Part 1", to: `/speaking/${s.id as string}` });
  }
  const left = more.filter((m) => !used.has(m.id as string));
  const groups = new Map<string, Any[]>();
  for (const m of left) groups.set(m.topic as string, [...(groups.get(m.topic as string) ?? []), m]);
  const EXTRA_NAME: Record<string, string> = { study: "Việc học", technology: "Công nghệ", weather: "Thời tiết", reading: "Đọc sách", food: "Đồ ăn", transport: "Đi lại", "daily routine": "Một ngày thường", hobbies: "Sở thích", parks: "Công viên", gifts: "Quà tặng", "coffee/tea": "Trà và cà phê", sleep: "Giấc ngủ", clothes: "Quần áo", movies: "Phim ảnh", sports: "Thể thao", internet: "Internet", travelling: "Đi du lịch", holidays: "Kỳ nghỉ", art: "Nghệ thuật", ...Object.fromEntries(Object.entries(P1_TOPIC)) };
  for (const [topic, list] of groups) {
    const id = `sp1x-${topic.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
    const name = EXTRA_NAME[topic] ?? topicName(topic);
    write(`speaking/${id}.json`, { id, part: 1, title: name, en: topic.replace(/[-_]/g, " "), topic, qs: list.map(extraAnswer) });
    p1.push({ id, topic, name, n: list.length });
  }

  /* Part 2. */
  const maps = new Map(readBatches<Any>("content/playbook/cue-card-mappings").map((m) => [m.sourcePart2Id as string, m]));
  const p2: { id: string; title: string; cat: string; topic: string }[] = [];
  for (const s of readBatches<Any>("content/speaking/part2")) {
    const id = s.id as string;
    const v = vi.get(id);
    if (!v) problems.push(`${id}: thiếu bản dịch`);
    const title = cue(v?.topicVi as string | undefined) || (s.title as string);
    write(`speaking/${id}.json`, {
      id, part: 2, title, en: s.title, cat: s.category, topic: s.topic, prompt: s.cuePromptEn, promptVi: v?.topicVi ?? "", bullets: s.bulletPointsEn, bulletsVi: v?.bulletsVi ?? [], notes: s.oneMinuteNotesExampleVi, how: s.storytellingGuideVi,
      reuse: s.reusableStoryAnglesVi, pivot: maps.get(id)?.focusShiftVi ?? "", model: (v?.sampleSentences as Pair[]) ?? [{ en: s.naturalModelEn as string, vi: "" }], phrases: phrases(v?.usefulExpressions as never),
    });
    p2.push({ id, title, cat: s.category as string, topic: s.topic as string });
    search.push({ t: title, s: s.title as string, k: "Speaking Part 2", to: `/speaking/${id}` });
  }

  /* Part 3: gom theo chủ đề. */
  const p3map = new Map<string, SpeakingAnswer[]>();
  for (const s of readBatches<Any>("content/speaking/part3")) {
    const v = vi.get(s.id as string);
    if (!v) problems.push(`${s.id as string}: thiếu bản dịch`);
    const list = p3map.get(s.topic as string) ?? [];
    list.push({ id: s.id as string, q: s.questionEn as string, vi: (v?.questionVi as string) ?? "", follow: s.followUpEn as string, how: s.structureAdviceVi as string, ideas: s.thinkingAnglesVi as string[], model: (v?.sampleSentences as Pair[]) ?? [{ en: s.naturalModelEn as string, vi: "" }], phrases: phrases(v?.usefulPhrases as never) });
    p3map.set(s.topic as string, list);
  }
  for (const s of readBatches<Any>("content/playbook/speaking-part3-samples")) {
    const list = p3map.get(s.topic as string) ?? [];
    list.push({ id: s.id as string, q: s.questionEn as string, vi: s.questionVi as string, how: s.ideaLogicVi as string, ideas: [], model: s.sentences as Pair[], phrases: [] });
    p3map.set(s.topic as string, list);
  }
  const p3: { topic: string; name: string; n: number }[] = [];
  for (const [topic, qs] of p3map) {
    write(`speaking/p3-${topic}.json`, { id: `p3-${topic}`, part: 3, title: topicName(topic), en: "", topic, qs });
    p3.push({ topic, name: topicName(topic), n: qs.length });
    search.push({ t: topicName(topic), s: `${qs.length} câu hỏi thảo luận`, k: "Speaking Part 3", to: `/speaking/p3-${topic}` });
  }
  write("speaking/index.json", { p1, p2, p3 });

  /* Phát âm và câu để nhại. */
  const pv = new Map(readBatches<Any>("content/translations/pronunciation").map((x) => [x.id as string, x]));
  write("speaking/pronunciation.json", readBatches<Any>("content/speaking/pronunciation").map((x) => {
    const v = pv.get(x.id as string) as { drillSentences?: Pair[] } | undefined;
    return { id: x.id, title: x.title, why: x.explanationVi, habit: x.vietnameseHabitNoteVi, drills: (x.drills as Any[]).map((d) => ({ focus: d.focusText, ipa: d.ipa, contrast: d.contrastText, tip: d.tipVi, en: d.sentenceEn, vi: v?.drillSentences?.find((s) => s.en === d.sentenceEn)?.vi ?? "" })) };
  }));
  const shadow = readBatches<Any>("content/discovery/shadowing").map((x) => ({ id: x.id, en: x.textEn, chunks: x.chunkedDisplayEn, stress: x.stressAndLinkingNoteVi, tone: x.intonationNoteVi, vi: x.viMeaning, level: x.level, topic: x.topic }));
  write("speaking/shadowing.json", shadow);
  write("speaking/stories.json", readBatches<Any>("content/playbook/personal-stories").map((s) => ({ id: s.id, group: s.groupLabelVi, title: s.titleVi, en: s.titleEn, summary: s.summaryVi, words: s.memoryKeywords, outline: s.oneMinuteOutlineVi })));
  return { search, p1, p2, p3 };
}

const norm = (t: string) => t.toLowerCase().replace(/[^a-z]+/g, " ").replace(/\band\b/g, "").replace(/s\b/g, "").replace(/\s+/g, " ").trim();
function cue(v: string | undefined): string {
  if (!v) return "";
  const s = v.replace(/^(?:Hãy\s+)?(?:miêu tả|mô tả|kể về|kể lại|nói về)\s+/i, "").replace(/[.]$/, "");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
