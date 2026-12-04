import type { ErrorNotebookEntry, SubskillKey, SubskillRating } from "../schemas/user.js";

export interface BandStageProfile {
  targetBand: "5.5" | "6.0" | "6.5" | "7.0" | "7.5_8.0";
  titleVi: string;
  descriptorSummaryVi: string;
  keyMilestonesVi: string[];
}

export const BAND_STAGES: BandStageProfile[] = [
  {
    targetBand: "5.5",
    titleVi: "Củng cố nền tảng band 5.5",
    descriptorSummaryVi:
      "Nắm chắc cấu trúc câu đơn, chia thì cơ bản, hiểu cấu trúc bài thi và sửa các lỗi dịch từng từ từ tiếng Việt.",
    keyMilestonesVi: [
      "Viết được câu S-V-O hoàn chỉnh không thiếu động từ to be hoặc chia sai số ít/nhiều.",
      "Nhận diện được 14 dạng câu hỏi Reading và phân biệt sơ bộ False với Not Given.",
      "Biết viết đoạn Overview tách riêng cho Task 1 và trả lời đủ ý Part 1 từ 2 đến 3 câu.",
    ],
  },
  {
    targetBand: "6.0",
    titleVi: "Phát triển năng lực band 6.0",
    descriptorSummaryVi:
      "Trả lời đủ mọi phần của đề bài, mở rộng câu phức cơ bản, dùng được collocation phổ biến và làm bài đọc ổn định hơn.",
    keyMilestonesVi: [
      "Không còn bỏ sót một phần câu hỏi trong Task 2 dạng Two-part hoặc Outweigh.",
      "Dùng chính xác giới từ by/to và percentage/percentage point trong Task 1.",
      "Kể được trọn vẹn bài nói Part 2 trong 1,5 đến 2 phút nhờ ghi chú từ khóa.",
    ],
  },
  {
    targetBand: "6.5",
    titleVi: "Phát triển năng lực band 6.5",
    descriptorSummaryVi:
      "Giảm rõ rệt lỗi ngữ pháp lặp lại, phát triển luận điểm có giải thích và ví dụ liên kết chặt chẽ, bắt đầu nhận diện paraphrase tốt trong Reading.",
    keyMilestonesVi: [
      "Đạt từ 27 đến 29/40 câu đúng trong Academic Reading Full Test.",
      "Mỗi đoạn thân bài Task 2 phát triển rõ cơ chế nguyên nhân và hệ quả thay vì viết chung chung.",
      "Giảm ngập ngừng lặp từ nối trong Speaking Part 1 và Part 3.",
    ],
  },
  {
    targetBand: "7.0",
    titleVi: "Phát triển năng lực band 7.0",
    descriptorSummaryVi:
      "Câu văn phức tạp nhưng chính xác thường xuyên, dùng collocation tự nhiên theo ngữ cảnh, chọn lọc số liệu tinh gọn và lập luận phản biện sâu.",
    keyMilestonesVi: [
      "Đạt từ 30 đến 32/40 câu đúng Reading trong đúng 60 phút.",
      "Task 1 nhóm thông tin so sánh sắc nét; Task 2 liên kết ý bằng referencing thay vì từ nối máy móc.",
      "Xử lý được câu hỏi trừu tượng Speaking Part 3 bằng nhiều góc nhìn.",
    ],
  },
  {
    targetBand: "7.5_8.0",
    titleVi: "Hướng tới band 7.5 và 8.0",
    descriptorSummaryVi:
      "Kiểm soát sắc thái học thuật (hedging), diễn đạt tự nhiên chính xác với rất ít lỗi hệ thống, tốc độ đọc phân tích cao và giữ được độ tự tin khi gặp đề lạ.",
    keyMilestonesVi: [
      "Đạt từ 33/40 câu đúng trở lên ở Academic Reading dưới áp lực thời gian.",
      "Bản viết lại nâng cấp khắc phục triệt để các lỗi tái diễn trong Sổ lỗi sai.",
      "Phản xạ Speaking trôi chảy, phát âm âm cuối và ngắt cụm rõ ràng để người nghe không cần đoán.",
    ],
  },
];

