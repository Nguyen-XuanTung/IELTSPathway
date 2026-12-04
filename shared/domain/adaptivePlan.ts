import { computeBacklogThrottle } from "./fsrs.js";
import type {
  StudyMinutesPerDay,
  StudyPlan,
  StudyTask,
  SubskillKey,
  SubskillRating,
} from "../schemas/user.js";

export interface AdaptivePlanInput {
  dailyMinutes: StudyMinutesPerDay;
  subskillRatings: Partial<Record<SubskillKey, SubskillRating>>;
  dueVocabCount: number;
  dueErrorCount: number;
  dueSmartReviewCount?: number;
  recurringErrorCategories: string[];
  currentWeek?: number;
  now?: Date;
}

const STAGE_META = [
  {
    stage: 1,
    weeks: [1, 2, 3, 4],
    titleVi: "Giai đoạn 1: Xây nền tảng ngữ pháp, câu rõ nghĩa và làm quen cấu trúc IELTS",
    goalVi: "Sửa lỗi nền tảng cốt lõi, nắm cấu trúc các phần thi và xây thói quen phát âm, từ vựng hàng ngày.",
  },
  {
    stage: 2,
    weeks: [5, 6, 7, 8, 9, 10],
    titleVi: "Giai đoạn 2: Học hệ thống từng dạng bài hướng tới 6.0 đến 6.5",
    goalVi: "Nắm chắc quy trình từng dạng Writing Task 1, Task 2, 14 dạng Reading và mở rộng câu Speaking.",
  },
  {
    stage: 3,
    weeks: [11, 12, 13, 14, 15, 16],
    titleVi: "Giai đoạn 3: Nâng chiều sâu lập luận, tốc độ và độ chính xác hướng tới 7.0",
    goalVi: "Tăng độ tự nhiên của collocation, tốc độ đọc Academic và phản xạ Speaking Part 3.",
  },
  {
    stage: 4,
    weeks: [17, 18, 19, 20, 21, 22],
    titleVi: "Giai đoạn 4: Luyện đề khó dưới áp lực thời gian và gỡ lỗi chững band lên 7.5",
    goalVi: "Xử lý bài đọc khó, viết lại bài để sửa lỗi lặp, rèn chiến thuật thi thật.",
  },
  {
    stage: 5,
    weeks: [23, 24],
    titleVi: "Giai đoạn 5: Thi thử mô phỏng và ôn tập có trọng tâm",
    goalVi: "Đánh giá mức độ sẵn sàng thực tế, rà soát sổ lỗi sai và củng cố điểm yếu cuối cùng.",
  },
];

function ratingWeight(rating: SubskillRating): number {
  switch (rating) {
    case "yeu":
      return 4;
    case "trung_binh":
      return 2;
    case "kha":
      return 1;
    case "vung":
      return 0;
  }
}

interface ModuleSpec {
  key: SubskillKey;
  titleVi: string;
  skill: string;
  route: string;
  baseMinutes: number;
  reasonWeakVi: string;
}

