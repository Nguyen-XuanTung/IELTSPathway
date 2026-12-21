import type { QType } from "../schemas/practice.js";

export interface QTypeInfo {
  en: string;
  vi: string;
  kind: "choice" | "text";
  /** Theo ielts.org, câu hỏi của dạng này đi theo thứ tự thông tin trong bài. null: trang chính thức không nói rõ. */
  ordered: boolean | null;
}

export const QTYPES: Record<QType, QTypeInfo> = {
  tfng: { en: "True / False / Not Given", vi: "Đúng, sai hay không nhắc tới", kind: "choice", ordered: null },
  ynng: { en: "Yes / No / Not Given", vi: "Có khớp ý tác giả không", kind: "choice", ordered: null },
  multiple_choice: { en: "Multiple choice", vi: "Trắc nghiệm", kind: "choice", ordered: true },
  matching_information: { en: "Matching information", vi: "Thông tin nằm ở đoạn nào", kind: "choice", ordered: false },
  matching_headings: { en: "Matching headings", vi: "Chọn tiêu đề cho đoạn", kind: "choice", ordered: false },
  matching_features: { en: "Matching features", vi: "Nối ý với người, nơi, thời kỳ", kind: "choice", ordered: false },
  matching_sentence_endings: { en: "Matching sentence endings", vi: "Nối nửa sau của câu", kind: "choice", ordered: true },
  sentence_completion: { en: "Sentence completion", vi: "Hoàn thành câu", kind: "text", ordered: true },
  summary_completion: { en: "Summary completion", vi: "Hoàn thành đoạn tóm tắt", kind: "text", ordered: false },
  note_completion: { en: "Note completion", vi: "Hoàn thành ghi chú", kind: "text", ordered: false },
  table_completion: { en: "Table completion", vi: "Hoàn thành bảng", kind: "text", ordered: false },
  flow_chart_completion: { en: "Flow-chart completion", vi: "Hoàn thành sơ đồ quy trình", kind: "text", ordered: false },
  diagram_label_completion: { en: "Diagram label completion", vi: "Điền nhãn sơ đồ", kind: "text", ordered: false },
  short_answer: { en: "Short-answer questions", vi: "Trả lời ngắn", kind: "text", ordered: true },
  form_completion: { en: "Form completion", vi: "Điền biểu mẫu", kind: "text", ordered: true },
  matching: { en: "Matching", vi: "Nối thông tin", kind: "choice", ordered: true },
  map_labelling: { en: "Map and plan labelling", vi: "Xác định vị trí trên bản đồ", kind: "choice", ordered: true },
};

const NUMBER = ["", "ONE WORD", "TWO WORDS", "THREE WORDS"];
export const limitText = (n: number, only = false): string =>
  n === 1 ? "ONE WORD ONLY" : `${only ? "" : "NO MORE THAN "}${NUMBER[n] ?? `${n} WORDS`}`;
