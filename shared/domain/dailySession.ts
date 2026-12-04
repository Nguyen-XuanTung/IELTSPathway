import { computeBacklogThrottle, type BacklogThrottleResult } from "./fsrs.js";
import type { StudyMinutesPerDay, SubskillKey, SubskillRating } from "../schemas/user.js";

export interface DailySessionStep {
  order: number;
  kind:
    | "vocab_review"
    | "vocab_new"
    | "grammar_focus"
    | "reading_short"
    | "paraphrase_drill"
    | "speaking_short"
    | "writing_short"
    | "error_fix";
  titleVi: string;
  descriptionVi: string;
  estimatedMinutes: number;
  route: string;
  skippedReasonVi?: string;
}

export interface DailyQuickCheckItem {
  id: string;
  promptVi: string;
  options: string[];
  correctAnswer: string;
  explanationVi: string;
}

export interface DailyEnglishSession {
  dateIso: string;
  topicId: string;
  topicKey: string;
  topicTitleVi: string;
  dailyMinutesCap: StudyMinutesPerDay;
  plannedMinutes: number;
  throttle: BacklogThrottleResult;
  coreIdeaVi: string;
  keyCollocations: string[];
  steps: DailySessionStep[];
  endOfSessionChecks: DailyQuickCheckItem[];
}

export interface BuildDailySessionInput {
  dateIso: string;
  dailyMinutes: StudyMinutesPerDay;
  dueVocabCount: number;
  dueErrorCount: number;
  dueSmartReviewCount?: number;
  subskillRatings: Partial<Record<SubskillKey, SubskillRating>>;
  recurringErrorCategories: string[];
  topic: {
    id: string;
    topic: string;
    title: string;
    keyCollocations: string[];
    backgroundVi: string;
    linkedReadingIds?: string[];
    linkedWritingTask2Ids?: string[];
    linkedSpeakingPart1Ids?: string[];
  };
  linkedGrammar?: { id: string; title: string; simpleExampleEn?: string };
  linkedReadingId?: string;
  linkedSpeakingId?: string;
  newVocabExamples?: { word: string; viMeaning: string; exampleEn: string }[];
}