const SUBSKILL_MODULES: ModuleSpec[] = [
  {
    key: "grammar_tenses",
    titleVi: "Sửa lỗi chia thì và hòa hợp chủ vị",
    skill: "grammar",
    route: "/grammar",
    baseMinutes: 20,
    reasonWeakVi: "Lỗi chia thì đang làm giảm điểm Grammatical Range and Accuracy.",
  },
  {
    key: "grammar_articles",
    titleVi: "Luyện mạo từ và danh từ đếm được",
    skill: "grammar",
    route: "/grammar",
    baseMinutes: 15,
    reasonWeakVi: "Mạo từ và số ít/nhiều là lỗi phổ biến nhất kéo band ngữ pháp xuống dưới 6.5.",
  },
  {
    key: "grammar_clauses",
    titleVi: "Viết câu phức và mệnh đề quan hệ chính xác",
    skill: "grammar",
    route: "/grammar",
    baseMinutes: 20,
    reasonWeakVi: "Cần câu phức ổn định để vượt mốc 6.5 lên 7.0+.",
  },
  {
    key: "wt1_overview",
    titleVi: "Luyện đọc biểu đồ và viết Overview Writing Task 1",
    skill: "writing_task_1",
    route: "/writing/task-1",
    baseMinutes: 25,
    reasonWeakVi: "Overview yếu khiến Task Achievement không thể vượt quá band 5.5 hoặc 6.0.",
  },
  {
    key: "wt1_data_accuracy",
    titleVi: "Luyện chọn số liệu và phân biệt by/to, percentage/point",
    skill: "writing_task_1",
    route: "/writing/task-1",
    baseMinutes: 20,
    reasonWeakVi: "Cần nâng độ chính xác số liệu và giới từ mô tả biến động.",
  },
  {
    key: "wt2_argument",
    titleVi: "Phân tích đề và phát triển luận điểm Writing Task 2",
    skill: "writing_task_2",
    route: "/writing/task-2",
    baseMinutes: 30,
    reasonWeakVi: "Task 2 chiếm trọng số gấp đôi Task 1 nên cần ưu tiên chiều sâu lập luận.",
  },
  {
    key: "wt2_cohesion",
    titleVi: "Liên kết ý tự nhiên trong đoạn văn Task 2",
    skill: "writing_task_2",
    route: "/writing/task-2",
    baseMinutes: 25,
    reasonWeakVi: "Giảm từ nối máy móc và dùng referencing để đạt Coherence 7.0+.",
  },
  {
    key: "reading_tfng",
    titleVi: "Luyện phân biệt True, False và Not Given",
    skill: "reading",
    route: "/reading",
    baseMinutes: 25,
    reasonWeakVi: "TFNG/YNNG yếu dễ mất nhiều điểm dù hiểu ý chung bài đọc.",
  },
  {
    key: "reading_paraphrase",
    titleVi: "Nhận diện paraphrase và từ đồng nghĩa trong Academic Reading",
    skill: "reading",
    route: "/reading",
    baseMinutes: 20,
    reasonWeakVi: "Tốc độ và độ chính xác Reading phụ thuộc trực tiếp vào kỹ năng bắt paraphrase.",
  },
  {
    key: "speaking_extension",
    titleVi: "Mở rộng câu trả lời Speaking theo lý do và ví dụ",
    skill: "speaking",
    route: "/speaking/studio",
    baseMinutes: 20,
    reasonWeakVi: "Tránh câu trả lời quá ngắn hoặc lặp khuôn mẫu.",
  },
  {
    key: "vocab_collocation",
    titleVi: "Học cụm collocation học thuật theo chủ đề",
    skill: "vocabulary",
    route: "/vocabulary",
    baseMinutes: 15,
    reasonWeakVi: "Cần dùng từ theo cụm tự nhiên thay vì ghép từ đơn rời rạc.",
  },
];

