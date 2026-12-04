import type { ErrorCategory } from "../schemas/user.js";

export interface KnowledgeMapNode {
  key: string;
  labelVi: string;
  rootLessonIds: { id: string; titleVi: string }[];
  sentenceLabCategory: string;
  relatedIeltsRoutes: { labelVi: string; route: string }[];
  reteachSixStepsVi: [string, string, string, string, string, string];
  simpleExampleFirst: {
    exampleEn: string;
    partsVi: string[];
    ruleTakeawayVi: string;
  };
}

const LESSON_CATEGORY_MAP: Record<string, KnowledgeMapNode> = {
  sentence_structure: {
    key: "sentence_structure",
    labelVi: "Cấu trúc nòng cốt S - V - O và ghép câu",
    rootLessonIds: [
      { id: "gram-01", titleVi: "Cấu trúc câu đơn chuẩn S-V-O" },
      { id: "gram-03", titleVi: "Hòa hợp chủ ngữ và động từ" },
    ],
    sentenceLabCategory: "simple_sentence",
    relatedIeltsRoutes: [
      { labelVi: "Nối hai câu rời (Sentence Lab)", route: "/writing/sentence-lab?category=sentence_combining" },
      { labelVi: "Áp dụng vào Writing Task 2", route: "/writing/task-2" },
    ],
    reteachSixStepsVi: [
      "1. Tìm nguồn gốc: Xác định xem câu bị thiếu động từ chính (finite verb) hay ghép hai câu bằng dấu phẩy.",
      "2. Nhìn 1 ví dụ thật: Public transport reduces congestion. (Chủ ngữ: Public transport | Động từ chính: reduces | Tân ngữ: congestion).",
      "3. Tách riêng từng mảnh chủ ngữ, động từ chia thì và cụm phụ đứng sau.",
      "4. Tự sửa lại câu sai cũ bỏ bớt thừa hoặc thêm động từ chia thì.",
      "5. Viết một câu đơn mới cùng cấu trúc cho chủ đề Giáo dục hoặc Giao thông.",
      "6. Đưa câu vừa kiểm tra đúng vào đoạn thân bài Writing Task 2.",
    ],
    simpleExampleFirst: {
      exampleEn: "City buses carrying workers need dedicated lanes.",
      partsVi: [
        "City buses carrying workers = Chủ ngữ chính (cụm carrying workers chỉ giải thích thêm cho buses)",
        "need = Động từ chính duy nhất bắt buộc phải chia thì",
        "dedicated lanes = Tân ngữ nhận hành động",
      ],
      ruleTakeawayVi: "Mỗi câu hoàn chỉnh tối thiểu phải có một chủ ngữ và một động từ chính đã chia thì.",
    },
  },
  clauses: {
    key: "clauses",
    labelVi: "Mệnh đề quan hệ và câu phức học thuật",
    rootLessonIds: [
      { id: "gram-01", titleVi: "Cấu trúc câu đơn chuẩn S-V-O" },
      { id: "gram-23", titleVi: "Mệnh đề quan hệ xác định" },
      { id: "gram-24", titleVi: "Mệnh đề quan hệ không xác định" },
    ],
    sentenceLabCategory: "complex_sentence",
    relatedIeltsRoutes: [
      { labelVi: "Luyện ghép câu phức (Sentence Lab)", route: "/writing/sentence-lab?category=complex_sentence" },
      { labelVi: "Viết thân bài Writing Task 2", route: "/writing/task-2" },
      { labelVi: "Mở rộng ý Speaking Part 2/3", route: "/speaking/part-3" },
    ],
    reteachSixStepsVi: [
      "1. Quay lại gốc: Nắm chắc 1 câu đơn đúng S-V-O trước khi nhét thêm mệnh đề phụ.",
      "2. Nhìn 2 câu rời trước rồi mới gộp: Students attend workshops. They improve faster. -> Students who attend workshops improve faster.",
      "3. Kiểm tra đại từ quan hệ không được lặp lại đại từ nhân xưng (tránh who they...).",
      "4. Kiểm tra động từ chính bên ngoài mệnh đề quan hệ đã chia thì chưa.",
      "5. Tự viết lại 1 câu ghép có who hoặc which trên chủ đề khác.",
      "6. Đưa trực tiếp câu phức này vào câu Topic Sentence hoặc giải thích ở Writing Task 2.",
    ],
    simpleExampleFirst: {
      exampleEn: "Policies that fund public libraries help low-income students.",
      partsVi: [
        "Policies ... help low-income students = Khung câu chính (động từ chính là help)",
        "that fund public libraries = Cụm gắn ngay sau Policies để làm rõ chính sách nào",
        "Không thêm 'they' sau chữ libraries vì đã có 'that' thay thế cho Policies rồi",
      ],
      ruleTakeawayVi: "Mệnh đề quan hệ gộp hai câu ngắn quanh một danh từ chung mà không làm mất động từ chính của câu.",
    },
  },
  articles: {
    key: "articles",
    labelVi: "Mạo từ a, an, the và danh từ đếm được",
    rootLessonIds: [
      { id: "gram-04", titleVi: "Danh từ đếm được và không đếm được" },
      { id: "gram-05", titleVi: "Cách dùng mạo từ a, an, the" },
    ],
    sentenceLabCategory: "error_correction",
    relatedIeltsRoutes: [
      { labelVi: "Sửa lỗi mạo từ và số nhiều", route: "/writing/sentence-lab?category=error_correction" },
      { labelVi: "Luyện viết câu Task 1", route: "/writing/task-1" },
    ],
    reteachSixStepsVi: [
      "1. Phân biệt danh từ có đếm được 1, 2, 3 cái không trước khi chọn mạo từ.",
      "2. Nhìn ví dụ đối chiếu: A university invests in research. (nói chung 1 trường) / Universities invest in research. (số nhiều nói chung) / Information is helpful. (không đếm được, không thêm s).",
      "3. Không bao giờ để danh từ đếm được số ít đứng trơ trọi không có a/an/the hoặc my/this.",
      "4. Sửa trực tiếp 3 câu sai thiếu mạo từ của chính mình.",
      "5. Đặt 2 câu mới dùng đúng cả danh từ đếm được số nhiều và không đếm được.",
      "6. Rà soát riêng toàn bộ danh từ trong nháp Writing Task 1 và Task 2.",
    ],
    simpleExampleFirst: {
      exampleEn: "The city built a new clinic, and local residents welcomed the service.",
      partsVi: [
        "a new clinic = Lần đầu nhắc tới một phòng khám mới (người đọc chưa biết cái nào)",
        "the service = Đã rõ dịch vụ vừa nhắc ở vế trước nên dùng the",
      ],
      ruleTakeawayVi: "Danh từ đếm được số ít luôn cần từ đứng trước; nhắc chung số nhiều không cần the.",
    },
  },
  tenses: {
    key: "tenses",
    labelVi: "Thì động từ và mốc thời gian IELTS",
    rootLessonIds: [
      { id: "gram-06", titleVi: "Hiện tại đơn và hiện tại tiếp diễn" },
      { id: "gram-07", titleVi: "Quá khứ đơn và hiện tại hoàn thành" },
      { id: "gram-48", titleVi: "Cụm thời gian trong Task 1" },
    ],
    sentenceLabCategory: "error_correction",
    relatedIeltsRoutes: [
      { labelVi: "Thực hành Writing Task 1 theo mốc năm", route: "/writing/task-1" },
      { labelVi: "Luyện kể chuyện quá khứ Part 2", route: "/speaking/part-2" },
    ],
    reteachSixStepsVi: [
      "1. Khoanh tròn cụm thời gian trước khi viết động từ (yesterday, in 2010, since 2015, by 2035).",
      "2. Nhìn ví dụ thật: Between 2010 and 2020, solar use rose. (hai mốc đều đã qua -> dùng quá khứ đơn).",
      "3. Tách riêng câu nói về thói quen hiện tại (hiện tại đơn) với câu xu hướng quá khứ kết thúc.",
      "4. Sửa lại câu chia sai thì trong Sổ lỗi sai.",
      "5. Dịch 2 câu có mốc thời gian khác nhau từ Việt sang Anh.",
      "6. Kiểm tra đồng bộ thì cho đoạn Overview và Body của một đề Task 1.",
    ],
    simpleExampleFirst: {
      exampleEn: "Sales rose in 2015, whereas costs have fallen steadily since 2020.",
      partsVi: [
        "in 2015 = Mốc quá khứ đã đóng lại -> dùng quá khứ đơn (rose)",
        "since 2020 = Kéo dài từ 2020 tới tận lúc nói -> dùng hiện tại hoàn thành (have fallen)",
      ],
      ruleTakeawayVi: "Mốc thời gian trong câu quyết định thì động từ, không đoán theo cảm giác.",
    },
  },
  data_trends: {
    key: "data_trends",
    labelVi: "Số liệu, giới từ by/to và percentage vs percentage points",
    rootLessonIds: [
      { id: "gram-10", titleVi: "Phân biệt giới từ by và to" },
      { id: "gram-46", titleVi: "Phân biệt percentage và percentage points" },
      { id: "gram-11", titleVi: "So sánh hơn và nhất trong Task 1" },
    ],
    sentenceLabCategory: "paraphrase",
    relatedIeltsRoutes: [
      { labelVi: "Mở bài Writing Task 1 biểu đồ số", route: "/writing/task-1" },
      { labelVi: "Chữa lỗi số liệu ở Sentence Lab", route: "/writing/sentence-lab?category=error_correction" },
    ],
    reteachSixStepsVi: [
      "1. Phân biệt rõ điểm đích đạt tới (to) với độ chênh lệch tăng thêm (by).",
      "2. Nhìn phép tính thật: Từ 20% lên 25% -> rose to 25%, tức là rose by 5 percentage points (không nói rose by 5%).",
      "3. Ghi nhớ nội động từ tăng giảm như increase, rise, fall không bao giờ chia bị động (was increased là sai).",
      "4. Sửa câu mô tả sai giới từ và sai bị động.",
      "5. Tự viết lại 2 câu đọc số từ bảng hoặc biểu đồ đường.",
      "6. Viết hoàn chỉnh đoạn Overview và Body 1 cho 1 đề Task 1.",
    ],
    simpleExampleFirst: {
      exampleEn: "The unemployment rate climbed from 4% in 2018 to 7% in 2021, a rise of 3 percentage points.",
      partsVi: [
        "to 7% = Mức cuối cùng chạm tới",
        "3 percentage points = Khoảng cách 7 trừ 4 giữa hai con số phần trăm",
      ],
      ruleTakeawayVi: "Dùng to trước con số đích, by trước mức chênh lệch, và percentage points khi lấy hai tỷ lệ trừ nhau.",
    },
  },
};

