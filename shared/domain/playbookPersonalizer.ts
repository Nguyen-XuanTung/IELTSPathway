import type { PlaybookTemplate } from "../schemas/playbook.js";
import type { ErrorNotebookEntry } from "../schemas/user.js";

export interface PlaybookItemStateRecord {
  itemKey: string;
  itemType: string;
  itemId: string;
  skill: string;
  groupKey: string;
  status: string;
  roleTag: string;
  isFavorite: boolean;
  viewedCount: number;
  frameRecallHits: number;
  sentenceRecallHits: number;
  correctUseHits: number;
  adaptationHits: number;
  stageReached: number;
  dueAt: string | null;
}

export interface PersonalPlaybookGuidance {
  recommendedWritingLevel: 1 | 2 | 3;
  recommendedSpeakingLevel: 1 | 2 | 3;
  preferSimpleAccurateLanguage: boolean;
  reasonVi: string;
  priorityGroups: Array<{ skill: string; groupKey: string; reasonVi: string }>;
  dueMemoryCount: number;
  rememberedTemplateCount: number;
  totalCustomTemplates: number;
}

const GRAMMAR_HEAVY_ERRORS = new Set([
  "article_error",
  "tense_error",
  "sv_agreement",
  "countable_uncountable",
  "preposition_by_to",
  "percentage_vs_point",
]);

export function computePersonalPlaybookGuidance(input: {
  errors: ErrorNotebookEntry[];
  itemStates: PlaybookItemStateRecord[];
  customTemplatesCount: number;
  nowIso?: string;
}): PersonalPlaybookGuidance {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const activeErrors = input.errors.filter((e) => !e.resolved);

  const grammarRecurrence = activeErrors
    .filter((e) => GRAMMAR_HEAVY_ERRORS.has(e.category))
    .reduce((sum, e) => sum + e.recurrenceCount, 0);

  const hasMechanicalOrOffTopic = activeErrors.some(
    (e) => e.category === "off_topic" || e.category === "missing_overview" || e.category === "mechanical_linkers",
  );

  // Respect Section 17: never force complex/rare lexis when learner has recurring grammar/word-form issues;
  // never overclaim proficiency beyond actual available data.
  let recommendedWritingLevel: 1 | 2 | 3 = 2;
  let recommendedSpeakingLevel: 1 | 2 | 3 = 2;
  let preferSimpleAccurateLanguage = false;
  let reasonVi =
    "Chưa có nhiều dữ liệu lỗi ngữ pháp nặng; ưu tiên Cấp 2 (Khung mặc định cá nhân) với cấu trúc tự nhiên, linh hoạt và dễ biến tấu.";

  if (grammarRecurrence >= 4) {
    recommendedWritingLevel = 1;
    recommendedSpeakingLevel = 1;
    preferSimpleAccurateLanguage = true;
    reasonVi =
      "Sổ lỗi ghi nhận lỗi ngữ pháp cơ bản lặp lại nhiều lần. Khuyến nghị ưu tiên Cấp 1 (Khung dễ nhớ) với câu gọn, đúng ngữ pháp trước khi chuyển sang cấu trúc phức tạp.";
  } else if (activeErrors.length === 0 && input.itemStates.filter((s) => s.adaptationHits >= 2).length >= 5) {
    recommendedWritingLevel = 2;
    recommendedSpeakingLevel = 2;
    reasonVi =
      "Bạn đã vận dụng tốt nhiều khung mặc định. Tiếp tục giữ Cấp 2 làm khung chính và tham khảo Cấp 3 ở những chủ đề quen thuộc.";
  } else if (hasMechanicalOrOffTopic) {
    recommendedWritingLevel = 2;
    reasonVi =
      "Đang có lỗi thiếu Overview, lạc đề hoặc dùng từ nối máy móc. Nên luyện lại quy trình nhận diện đề và Cấp 2 mặc định.";
  }

  const priorityGroups: PersonalPlaybookGuidance["priorityGroups"] = [];
  if (activeErrors.some((e) => e.category === "missing_overview" || e.category === "percentage_vs_point")) {
    priorityGroups.push({
      skill: "writing_task_1",
      groupKey: "line_graph",
      reasonVi: "Ôn lại cách viết Overview và đọc số liệu chính xác trong Task 1.",
    });
  }
  if (activeErrors.some((e) => e.category === "off_topic" || e.category === "weak_explanation")) {
    priorityGroups.push({
      skill: "writing_task_2",
      groupKey: "discuss_both_views",
      reasonVi: "Củng cố bước phân tích yêu cầu đề và giải thích cơ chế đoạn văn.",
    });
  }
  if (activeErrors.some((e) => e.category === "speaking_short_answer")) {
    priorityGroups.push({
      skill: "speaking_part_1",
      groupKey: "likes_dislikes",
      reasonVi: "Luyện mở rộng câu trả lời tự nhiên theo 3 nhịp ngắn gọn.",
    });
  }
  if (priorityGroups.length === 0) {
    priorityGroups.push(
      {
        skill: "writing_task_2",
        groupKey: "agree_or_disagree",
        reasonVi: "Khung nền tảng hay gặp nhất trong Writing Task 2.",
      },
      {
        skill: "speaking_part_2",
        groupKey: "chronological_experience",
        reasonVi: "Khung kể trải nghiệm cá nhân dễ biến tấu cho nhiều cue card.",
      },
    );
  }

  const dueMemoryCount = input.itemStates.filter((s) => s.dueAt && s.dueAt <= nowIso).length;
  const rememberedTemplateCount = input.itemStates.filter(
    (s) =>
      s.itemType === "template" &&
      (s.status === "remembered_frame" || s.status === "practiced_application" || s.status === "can_adapt"),
  ).length;

  return {
    recommendedWritingLevel,
    recommendedSpeakingLevel,
    preferSimpleAccurateLanguage,
    reasonVi,
    priorityGroups,
    dueMemoryCount,
    rememberedTemplateCount,
    totalCustomTemplates: input.customTemplatesCount,
  };
}

export function pickPreferredTemplateForGroup(
  templates: PlaybookTemplate[],
  groupKey: string,
  preferredLevel: 1 | 2 | 3,
): PlaybookTemplate | undefined {
  const inGroup = templates.filter((t) => t.groupKey === groupKey);
  return (
    inGroup.find((t) => t.level === preferredLevel) ??
    inGroup.find((t) => t.isRecommendedDefault) ??
    inGroup[0]
  );
}
