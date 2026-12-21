/** Kiểu dữ liệu của học liệu tĩnh trong public/data (sinh bởi scripts/build-data.ts). */

export type Level = "A2" | "B1" | "B2" | "C1";
export const LEVELS: Level[] = ["A2", "B1", "B2", "C1"];

/** Mốc [bắt đầu, kết thúc] tính bằng giây trong file âm thanh của phần chứa câu đó. */
export type Cue = [number, number];

export interface Line {
  en: string;
  vi: string;
  who?: string;
  t?: Cue;
}

export interface AudioRef {
  src: string;
  dur: number;
  /** Độ lớn âm thanh theo thời gian, mỗi ký tự một cột, hệ 36. */
  wave?: string;
}

export interface Check {
  q: string;
  options: string[];
  answer: number;
  /** Chỉ số câu (từ 0) chứa bằng chứng. */
  line?: number;
  why: string;
}

export interface Phrase {
  id: string;
  en: string;
  vi: string;
  note: string;
  examples: Line[];
  pitfall?: string;
}

export interface Drill {
  vi: string;
  en: string;
  t?: Cue;
}

export interface Pattern {
  title: string;
  note: string;
  examples: Line[];
  drills: Drill[];
}

export interface IeltsLink {
  part: string;
  q: string;
  a: string;
  t?: Cue;
  note: string;
}

export interface UnitSummary {
  id: string;
  title: string;
  en: string;
  theme: string;
  level: Level;
  goal: string;
  kind: "dialogue" | "talk" | "story";
  dur: number;
  photo?: string;
  alt?: string;
}

export interface Unit extends UnitSummary {
  setting: string;
  scene: Line[];
  sceneAudio?: AudioRef;
  /** Âm thanh của cụm từ, mẫu câu, phần luyện nói và câu trả lời mẫu. */
  extraAudio?: AudioRef;
  checks: Check[];
  phrases: Phrase[];
  pattern: Pattern;
  drills: Drill[];
  yourTurn: { task: string; starters: string[] };
  ielts: IeltsLink;
  credit?: PhotoCredit;
}

export interface PhotoCredit {
  author: string;
  license: string;
  url: string;
}

export interface WordSummary {
  id: string;
  w: string;
  pos: string;
  vi: string;
  level: Level;
  topic: string;
}

export interface WordEntry extends WordSummary {
  us: string;
  uk: string;
  rank?: number;
  /** Từ đọc khác theo từ loại: nhãn, giọng Mỹ, giọng Anh. */
  pron?: [label: string, us: string, uk: string][];
  note: string;
  form?: string;
  collocations: { en: string; vi: string }[];
  examples: (Line & { tag?: "noi" | "ielts" })[];
  family: { en: string; vi: string }[];
  near: { en: string; vi: string }[];
  pitfall?: string;
  prompt?: Drill;
  audio?: AudioRef;
  usT?: Cue;
  ukT?: Cue;
}

/** Hình minh họa cho một mục ngữ pháp, soạn bằng dòng "%" trong content/learn/grammar/*.txt. */
export type GrammarFig =
  | {
      kind: "time";
      /** Câu ví dụ đi kèm trục thời gian. */
      en: string;
      vi: string;
      now?: number;
      marks: { at: number; en: string; tone?: "a" | "b"; times?: number }[];
      spans: { from: number; to: number; en: string; tone?: "a" | "b"; open?: boolean }[];
    }
  | { kind: "scale"; caption: string; left: string; right: string; steps: { en: string; vi: string }[] }
  | { kind: "nest"; caption: string; boxes: { en: string; vi: string; ex: string }[] };

/** Trang hướng dẫn soạn tay (content/learn/speaking/mo-rong.txt, content/learn/writing/lap-luan.txt). */
export interface GuideLine { k: string; parts: string[] }
export interface GuideItem { head: string[]; lines: GuideLine[] }
export interface GuideSection { id: string; title: string; note: string; items: GuideItem[] }