const ERROR_CATEGORY_TO_KEY: Record<ErrorCategory, { knowledgeKey: string; lessonId: string }> = {
  article_error: { knowledgeKey: "articles", lessonId: "gram-05" },
  tense_error: { knowledgeKey: "tenses", lessonId: "gram-07" },
  sv_agreement: { knowledgeKey: "sentence_structure", lessonId: "gram-03" },
  collocation_error: { knowledgeKey: "clauses", lessonId: "gram-43" },
  unnatural_lexis: { knowledgeKey: "clauses", lessonId: "gram-41" },
  preposition_by_to: { knowledgeKey: "data_trends", lessonId: "gram-10" },
  percentage_vs_point: { knowledgeKey: "data_trends", lessonId: "gram-46" },
  countable_uncountable: { knowledgeKey: "articles", lessonId: "gram-04" },
  missing_overview: { knowledgeKey: "data_trends", lessonId: "gram-11" },
  off_topic: { knowledgeKey: "sentence_structure", lessonId: "gram-56" },
  weak_explanation: { knowledgeKey: "clauses", lessonId: "gram-27" },
  mechanical_linkers: { knowledgeKey: "clauses", lessonId: "gram-39" },
  tfng_confusion: { knowledgeKey: "clauses", lessonId: "gram-41" },
  missed_paraphrase: { knowledgeKey: "clauses", lessonId: "gram-40" },
  word_limit_exceeded: { knowledgeKey: "articles", lessonId: "gram-04" },
  speaking_short_answer: { knowledgeKey: "clauses", lessonId: "gram-27" },
  pronunciation_habit: { knowledgeKey: "sentence_structure", lessonId: "gram-59" },
  other: { knowledgeKey: "sentence_structure", lessonId: "gram-01" },
};

