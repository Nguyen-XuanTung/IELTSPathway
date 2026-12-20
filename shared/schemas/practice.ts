import type { AudioRef, Line } from "./learn.js";

/** Các dạng câu hỏi dùng chung cho Listening và Reading, theo mô tả định dạng trên ielts.org. */
export type QType =
  | "tfng" | "ynng" | "multiple_choice" | "matching_information" | "matching_headings" | "matching_features"
  | "matching_sentence_endings" | "sentence_completion" | "summary_completion" | "note_completion" | "table_completion"
  | "flow_chart_completion" | "diagram_label_completion" | "short_answer" | "form_completion" | "matching" | "map_labelling";

export interface Option {
  /** Ký hiệu người học chọn: A, B, iv, TRUE… */
  k: string;
  t?: string;
  vi?: string;
}

export interface Question {
  id: string;
  n: number;
  prompt: string;
  /** Dòng ngữ cảnh đứng trên câu hỏi, ví dụ tên bảng hoặc bước quy trình. */
  ctx?: string[];
  options?: Option[];
  accepted: string[];
  vi?: string;
  /** Đoạn văn (Reading) hoặc số thứ tự câu nói (Listening) chứa bằng chứng. */
  para?: string;
  line?: number;
  quote?: string;
  why: string;
  /** Cặp diễn đạt: chữ trong câu hỏi và chữ trong bài. */
  pairs?: [string, string][];
  trap?: string;
  tip?: string;
}

export interface QuestionGroup {
  type: QType;
  en: string;
  viNote: string;
  limit?: number;
  title?: string;
  options?: Option[];
  map?: string;
  qs: Question[];
}

export interface Paragraph {
  label: string;
  text: string;
  vi: string;
  sentences: [string, string][];
  gist?: string;
}

export interface PassageSummary {
  id: string;
  title: string;
  vi: string;
  topic: string;
  band: string;
  mins: number;
  words: number;
  types: QType[];
  n: number;
}

export interface Passage extends PassageSummary {
  subtitle: string;
  paras: Paragraph[];
  groups: QuestionGroup[];
  phrases: { en: string; vi: string; note: string; ex: string; exVi: string }[];
}

export interface TestSummary {
  id: string;
  title: string;
  band: string;
  parts: string[];
  heldOut?: boolean;
}

export interface ListeningSummary {
  id: string;
  title: string;
  en: string;
  section: 1 | 2 | 3 | 4;
  topic: string;
  band: string;
  dur: number;
  types: QType[];
  n: number;
}

export interface Listening extends ListeningSummary {
  setting: string;
  lines: Line[];
  audio?: AudioRef;
  groups: QuestionGroup[];
  signals: { line: number; en: string; vi: string }[];
}
