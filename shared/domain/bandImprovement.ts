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

export interface BandBoosterStrategy {
  id: string;
  skill: "writing_task_1" | "writing_task_2" | "reading" | "speaking";
  criterion: "TA" | "TR" | "CC" | "LR" | "GRA" | "FC" | "Reading";
  bandJump: "5.5 -> 6.5" | "6.5 -> 7.0" | "7.0 -> 7.5";
  titleVi: string;
  problemVi: string;
  whyImpactVi: string;
  howToFixVi: string;
  beforeEn: string;
  beforeVi: string;
  afterEn: string;
  afterVi: string;
  quickCheck: {
    promptVi: string;
    options: string[];
    correctAnswer: string;
    explanationVi: string;
  };
  practiceRoute: string;
  practiceLabelVi: string;
}

export const BAND_BOOSTER_STRATEGIES: BandBoosterStrategy[] = [
  {
    id: "bb-wt1-overview",
    skill: "writing_task_1",
    criterion: "TA",
    bandJump: "5.5 -> 6.5",
    titleVi: "Tách riêng đoạn Overview chỉ nêu xu hướng chính và không chèn số liệu",
    problemVi: "Người học 5.5 thường viết luôn số liệu ngay sau câu mở bài hoặc bỏ qua đoạn Overview.",
    whyImpactVi: "Theo thang Task Achievement, thiếu Overview rõ ràng làm điểm phần nội dung khó vượt quá mức 5.0 đến 6.0.",
    howToFixVi: "Viết ngay một đoạn ngắn 2 câu bắt đầu bằng Overall, chỉ nêu nhóm nào cao nhất, thấp nhất và xu hướng tăng giảm tổng quát.",
    beforeEn: "In 2010 solar energy was 15% and by 2020 it rose to 45% while coal was 60% and dropped to 20%.",
    beforeVi: "Năm 2010 năng lượng mặt trời là 15% và đến 2020 tăng lên 45% trong khi than đá là 60% và giảm xuống 20%. Lỗi ở đây là chép thẳng số liệu ngay từ đầu, thiếu câu khái quát xu hướng.",
    afterEn: "Overall, renewable energy saw a clear upward trend over the decade, whereas coal fell steadily and lost its leading position.",
    afterVi: "Nhìn chung, năng lượng tái tạo có xu hướng tăng rõ rệt trong thập kỷ này, trong khi than đá giảm đều và đánh mất vị trí dẫn đầu.",
    quickCheck: {
      promptVi: "Câu nào dưới đây phù hợp đưa vào đoạn Overview của Writing Task 1?",
      options: [
        "Overall, public transport ridership climbed steadily while car use declined.",
        "Overall, bus use increased from 22% in 2015 to 38% in 2020.",
      ],
      correctAnswer: "Overall, public transport ridership climbed steadily while car use declined.",
      explanationVi: "Overview chỉ tóm tắt xu hướng lớn và đối tượng nổi bật, không liệt kê số liệu chi tiết như 22% hay 38%.",
    },
    practiceRoute: "/train?skill=writing_task_1&minutes=10",
    practiceLabelVi: "Luyện viết Overview 10 phút",
  },
  {
    id: "bb-wt1-numbers",
    skill: "writing_task_1",
    criterion: "LR",
    bandJump: "5.5 -> 6.5",
    titleVi: "Dùng chính xác giới từ by / to và percentage / percentage points",
    problemVi: "Nhầm lẫn tăng đến một mức với tăng thêm một khoảng, và gọi sai mức chênh lệch phần trăm.",
    whyImpactVi: "Sai số liệu và đơn vị gây hiểu nhầm dữ liệu gốc, trực tiếp hạ điểm Task Achievement và Lexical Resource.",
    howToFixVi: "Chốt từ mốc A lên B: dùng rose from A to B hoặc increased by (B - A). Với số %, khoảng cách B - A dùng percentage points.",
    beforeEn: "The rate rose from 20% to 30%, an increase by 10%.",
    beforeVi: "Tỷ lệ tăng từ 20% lên 30%, tức tăng thêm 10%. Dùng 'by 10%' dễ bị hiểu nhầm là tăng 10% của 20%.",
    afterEn: "The rate rose from 20% to 30%, representing an increase of 10 percentage points.",
    afterVi: "Tỷ lệ tăng từ 20% lên 30%, tương ứng mức tăng 10 điểm phần trăm.",
    quickCheck: {
      promptVi: "Tỷ lệ thất nghiệp tăng từ 4% lên 6%. Cách diễn đạt nào đúng?",
      options: [
        "Unemployment increased by 2 percentage points.",
        "Unemployment increased by 2%.",
      ],
      correctAnswer: "Unemployment increased by 2 percentage points.",
      explanationVi: "Từ 4% lên 6% là tăng thêm 2 điểm phần trăm. Nếu nói tăng 2% sẽ bị hiểu là 4% nhân thêm 2%.",
    },
    practiceRoute: "/writing/sentence-lab?category=task1_numbers",
    practiceLabelVi: "Luyện diễn đạt số liệu Task 1",
  },
  {
    id: "bb-wt1-grouping",
    skill: "writing_task_1",
    criterion: "CC",
    bandJump: "6.5 -> 7.0",
    titleVi: "Nhóm thông tin theo xu hướng hoặc độ lớn thay vì tả máy móc từng năm",
    problemVi: "Liệt kê lần lượt từng dòng bảng hoặc từng mốc năm khiến bài viết giống bản đọc lại số liệu.",
    whyImpactVi: "Bài viết thiếu chọn lọc và không tạo được sự so sánh giữa các nhóm đối tượng.",
    howToFixVi: "Chia thân bài thành Body 1 cho nhóm tăng hoặc nhóm dẫn đầu, Body 2 cho nhóm giảm hoặc nhóm thấp hơn, kèm câu so sánh chéo.",
    beforeEn: "In 2000 A was 10 and B was 30. In 2005 A was 15 and B was 28. In 2010 A was 22 and B was 24.",
    beforeVi: "Năm 2000 A là 10 và B là 30. Năm 2005 A là 15 và B là 28. Năm 2010 A là 22 và B là 24. Lỗi là kể lể từng mốc, không gom nhóm so sánh.",
    afterEn: "Group A more than doubled from 10 in 2000 to 22 by 2010. By contrast, Group B gradually declined from 30 to 24 over the same period.",
    afterVi: "Nhóm A tăng hơn gấp đôi từ 10 vào năm 2000 lên 22 vào năm 2010. Ngược lại, nhóm B giảm dần từ 30 xuống 24 trong cùng giai đoạn.",
    quickCheck: {
      promptVi: "Khi bảng có 6 quốc gia qua 3 năm, cách chia thân bài hiệu quả nhất là gì?",
      options: [
        "Gom các nước có mức cao hoặc tăng mạnh vào Body 1, nhóm còn lại vào Body 2.",
        "Viết 3 đoạn theo từng năm, mỗi đoạn chép lại đủ 6 con số.",
      ],
      correctAnswer: "Gom các nước có mức cao hoặc tăng mạnh vào Body 1, nhóm còn lại vào Body 2.",
      explanationVi: "Nhóm theo xu hướng giúp so sánh tự nhiên và tránh liệt kê máy móc từng năm.",
    },
    practiceRoute: "/train?skill=writing_task_1&minutes=20",
    practiceLabelVi: "Luyện nhóm ý Writing Task 1",
  },
  {
    id: "bb-wt2-task-response",
    skill: "writing_task_2",
    criterion: "TR",
    bandJump: "5.5 -> 6.5",
    titleVi: "Trả lời trọn vẹn mọi vế câu hỏi để tránh lạc đề hoặc thiếu vế",
    problemVi: "Đọc lướt từ khóa chủ đề rồi viết theo lối mòn, quên kiểm tra vế thứ hai ở đề Two-part hoặc hướng nghiêng ở đề Outweigh.",
    whyImpactVi: "Trả lời thiếu một phần yêu cầu đề giữ điểm Task Response ở mức thấp dù từ vựng tốt.",
    howToFixVi: "Dành 2 phút đầu gạch chân 3 thứ: chủ đề chính, giới hạn phạm vi và chính xác câu hỏi cần trả lời, rồi mới lập hai ý tương ứng hai đoạn.",
    beforeEn: "Technology helps students learn faster everywhere and replaces traditional books completely.",
    beforeVi: "Công nghệ giúp học sinh học nhanh hơn ở mọi nơi và thay thế hoàn toàn sách truyền thống. Câu này khẳng định cực đoan và chưa cân đối hai mặt vấn đề.",
    afterEn: "While online platforms accelerate basic fact-checking, printed books and classroom dialogue still provide deeper guided comprehension.",
    afterVi: "Trong khi nền tảng trực tuyến đẩy nhanh việc tra cứu thông tin cơ bản, sách in và trao đổi trên lớp vẫn giúp người học hiểu sâu có định hướng hơn.",
    quickCheck: {
      promptVi: "Với đề Discuss both views and give your own opinion, cần làm gì?",
      options: [
        "Phân tích công bằng cả hai luồng ý kiến và nêu rõ lập trường cá nhân xuyên suốt.",
        "Chỉ chọn một phía đồng ý hoàn toàn và bỏ qua ý kiến còn lại.",
      ],
      correctAnswer: "Phân tích công bằng cả hai luồng ý kiến và nêu rõ lập trường cá nhân xuyên suốt.",
      explanationVi: "Bỏ qua một luồng quan điểm trong đề Discuss both views khiến bài bị đánh giá thiếu một phần nhiệm vụ.",
    },
    practiceRoute: "/train?skill=writing_task_2&minutes=15",
    practiceLabelVi: "Luyện phân tích và mở bài Task 2",
  },
  {
    id: "bb-wt2-development",
    skill: "writing_task_2",
    criterion: "TR",
    bandJump: "6.5 -> 7.0",
    titleVi: "Phát triển luận điểm theo chuỗi Vì sao -> Cơ chế -> Ví dụ cụ thể",
    problemVi: "Thân bài thường liệt kê 3 đến 4 ý liên tiếp mà không giải thích ý nào tới nơi tới chốn.",
    whyImpactVi: "Các ý chưa được mở rộng làm luận điểm rời rạc, thiếu sức thuyết phục ở band 7.0.",
    howToFixVi: "Mỗi đoạn thân bài chỉ giữ 1 ý chính: viết 1 câu nêu ý, 2 câu giải thích cơ chế tác động, 1 câu ví dụ thật và 1 câu chốt hệ quả.",
    beforeEn: "Remote work saves time and reduces stress. Workers are also happier and companies save office rent.",
    beforeVi: "Làm việc từ xa tiết kiệm thời gian và giảm căng thẳng. Nhân viên cũng vui hơn và công ty tiết kiệm tiền thuê văn phòng. Vấn đề là liệt kê nhiều ý ngắn rời rạc, thiếu giải thích vì sao.",
    afterEn: "Working from home eliminates daily commuting, which returns up to two hours of rest each day. As a result, employees begin focused tasks with higher energy, as seen in hybrid teams across major cities.",
    afterVi: "Làm việc tại nhà loại bỏ việc đi lại hàng ngày, giúp người lao động có thêm tới hai giờ nghỉ ngơi mỗi ngày. Nhờ vậy, nhân viên bắt đầu công việc tập trung với nhiều năng lượng hơn, như thấy ở các nhóm làm việc kết hợp tại nhiều thành phố lớn.",
    quickCheck: {
      promptVi: "Thân bài Task 2 tốt ở band 7.0 thường có đặc điểm nào?",
      options: [
        "Tập trung 1 đến 2 luận điểm được giải thích cơ chế rõ ràng kèm ví dụ sát nghĩa.",
        "Liệt kê càng nhiều lý do ngắn càng tốt trong cùng một đoạn.",
      ],
      correctAnswer: "Tập trung 1 đến 2 luận điểm được giải thích cơ chế rõ ràng kèm ví dụ sát nghĩa.",
      explanationVi: "Chiều sâu lập luận quan trọng hơn số lượng gạch đầu dòng trong thân bài.",
    },
    practiceRoute: "/writing/sentence-lab?category=paragraph_build",
    practiceLabelVi: "Luyện phát triển đoạn văn",
  },
  {
    id: "bb-wt2-cohesion",
    skill: "writing_task_2",
    criterion: "CC",
    bandJump: "7.0 -> 7.5",
    titleVi: "Thay từ nối máy móc bằng đại từ quy chiếu và liên kết ý tự nhiên",
    problemVi: "Lạm dụng Firstly, Secondly, Moreover, Furthermore ở đầu mọi câu tạo cảm giác ghép khung máy móc.",
    whyImpactVi: "Dùng từ nối cứng nhắc và lặp lại khiến mạch văn kém tự nhiên ở mức 7.0 trở lên.",
    howToFixVi: "Dùng this trend, such subsidies, the resulting congestion để nối câu sau bám vào danh từ của câu trước.",
    beforeEn: "Firstly, traffic increases pollution. Moreover, this is bad. Furthermore, people get sick.",
    beforeVi: "Thứ nhất, giao thông làm tăng ô nhiễm. Hơn nữa, điều này thật tệ. Thêm vào đó, mọi người bị ốm. Cách viết này lạm dụng từ nối liệt kê, câu ngắn đơn điệu.",
    afterEn: "Heavy commuter traffic emits concentrated exhaust fumes along dense streets. This prolonged exposure raises respiratory risks for nearby residents.",
    afterVi: "Lưu lượng xe cộ đi làm đông đúc thải ra lượng khí thải đậm đặc dọc các tuyến phố chật hẹp. Việc tiếp xúc kéo dài này làm tăng nguy cơ mắc bệnh hô hấp cho cư dân xung quanh.",
    quickCheck: {
      promptVi: "Cách nối hai câu nào tự nhiên hơn cho mục tiêu Coherence 7.0+?",
      options: [
        "This rising housing cost forces young workers to commute from outer suburbs.",
        "Furthermore, young workers have to commute from outer suburbs.",
      ],
      correctAnswer: "This rising housing cost forces young workers to commute from outer suburbs.",
      explanationVi: "Cụm This rising housing cost liên kết trực tiếp ý trước bằng quy chiếu từ vựng thay vì từ nối đơn lẻ.",
    },
    practiceRoute: "/train?skill=writing_task_2&minutes=30",
    practiceLabelVi: "Luyện liên kết mạch bài Task 2",
  },
  {
    id: "bb-gra-accuracy",
    skill: "writing_task_2",
    criterion: "GRA",
    bandJump: "5.5 -> 6.5",
    titleVi: "Dành 3 phút cuối rà lỗi mạo từ, chia thì và hòa hợp chủ vị",
    problemVi: "Thường viết thừa hoặc thiếu mạo từ the, quên s/es ở động từ số ít, hoặc chia bị động nhầm cho động từ tăng giảm.",
    whyImpactVi: "Lỗi hệ thống lặp đi lặp lại làm điểm Grammatical Range and Accuracy chững lại ở 5.5 đến 6.0.",
    howToFixVi: "Đọc ngược từng câu 3 phút cuối bài chỉ để kiểm tra đúng 3 thứ: danh từ đếm được số ít có từ đứng trước chưa, chủ ngữ khớp động từ chưa, tăng giảm giữ thể chủ động chưa.",
    beforeEn: "Government should build public park because urban population were increased rapidly.",
    beforeVi: "Chính phủ nên xây công viên công cộng vì dân số đô thị đã bị tăng nhanh. Câu này thiếu mạo từ 'The', thiếu 's' ở 'parks' và dùng sai bị động 'were increased'.",
    afterEn: "The government should build more public parks because the urban population increased rapidly.",
    afterVi: "Chính phủ nên xây dựng thêm các công viên công cộng vì dân số đô thị đã tăng lên nhanh chóng.",
    quickCheck: {
      promptVi: "Câu nào đúng ngữ pháp khi tả số liệu tăng lên?",
      options: [
        "Energy demand increased steadily between 2012 and 2018.",
        "Energy demand was increased steadily between 2012 and 2018.",
      ],
      correctAnswer: "Energy demand increased steadily between 2012 and 2018.",
      explanationVi: "Increase với nghĩa tự tăng lên không cần tác nhân dùng ở thể chủ động, không chia bị động.",
    },
    practiceRoute: "/errors",
    practiceLabelVi: "Chữa lỗi ngữ pháp cá nhân",
  },
  {
    id: "bb-rd-tfng",
    skill: "reading",
    criterion: "Reading",
    bandJump: "5.5 -> 6.5",
    titleVi: "Phân biệt dứt khoát FALSE với NOT GIVEN bằng cách kiểm tra mệnh đề đối lập",
    problemVi: "Thấy từ khóa quen trong đoạn văn nhưng không thấy chi tiết hỏi lại chọn nhầm FALSE thay vì NOT GIVEN.",
    whyImpactVi: "True/False/Not Given xuất hiện liên tục trong mọi đề Reading, sai 3 đến 4 câu kéo tụt band đọc rõ rệt.",
    howToFixVi: "Chỉ chọn FALSE khi bài đọc viết câu trực tiếp phủ nhận hoặc đối lập rõ ý câu hỏi. Nếu chỉ bàn cùng chủ đề nhưng không nhắc tới so sánh hoặc chi tiết được hỏi, chọn NOT GIVEN.",
    beforeEn: "Bài đọc: Solar panels became cheaper after 2015. Câu hỏi: Solar panels became more popular than wind turbines after 2015. -> Chọn nhầm FALSE.",
    beforeVi: "Pin mặt trời rẻ hơn sau năm 2015 so với câu hỏi pin mặt trời phổ biến hơn tua-bin gió. Lỗi thường gặp là tự suy diễn rồi chọn FALSE.",
    afterEn: "Bài đọc không hề so sánh solar với wind turbine. Thiếu dữ kiện so sánh -> NOT GIVEN.",
    afterVi: "Chỉ chọn FALSE khi bài đọc phủ nhận trực tiếp; không có thông tin so sánh giữa hai đối tượng thì phải chọn NOT GIVEN.",
    quickCheck: {
      promptVi: "Bài đọc: The museum opened on weekdays only until 2018. Câu hỏi: The museum was closed on Saturdays in 2017. Chọn đáp án nào?",
      options: ["TRUE", "FALSE", "NOT GIVEN"],
      correctAnswer: "TRUE",
      explanationVi: "Weekdays only nghĩa là chỉ mở thứ Hai đến thứ Sáu, đồng nghĩa đóng cửa vào thứ Bảy trong giai đoạn tới 2018.",
    },
    practiceRoute: "/train?skill=reading&type=tfng",
    practiceLabelVi: "Luyện dạng TFNG ngay",
  },
  {
    id: "bb-rd-headings",
    skill: "reading",
    criterion: "Reading",
    bandJump: "6.5 -> 7.0",
    titleVi: "Làm Matching Headings theo ý bao trùm cả đoạn thay vì bẫy một chi tiết lẻ",
    problemVi: "Bị hút vào một danh từ trùng khớp trong ví dụ giữa đoạn văn rồi chọn nhầm tiêu đề phụ.",
    whyImpactVi: "Đáp án nhiễu thường lấy chính từ trong ví dụ nhỏ của đoạn, khiến người đọc lướt mất nhiều điểm liền.",
    howToFixVi: "Đọc câu mở đầu, câu chuyển tiếp và câu chốt để tóm ý chính của cả đoạn bằng vài chữ tiếng Việt trước khi nhìn danh sách tiêu đề.",
    beforeEn: "Đoạn văn dùng 1 ví dụ về chi phí đường sắt để minh họa cho gánh nặng ngân sách thành phố -> Chọn nhầm heading chỉ nói về tàu hỏa.",
    beforeVi: "Bị một ví dụ nhỏ về đường sắt thu hút nên chọn nhầm tiêu đề nói riêng về tàu hỏa.",
    afterEn: "Tóm ý cả đoạn: áp lực tài chính hạ tầng đô thị -> Chọn heading khớp mục đích chính của đoạn.",
    afterVi: "Luôn hỏi cả đoạn dùng ví dụ đó để chứng minh điều gì rồi mới chọn tiêu đề bao quát toàn đoạn.",
    quickCheck: {
      promptVi: "Bước nào giúp tránh bẫy trùng từ khi làm Matching Headings?",
      options: [
        "Tự tóm tắt mục đích chính của đoạn rồi mới đối chiếu danh sách tiêu đề.",
        "Tìm từ khóa giống hệt trong đoạn rồi nối ngay với tiêu đề chứa từ đó.",
      ],
      correctAnswer: "Tự tóm tắt mục đích chính của đoạn rồi mới đối chiếu danh sách tiêu đề.",
      explanationVi: "Tiêu đề đúng diễn đạt lại ý tổng thể bằng paraphrase, ít khi lặp nguyên từ của một ví dụ nhỏ.",
    },
    practiceRoute: "/train?skill=reading&type=matching_headings",
    practiceLabelVi: "Luyện Matching Headings",
  },
  {
    id: "bb-rd-paraphrase",
    skill: "reading",
    criterion: "Reading",
    bandJump: "7.0 -> 7.5",
    titleVi: "Đọc theo cặp Paraphrase và khóa giới hạn số từ trước khi điền đáp án",
    problemVi: "Tìm đúng câu chứa đáp án nhưng điền quá giới hạn từ cho phép hoặc tìm mãi không thấy vì chỉ tìm đúng từ gốc.",
    whyImpactVi: "Mất điểm đáng tiếc ở các câu điền từ vốn dễ ăn điểm và bị hụt giờ ở Passage 3.",
    howToFixVi: "Khoanh tròn giới hạn NO MORE THAN TWO WORDS ngay trước khi đọc, và chuyển từ khóa câu hỏi sang nghĩa tương đương hoặc dạng từ khác.",
    beforeEn: "Đề yêu cầu ONE WORD ONLY -> Điền 'the rapid growth' -> Mất điểm dù hiểu đúng ý.",
    beforeVi: "Chọn nhầm cả cụm 3 từ 'the rapid growth' dù giới hạn chỉ cho phép điền một từ.",
    afterEn: "Đọc kỹ giới hạn, lấy đúng danh từ cốt lõi 'growth' khớp ngữ pháp chỗ trống.",
    afterVi: "Luôn đếm lại số từ và kiểm tra xem từ điền vào chỗ trống có khớp vai trò danh từ/động từ hay không.",
    quickCheck: {
      promptVi: "Nếu đề ghi NO MORE THAN TWO WORDS AND/OR A NUMBER, đáp án nào hợp lệ?",
      options: ["15 percent", "roughly around 15 percent"],
      correctAnswer: "15 percent",
      explanationVi: "15 percent gồm 1 số và 1 từ, hoàn toàn trong giới hạn; roughly around 15 percent vượt quá số từ.",
    },
    practiceRoute: "/train?skill=reading&minutes=15",
    practiceLabelVi: "Luyện Reading 15 phút",
  },
  {
    id: "bb-sp-extension",
    skill: "speaking",
    criterion: "FC",
    bandJump: "5.5 -> 6.5",
    titleVi: "Mở rộng câu trả lời Part 1 và Part 3 bằng quy tắc Trả lời thẳng + Lý do + Ví dụ",
    problemVi: "Trả lời quá cụt 1 câu rồi im lặng khiến giám khảo phải hỏi thêm liên tục.",
    whyImpactVi: "Không có đủ độ dài tự nhiên để thể hiện ngữ pháp và vốn từ, hạn chế điểm Fluency and Coherence.",
    howToFixVi: "Với mọi câu hỏi, trả lời thẳng trong câu đầu, thêm ngay vế giải thích với because hoặc since và chèn 1 ví dụ quen thuộc trong đời sống hàng ngày.",
    beforeEn: "Yes, I like coffee.",
    beforeVi: "Vâng, tôi thích cà phê. Câu trả lời này quá cụt, chưa đưa lý do hay bối cảnh.",
    afterEn: "Yes, I drink a small cup of black coffee most mornings because it helps me wake up quickly before reading news or starting study tasks.",
    afterVi: "Có, hầu như sáng nào tôi cũng uống một tách cà phê đen nhỏ vì nó giúp tôi tỉnh táo nhanh trước khi đọc tin tức hoặc bắt đầu giờ học.",
    quickCheck: {
      promptVi: "Độ dài tự nhiên thường phù hợp nhất cho một câu hỏi Speaking Part 1 là khoảng bao lâu?",
      options: [
        "Khoảng 2 đến 4 câu tự nhiên (khoảng 15 đến 25 giây).",
        "Một bài độc thoại dài 2 phút.",
      ],
      correctAnswer: "Khoảng 2 đến 4 câu tự nhiên (khoảng 15 đến 25 giây).",
      explanationVi: "Part 1 cần nhịp trò chuyện nhanh gọn, rõ ý; Part 2 mới nói dài 1,5 đến 2 phút.",
    },
    practiceRoute: "/speaking/studio?part=part_1",
    practiceLabelVi: "Nói ngay Speaking Part 1",
  },
  {
    id: "bb-sp-hedging",
    skill: "speaking",
    criterion: "FC",
    bandJump: "7.0 -> 7.5",
    titleVi: "Tránh khẳng định tuyệt đối ở Part 3 và tự sửa mượt khi nói vấp",
    problemVi: "Dùng các câu mẫu học thuộc không ăn khớp hoặc khẳng định quá mức như all young people always prefer..., đồng thời khựng lại khi sai một từ.",
    whyImpactVi: "Khựng lâu và câu mở đầu học thuộc làm giảm sự tự nhiên; khẳng định tuyệt đối thiếu sắc thái phân tích học thuật.",
    howToFixVi: "Dùng từ giảm mức độ như in many cases, tend to, generally speaking khi phân tích vấn đề xã hội, và sửa ngay bằng I mean hoặc actually nếu lỡ nhầm thì.",
    beforeEn: "Nowadays, everyone always uses smartphones and nobody reads paper books anymore.",
    beforeVi: "Ngày nay ai cũng luôn dùng điện thoại và chẳng còn ai đọc sách giấy nữa. Câu này khẳng định tuyệt đối thiếu tự nhiên và dễ mất tính khách quan.",
    afterEn: "In many urban areas, commuters tend to read on phones during busy trips, although plenty of readers still buy printed novels on weekends.",
    afterVi: "Ở nhiều khu vực thành thị, người đi làm thường có xu hướng đọc trên điện thoại khi di chuyển bận rộn, mặc dù vẫn có nhiều độc giả mua tiểu thuyết giấy vào cuối tuần.",
    quickCheck: {
      promptVi: "Khi nói nhầm thì ở giữa câu Part 2 hoặc Part 3, cách xử lý tốt nhất là gì?",
      options: [
        "Sửa nhẹ bằng I mean hoặc actually rồi nói tiếp mạch câu.",
        "Ngừng lại xin lỗi lặp đi lặp lại nhiều lần.",
      ],
      correctAnswer: "Sửa nhẹ bằng I mean hoặc actually rồi nói tiếp mạch câu.",
      explanationVi: "Tự sửa nhẹ và giữ mạch ý mượt mà thể hiện khả năng kiểm soát ngôn ngữ tự nhiên.",
    },
    practiceRoute: "/speaking/studio?part=part_3",
    practiceLabelVi: "Luyện phản xạ Part 3",
  },
];