export function getLessonKnowledgeNode(lessonId: string, category: string): KnowledgeMapNode {
  if (LESSON_CATEGORY_MAP[category]) return LESSON_CATEGORY_MAP[category]!;
  if (["agreement", "parts_of_speech", "punctuation", "editing"].includes(category) || lessonId <= "gram-03") {
    return LESSON_CATEGORY_MAP.sentence_structure!;
  }
  if (["nouns", "quantifiers"].includes(category)) return LESSON_CATEGORY_MAP.articles!;
  if (["task1_data", "comparison", "modifiers"].includes(category)) return LESSON_CATEGORY_MAP.data_trends!;
  if (["conditionals", "cohesion", "passive_voice", "academic_register", "academic_style"].includes(category)) {
    return LESSON_CATEGORY_MAP.clauses!;
  }
  return LESSON_CATEGORY_MAP.clauses!;
}

export function getErrorRemediationPath(category: ErrorCategory): {
  rootLessonId: string;
  node: KnowledgeMapNode;
} {
  const mapped = ERROR_CATEGORY_TO_KEY[category] ?? ERROR_CATEGORY_TO_KEY.other;
  const node = LESSON_CATEGORY_MAP[mapped.knowledgeKey] ?? LESSON_CATEGORY_MAP.sentence_structure!;
  return {
    rootLessonId: mapped.lessonId,
    node,
  };
}