export function buildDailyEnglishSession(input: BuildDailySessionInput): DailyEnglishSession {
  const throttle = computeBacklogThrottle({
    dueVocabCount: input.dueVocabCount,
    dueErrorCount: input.dueErrorCount,
    dueSmartReviewCount: input.dueSmartReviewCount,
    dailyMinutes: input.dailyMinutes,
  });

  const cap = input.dailyMinutes;
  const compact = cap <= 30;
  const extended = cap >= 90;

  const grammarId = input.linkedGrammar?.id ?? "gram-01";
  const grammarTitle = input.linkedGrammar?.title ?? "Cấu trúc câu đơn chuẩn S-V-O";
  const readingRoute = input.linkedReadingId
    ? `/reading/workspace/${input.linkedReadingId}`
    : "/reading";
  const speakingRoute = input.linkedSpeakingId ? "/speaking/part-1" : "/speaking/studio";
  const newWordCap = throttle.throttled
    ? throttle.maxNewVocab
    : compact
      ? 3
      : extended
        ? 5
        : 4;
  const newWords = (input.newVocabExamples ?? []).slice(0, newWordCap);

  const steps: DailySessionStep[] = [];
  let used = 0;

  const pushStep = (step: Omit<DailySessionStep, "order">) => {
    if (used + step.estimatedMinutes > cap && step.estimatedMinutes > 0 && steps.length >= 3) {
      return;
    }
    used += step.estimatedMinutes;
    steps.push({ ...step, order: steps.length + 1 });
  };

  pushStep({
    kind: "vocab_review",
    titleVi: `Ôn từ vựng FSRS đến hạn (${input.dueVocabCount} thẻ chờ)`,
    descriptionVi:
      input.dueVocabCount > 0
        ? "Ưu tiên giải phóng thẻ đến hạn qua Active Recall thay vì học dồn từ mới."
        : "Không có thẻ tồn đọng, ôn nhanh 5 thẻ chủ động để giữ nhịp nhớ.",
    estimatedMinutes: throttle.level === "heavy" ? (compact ? 12 : 18) : compact ? 6 : 10,
    route: "/flashcards",
  });

  pushStep({
    kind: "vocab_new",
    titleVi:
      newWordCap === 0
        ? `Tạm hoãn từ mới chủ đề ${input.topic.title}`
        : `Học ${newWordCap} cụm từ mới gắn với chủ đề ${input.topic.title}`,
    descriptionVi:
      newWordCap === 0
        ? throttle.messageVi
        : newWords.length > 0
          ? `Trọng tâm: ${newWords.map((w) => `${w.word} (${w.viMeaning})`).join(" | ")}`
          : `Học cụm collocation lõi: ${input.topic.keyCollocations.slice(0, 3).join(", ")}.`,
    estimatedMinutes: newWordCap === 0 ? 0 : compact ? 4 : 8,
    route: `/topics/${input.topic.id}`,
    skippedReasonVi: newWordCap === 0 ? throttle.messageVi : undefined,
  });

  pushStep({
    kind: "grammar_focus",
    titleVi: `1 điểm ngữ pháp trọng tâm: ${grammarTitle}`,
    descriptionVi: "Xem 1 ví dụ cụ thể trước rồi rút ra quy tắc để dùng ngay trong câu hôm nay.",
    estimatedMinutes: compact ? 5 : 10,
    route: `/grammar/${grammarId}`,
  });

  if (!compact) {
    pushStep({
      kind: "reading_short",
      titleVi: `Đọc nhanh ngữ cảnh ngắn về ${input.topic.title}`,
      descriptionVi: "Đọc 1 đoạn ngắn tìm ý chính và đối chiếu cách diễn đạt lại (không cần làm trọn 40 câu mỗi ngày).",
      estimatedMinutes: extended ? 15 : 10,
      route: readingRoute,
    });
  }

  pushStep({
    kind: "paraphrase_drill",
    titleVi: "Luyện viết lại 2 câu ngắn (Paraphrase & Sentence Lab)",
    descriptionVi: "Chuyển từ câu tiếng Việt đơn giản sang 1 câu tiếng Anh tự nhiên đúng ngữ pháp vừa học.",
    estimatedMinutes: compact ? 5 : 8,
    route: "/writing/sentence-lab?category=paraphrase",
  });

  if (!compact || used + 4 <= cap) {
    pushStep({
      kind: "speaking_short",
      titleVi: `Nói ngắn 1 đến 2 câu hỏi chủ đề ${input.topic.title}`,
      descriptionVi: "Trả lời thẳng -> thêm 1 lý do -> thêm 1 ví dụ thật trong 45 giây rồi kiểm tra tự sửa.",
      estimatedMinutes: compact ? 4 : 8,
      route: speakingRoute,
    });
  }

  if (!compact) {
    pushStep({
      kind: "writing_short",
      titleVi: "Viết 1 đoạn ngắn (2 đến 4 câu) vận dụng từ và ngữ pháp hôm nay",
      descriptionVi: "Chỉ viết 1 đoạn ngắn tập trung vào chất lượng ý và cấu trúc câu, không ép viết đủ bài luận dài hằng ngày.",
      estimatedMinutes: extended ? 15 : 10,
      route: "/writing/sentence-lab?category=explanation_sentence",
    });
  }

  pushStep({
    kind: "error_fix",
    titleVi: `Xử lý lỗi cá nhân tái diễn (${input.dueErrorCount} lỗi đến hạn)`,
    descriptionVi: "Sửa trực tiếp các lỗi cũ của chính bạn để tránh lặp lại ở buổi sau.",
    estimatedMinutes: Math.max(3, cap - used),
    route: "/errors",
  });

  const mainColloc = input.topic.keyCollocations[0] ?? "urban policy";
  const endOfSessionChecks: DailyQuickCheckItem[] = [
    {
      id: `check-colloc-${input.topic.id}`,
      promptVi: `Khi viết hoặc nói về chủ đề "${input.topic.title}", cụm từ nào sau đây là collocation tự nhiên đã gặp trong bài hôm nay?`,
      options: [
        mainColloc,
        "do a very big suggestion",
        "very strong many problems",
      ],
      correctAnswer: mainColloc,
      explanationVi: `Dùng cụm chuẩn "${mainColloc}" tự nhiên hơn hẳn việc ghép từ đơn rời rạc.`,
    },
    {
      id: `check-flow-${input.topic.id}`,
      promptVi: "Khi ôn từ vựng hoặc nói xong lượt 1, bước nào giúp giữ kiến thức dài hạn nhất?",
      options: [
        "Đọc nhẩm lại đáp án rồi đóng trình duyệt ngay",
        "Tự viết câu với từ vừa học và nói lại lần 2 sau khi sửa lỗi cụ thể",
        "Nạp thêm thật nhiều từ mới dù đang tồn đọng 40 thẻ chưa ôn",
      ],
      correctAnswer: "Tự viết câu với từ vừa học và nói lại lần 2 sau khi sửa lỗi cụ thể",
      explanationVi: "Truy xuất chủ động (active production) và tự sửa mới biến kiến thức thụ động thành kỹ năng dùng thật.",
    },
  ];

  return {
    dateIso: input.dateIso,
    topicId: input.topic.id,
    topicKey: input.topic.topic,
    topicTitleVi: input.topic.title,
    dailyMinutesCap: cap,
    plannedMinutes: Math.min(cap, steps.reduce((acc, s) => acc + s.estimatedMinutes, 0)),
    throttle,
    coreIdeaVi: input.topic.backgroundVi.slice(0, 220),
    keyCollocations: input.topic.keyCollocations.slice(0, 5),
    steps,
    endOfSessionChecks,
  };
}