export interface RemediationChainStep {
  stepNumber: number;
  labelVi: string;
  actionVi: string;
  route: string;
}

export interface PlateauBottleneck {
  id: string;
  titleVi: string;
  skill: string;
  severity: "high" | "medium";
  evidenceVi: string;
  chain: RemediationChainStep[];
}

export interface BottleneckAnalysisInput {
  subskillRatings: Partial<Record<SubskillKey, SubskillRating>>;
  activeErrors: ErrorNotebookEntry[];
  vocabStudied: number;
  vocabActiveMastered: number;
  speakingShortCount: number;
}

export function analyzeBandBottlenecks(input: BottleneckAnalysisInput): PlateauBottleneck[] {
  const bottlenecks: PlateauBottleneck[] = [];
  const errCounts = new Map<string, number>();
  for (const e of input.activeErrors) {
    errCounts.set(e.category, (errCounts.get(e.category) ?? 0) + e.recurrenceCount);
  }

  if (
    input.subskillRatings.wt1_overview === "yeu" ||
    (errCounts.get("missing_overview") ?? 0) > 0
  ) {
    bottlenecks.push({
      id: "missing_overview",
      titleVi: "Chưa vững cách tìm đặc điểm nổi bật và viết Overview Task 1",
      skill: "writing_task_1",
      severity: "high",
      evidenceVi:
        (errCounts.get("missing_overview") ?? 0) > 0
          ? `Đã ghi nhận ${errCounts.get("missing_overview")} lần lỗi thiếu Overview.`
          : "Kết quả chẩn đoán Overview Task 1 đang ở mức yếu.",
      chain: [
        { stepNumber: 1, labelVi: "Bài giảng nền tảng", actionVi: "Học cách nhìn xu hướng và điểm nổi bật không cần số liệu", route: "/writing/task-1" },
        { stepNumber: 2, labelVi: "Ví dụ đối chiếu", actionVi: "Mở chế độ Đọc hình và Highlight đặc điểm trên biểu đồ SVG", route: "/writing/task-1" },
        { stepNumber: 3, labelVi: "Bài tập chuyên biệt", actionVi: "Làm bài tập chọn Overview trong Ngân hàng bài tập", route: "/practice" },
        { stepNumber: 4, labelVi: "Kiểm tra", actionVi: "Viết riêng đoạn Introduction + Overview trong Workspace", route: "/writing/task-1" },
        { stepNumber: 5, labelVi: "Ôn tập", actionVi: "Ôn lại thẻ lỗi thiếu Overview trong Smart Review", route: "/errors" },
        { stepNumber: 6, labelVi: "Kiểm tra chuyển hóa", actionVi: "Áp dụng vào một đề biểu đồ hỗn hợp hoặc bảng mới", route: "/writing/task-1" },
      ],
    });
  }

  if (
    input.subskillRatings.wt2_argument === "yeu" ||
    (errCounts.get("weak_explanation") ?? 0) > 0 ||
    (errCounts.get("off_topic") ?? 0) > 0
  ) {
    bottlenecks.push({
      id: "underdeveloped_ideas",
      titleVi: "Có ý chung chung nhưng chưa phát triển thành lập luận sâu ở Task 2",
      skill: "writing_task_2",
      severity: "high",
      evidenceVi: "Luận điểm Task 2 cần chuỗi nguyên nhân, cơ chế, hệ quả và ví dụ gắn sát yêu cầu đề.",
      chain: [
        { stepNumber: 1, labelVi: "Bài giảng nền tảng", actionVi: "Học cách phân tích phạm vi đề và xây luận điểm", route: "/writing/task-2" },
        { stepNumber: 2, labelVi: "Ví dụ trực quan", actionVi: "Khám phá sơ đồ tư duy Idea Builder trên đề thực tế", route: "/writing/task-2" },
        { stepNumber: 3, labelVi: "Bài tập chuyên biệt", actionVi: "Luyện viết câu giải thích và ví dụ trong Sentence Lab", route: "/writing/sentence-lab" },
        { stepNumber: 4, labelVi: "Kiểm tra", actionVi: "Biến 1 ý tiếng Việt thành đoạn văn hoàn chỉnh", route: "/writing/sentence-lab" },
        { stepNumber: 5, labelVi: "Ôn tập", actionVi: "Ôn cấu trúc câu và collocation theo chủ đề", route: "/topics" },
        { stepNumber: 6, labelVi: "Kiểm tra chuyển hóa", actionVi: "Viết một bài Task 2 mới không dùng gợi ý", route: "/writing/task-2" },
      ],
    });
  }

  const grammarErrSum =
    (errCounts.get("article_error") ?? 0) +
    (errCounts.get("tense_error") ?? 0) +
    (errCounts.get("sv_agreement") ?? 0) +
    (errCounts.get("countable_uncountable") ?? 0);

  if (
    input.subskillRatings.grammar_tenses === "yeu" ||
    input.subskillRatings.grammar_articles === "yeu" ||
    grammarErrSum >= 2
  ) {
    bottlenecks.push({
      id: "sentence_inaccuracy",
      titleVi: "Câu viết còn sai ngữ pháp nền tảng (thì, mạo từ, hòa hợp chủ vị)",
      skill: "grammar",
      severity: "high",
      evidenceVi:
        grammarErrSum > 0
          ? `Có ${grammarErrSum} lượt lỗi ngữ pháp nền tảng đang mở trong Sổ lỗi sai.`
          : "Điểm ngữ pháp đầu vào đang ở mức cần củng cố.",
      chain: [
        { stepNumber: 1, labelVi: "Bài giảng nền tảng", actionVi: "Học lại bài Grammar nền với sơ đồ trực quan", route: "/grammar" },
        { stepNumber: 2, labelVi: "Ví dụ", actionVi: "Đối chiếu câu đúng và câu sai thường gặp của người Việt", route: "/grammar" },
        { stepNumber: 3, labelVi: "Bài tập chuyên biệt", actionVi: "Luyện ghép câu và sửa lỗi tại Sentence Lab", route: "/writing/sentence-lab" },
        { stepNumber: 4, labelVi: "Kiểm tra", actionVi: "Hoàn thành Bước 9 Kiểm tra vận dụng độc lập >= 80%", route: "/grammar" },
        { stepNumber: 5, labelVi: "Ôn tập", actionVi: "Làm bài ôn chuyển ngữ cảnh trong Smart Review", route: "/errors" },
        { stepNumber: 6, labelVi: "Kiểm tra chuyển hóa", actionVi: "Viết đoạn ngắn và kiểm tra bằng bộ phân tích lỗi", route: "/writing/task-2" },
      ],
    });
  }

  if (input.vocabStudied >= 10 && input.vocabActiveMastered < input.vocabStudied * 0.35) {
    bottlenecks.push({
      id: "passive_only_vocab",
      titleVi: "Nhận biết từ vựng thụ động tốt nhưng chưa dùng chủ động khi viết/nói",
      skill: "vocabulary",
      severity: "medium",
      evidenceVi: `Mới làm chủ chủ động ${input.vocabActiveMastered}/${input.vocabStudied} từ đã học.`,
      chain: [
        { stepNumber: 1, labelVi: "Bài giảng nền tảng", actionVi: "Học từ theo cụm collocation và ngữ cảnh Writing/Speaking", route: "/vocabulary" },
        { stepNumber: 2, labelVi: "Ví dụ", actionVi: "Xem sơ đồ ngữ nghĩa và lỗi dùng sai phổ biến", route: "/vocabulary" },
        { stepNumber: 3, labelVi: "Bài tập chuyên biệt", actionVi: "Luyện Active Recall và dịch Việt sang Anh", route: "/flashcards" },
        { stepNumber: 4, labelVi: "Kiểm tra", actionVi: "Đạt 3 lượt nhắc lại FSRS thành công ở chế độ Active", route: "/flashcards" },
        { stepNumber: 5, labelVi: "Ôn tập", actionVi: "Gặp lại từ qua bài đọc và chủ đề liên kết", route: "/topics" },
        { stepNumber: 6, labelVi: "Kiểm tra chuyển hóa", actionVi: "Dùng trực tiếp 3 cụm từ mới trong bài nói hoặc viết", route: "/speaking/studio" },
      ],
    });
  }

  if (
    input.subskillRatings.reading_tfng === "yeu" ||
    (errCounts.get("tfng_confusion") ?? 0) > 0 ||
    (errCounts.get("missed_paraphrase") ?? 0) > 0
  ) {
    bottlenecks.push({
      id: "reading_ng_confusion",
      titleVi: "Hay nhầm False với Not Given hoặc bỏ lỡ cặp Paraphrase trong Reading",
      skill: "reading",
      severity: "high",
      evidenceVi:
        (errCounts.get("tfng_confusion") ?? 0) + (errCounts.get("missed_paraphrase") ?? 0) > 0
          ? "Phát hiện lỗi TFNG/Paraphrase trong các bài đọc gần đây."
          : "Cần củng cố kỹ năng phân biệt mâu thuẫn với thiếu thông tin.",
      chain: [
        { stepNumber: 1, labelVi: "Bài giảng nền tảng", actionVi: "Đọc hướng dẫn bản chất TFNG / YNNG và bẫy distractor", route: "/reading" },
        { stepNumber: 2, labelVi: "Ví dụ", actionVi: "Xem phân tích cặp paraphrase trong bài mẫu Reading", route: "/reading" },
        { stepNumber: 3, labelVi: "Bài tập chuyên biệt", actionVi: "Luyện 10 bài kỹ năng ngắn trước khi đọc bài dài", route: "/reading" },
        { stepNumber: 4, labelVi: "Kiểm tra", actionVi: "Làm một bài đọc đơn và tự highlight từ khóa", route: "/reading" },
        { stepNumber: 5, labelVi: "Ôn tập", actionVi: "Ôn các bẫy paraphrase đã sai trong Smart Review", route: "/errors" },
        { stepNumber: 6, labelVi: "Kiểm tra chuyển hóa", actionVi: "Làm một bộ Reading Full Test 60 phút", route: "/reading" },
      ],
    });
  }

  if (
    input.subskillRatings.speaking_extension === "yeu" ||
    input.speakingShortCount >= 2 ||
    (errCounts.get("speaking_short_answer") ?? 0) > 0
  ) {
    bottlenecks.push({
      id: "speaking_hesitation",
      titleVi: "Câu trả lời Speaking còn ngắn hoặc thiếu chiều sâu ở Part 3",
      skill: "speaking",
      severity: "medium",
      evidenceVi: "Cần rèn phản xạ mở rộng câu trả lời theo lý do, ví dụ thực tế và so sánh góc nhìn.",
      chain: [
        { stepNumber: 1, labelVi: "Bài giảng nền tảng", actionVi: "Học kỹ thuật mở rộng và cụm câu giờ tự nhiên", route: "/speaking/part-1" },
        { stepNumber: 2, labelVi: "Ví dụ", actionVi: "Xây kho câu chuyện cá nhân trong Story Builder", route: "/speaking/part-2" },
        { stepNumber: 3, labelVi: "Bài tập chuyên biệt", actionVi: "Luyện phản xạ với tình huống hình ảnh", route: "/speaking/studio" },
        { stepNumber: 4, labelVi: "Kiểm tra", actionVi: "Thu âm và đối chiếu transcript ở Speaking Studio", route: "/speaking/studio" },
        { stepNumber: 5, labelVi: "Ôn tập", actionVi: "Luyện âm cuối và trọng âm trong Visual Pronunciation Lab", route: "/speaking/pronunciation" },
        { stepNumber: 6, labelVi: "Kiểm tra chuyển hóa", actionVi: "Mô phỏng 3 phần Speaking liên tục không ngắt lời", route: "/speaking/studio" },
      ],
    });
  }

  return bottlenecks;
}