export function buildTodayQueue(input: AdaptivePlanInput): StudyTask[] {
  const tasks: StudyTask[] = [];
  let remaining = input.dailyMinutes;

  const throttle = computeBacklogThrottle({
    dueVocabCount: input.dueVocabCount,
    dueErrorCount: input.dueErrorCount,
    dueSmartReviewCount: input.dueSmartReviewCount,
    dailyMinutes: input.dailyMinutes,
  });

  const maxReviewMins = Math.max(
    15,
    Math.round((input.dailyMinutes * throttle.reviewSharePct) / 100),
  );

  // 1. Always prioritize overdue Error Notebook & FSRS vocabulary first
  if (input.dueErrorCount > 0) {
    const mins = Math.min(throttle.level === "heavy" ? Math.ceil(maxReviewMins * 0.5) : 15, remaining);
    if (mins > 0) {
      tasks.push({
        id: "task-errors-due",
        titleVi: `Ôn và sửa ${Math.min(input.dueErrorCount, 8)} lỗi cũ đến hạn`,
        skill: "errors",
        route: "/errors",
        estimatedMinutes: mins,
        priority: "high",
        reasonVi: throttle.throttled
          ? `${throttle.messageVi} Ưu tiên gỡ ${input.dueErrorCount} lỗi cũ trước khi thêm bài mới.`
          : `Bạn đang có ${input.dueErrorCount} lỗi cần ôn lại để tránh lặp lỗi khi viết và nói.`,
        completed: false,
      });
      remaining -= mins;
    }
  }

  if (input.dueVocabCount > 0 && remaining >= 10) {
    const mins = Math.min(throttle.level === "heavy" ? Math.max(15, maxReviewMins - 10) : 15, remaining);
    tasks.push({
      id: "task-fsrs-vocab",
      titleVi: throttle.throttled
        ? `Xả tồn đọng ${Math.min(input.dueVocabCount, 25)} thẻ FSRS đến hạn (tối đa ${throttle.maxNewVocab} từ mới)`
        : `Ôn ${Math.min(input.dueVocabCount, 20)} thẻ từ vựng FSRS đến hạn`,
      skill: "vocabulary",
      route: "/flashcards",
      estimatedMinutes: mins,
      priority: "high",
      reasonVi: throttle.throttled
        ? throttle.messageVi
        : "Ôn đúng điểm rơi quên giúp giữ vốn từ chủ động lâu dài.",
      completed: false,
    });
    remaining -= mins;
  }

  // 2. Sort modules by weakness weight + recurring error boosts
  const ranked = [...SUBSKILL_MODULES]
    .map((m) => {
      const rating = input.subskillRatings[m.key] ?? "trung_binh";
      let score = ratingWeight(rating);
      if (input.recurringErrorCategories.some((cat) => cat.includes(m.skill) || m.key.includes(cat))) {
        score += 2;
      }
      return { module: m, rating, score };
    })
    .sort((a, b) => b.score - a.score);

  for (const item of ranked) {
    if (remaining < 10) break;
    const allocated = Math.min(item.module.baseMinutes, remaining);
    tasks.push({
      id: `task-${item.module.key}`,
      titleVi: item.module.titleVi,
      skill: item.module.skill,
      route: item.module.route,
      estimatedMinutes: allocated,
      priority: item.rating === "yeu" ? "high" : item.rating === "trung_binh" ? "medium" : "normal",
      reasonVi:
        item.rating === "yeu" || item.rating === "trung_binh"
          ? item.module.reasonWeakVi
          : "Duy trì phong độ và mở rộng sang chủ đề khó hơn.",
      completed: false,
    });
    remaining -= allocated;
  }

  // Fallback if everything was empty
  if (tasks.length === 0) {
    tasks.push({
      id: "task-daily-reading",
      titleVi: "Làm một bài Academic Reading và đối chiếu bằng chứng",
      skill: "reading",
      route: "/reading",
      estimatedMinutes: input.dailyMinutes,
      priority: "medium",
      reasonVi: "Duy trì nhịp đọc hiểu học thuật mỗi ngày.",
      completed: false,
    });
  }

  return tasks;
}

export function generateAdaptiveStudyPlan(input: AdaptivePlanInput): StudyPlan {
  const now = input.now ?? new Date();
  const currentWeek = input.currentWeek ?? 1;

  const weakKeys = (Object.entries(input.subskillRatings) as [SubskillKey, SubskillRating][])
    .filter(([, rating]) => rating === "yeu" || rating === "trung_binh")
    .map(([key]) => key);

  const weeks = [];
  for (let w = 1; w <= 24; w++) {
    const stageMeta = STAGE_META.find((s) => s.weeks.includes(w)) ?? STAGE_META[0]!;
    const focusAreas: string[] = [];
    const recommendedModules: { titleVi: string; route: string; skill: string }[] = [];

    if (stageMeta.stage === 1) {
      focusAreas.push("Ngữ pháp nền tảng", "Từ vựng lõi", "Phát âm âm cuối", "Overview Task 1");
      recommendedModules.push(
        { titleVi: "Grammar Academy", route: "/grammar", skill: "grammar" },
        { titleVi: "Pronunciation Lab", route: "/speaking/pronunciation", skill: "pronunciation" },
        { titleVi: "Writing Task 1 nền tảng", route: "/writing/task-1", skill: "writing_task_1" },
      );
    } else if (stageMeta.stage === 2) {
      focusAreas.push("Dạng bài Task 1 và Task 2", "Reading 14 dạng", "Speaking Part 1 và 2");
      recommendedModules.push(
        { titleVi: "Reading Academy", route: "/reading", skill: "reading" },
        { titleVi: "Writing Task 2 Idea Bank", route: "/writing/task-2", skill: "writing_task_2" },
        { titleVi: "Speaking Part 1 và 2", route: "/speaking/part-1", skill: "speaking" },
      );
    } else if (stageMeta.stage === 3) {
      focusAreas.push("Chiều sâu lập luận 7.0", "Collocation học thuật", "Speaking Part 3 trừu tượng");
      recommendedModules.push(
        { titleVi: "Topic Encyclopedia", route: "/topics", skill: "topics" },
        { titleVi: "Speaking Part 3", route: "/speaking/part-3", skill: "speaking" },
        { titleVi: "Writing Task 2 nâng cao", route: "/writing/task-2", skill: "writing_task_2" },
      );
    } else if (stageMeta.stage === 4) {
      focusAreas.push("Đề khó áp lực thời gian", "Sửa lỗi tái diễn", "Viết lại nâng cấp");
      recommendedModules.push(
        { titleVi: "Sổ lỗi sai cá nhân", route: "/errors", skill: "errors" },
        { titleVi: "Ngân hàng bài tập khó", route: "/practice", skill: "exercises" },
        { titleVi: "Reading Full Test", route: "/reading", skill: "reading" },
      );
    } else {
      focusAreas.push("Thi thử mô phỏng", "Rà soát lỗi còn sót", "Tổng ôn FSRS");
      recommendedModules.push(
        { titleVi: "Trung tâm thi thử", route: "/mock-tests", skill: "mock" },
        { titleVi: "Phân tích tiến độ", route: "/analytics", skill: "analytics" },
        { titleVi: "Ôn thẻ đến hạn", route: "/flashcards", skill: "vocabulary" },
      );
    }

    if (w <= 6 && weakKeys.length > 0) {
      focusAreas.push(`Ưu tiên kỹ năng yếu: ${weakKeys.slice(0, 2).join(", ")}`);
    }

    weeks.push({
      weekNumber: w,
      stage: stageMeta.stage,
      stageTitleVi: stageMeta.titleVi,
      focusAreas,
      weeklyGoalVi: stageMeta.goalVi,
      recommendedModules,
    });
  }

  const todayQueue = buildTodayQueue(input);

  const adaptationNoteVi =
    weakKeys.length > 0
      ? `Lộ trình ${input.dailyMinutes} phút mỗi ngày đang ưu tiên các kỹ năng cần cải thiện trước (${weakKeys.slice(0, 4).join(", ")}). Hoàn thành đủ 24 tuần không mặc định đảm bảo band 7.5 nếu mức thành thạo thực tế chưa đạt ngưỡng.`
      : `Lộ trình ${input.dailyMinutes} phút mỗi ngày phân bổ cân bằng các kỹ năng nâng cao hướng tới 7.5. Bạn luôn có thể tự chọn học lại bất kỳ kiến thức nền nào.`;

  return {
    id: `plan-${now.getTime()}`,
    totalWeeks: 24,
    currentWeek,
    dailyMinutes: input.dailyMinutes,
    generatedAt: now.toISOString(),
    lastAdaptedAt: now.toISOString(),
    adaptationNoteVi,
    weeks,
    todayQueue,
  };
}
