import type {
  IdeaAngle,
  IdeaBankIndexEntry,
  IdeaBankItem,
  PlaybookTemplate,
  Task2GroupKey,
} from "../schemas/playbook.js";

export interface PromptAnalysisResult {
  promptEn: string;
  detectedQuestionType: Task2GroupKey | "uncertain";
  confidence: "high" | "medium" | "uncertain";
  requirementCount: number;
  requiredPartsVi: string[];
  keywords: string[];
  suggestedAngles: Array<{ angle: IdeaAngle; labelVi: string; reasonVi: string }>;
  matchedIdeas: IdeaBankIndexEntry[];
  honestFallbackNoticeVi: string | null;
}

const ANGLE_LABELS: Record<IdeaAngle, string> = {
  time: "Thời gian",
  cost: "Chi phí / Ngân sách",
  convenience: "Sự tiện lợi",
  accessibility: "Khả năng tiếp cận",
  health: "Sức khỏe thể chất",
  education: "Giáo dục / Kỹ năng",
  employment: "Việc làm / Nghề nghiệp",
  productivity: "Năng suất / Hiệu quả",
  safety: "An toàn / An ninh",
  environment: "Môi trường",
  equality: "Công bằng xã hội",
  freedom: "Quyền tự do / Tự chủ",
  privacy: "Quyền riêng tư",
  social_relationships: "Quan hệ xã hội / Gia đình",
  long_term_consequences: "Hệ quả dài hạn",
};

const TOPIC_ALIAS_MAP: Array<{ topicKey: string; aliases: string[] }> = [
  { topicKey: "higher_education", aliases: ["university", "college", "degree", "tuition", "vocational", "academic", "graduate", "school", "education"] },
  { topicKey: "technology_privacy", aliases: ["technology", "digital", "device", "smartphone", "computer", "privacy", "surveillance", "personal data", "tracking", "cctv"] },
  { topicKey: "ai_automation", aliases: ["artificial intelligence", "ai", "algorithm", "machine learning", "chatbot", "automated", "automation", "robot"] },
  { topicKey: "environment_plastic", aliases: ["environment", "pollution", "plastic", "waste", "recycle", "recycling", "landfill"] },
  { topicKey: "renewable_energy", aliases: ["climate", "global warming", "carbon", "emission", "greenhouse", "energy", "fuel", "fossil", "solar", "wind", "renewable"] },
  { topicKey: "public_health", aliases: ["health", "hospital", "clinic", "doctor", "disease", "medicine", "obesity", "healthcare", "preventive"] },
  { topicKey: "mental_health", aliases: ["stress", "mental", "anxiety", "burnout", "depression", "well-being", "sleep", "pressure"] },
  { topicKey: "food_nutrition", aliases: ["food", "diet", "fast food", "sugar", "nutrition", "cooking", "vegetable", "organic"] },
  { topicKey: "sports_fitness", aliases: ["sport", "athlete", "team", "football", "olympic", "exercise", "fitness", "gym", "walking", "sedentary"] },
  { topicKey: "remote_work", aliases: ["remote work", "work from home", "telecommut", "hybrid work", "home office", "job", "worker", "employee", "employer", "workplace"] },
  { topicKey: "business_ethics", aliases: ["company", "business", "corporation", "firm", "startup", "profit", "ethic", "corporate social"] },
  { topicKey: "economic_growth", aliases: ["economy", "economic", "growth", "gdp", "inflation", "tax", "trade", "market", "industry"] },
  { topicKey: "personal_finance", aliases: ["money", "finance", "saving", "debt", "cashless", "digital payment", "credit card", "budget"] },
  { topicKey: "government_spending", aliases: ["government", "public spending", "budget", "subsid", "taxpayer", "state fund", "policy"] },
  { topicKey: "crime_punishment", aliases: ["crime", "prison", "punishment", "offender", "rehabilitat", "jail", "reoffend"] },
  { topicKey: "laws_regulation", aliases: ["law", "regulation", "police", "fine", "illegal", "ban", "safety rule", "citizen"] },
  { topicKey: "public_transport", aliases: ["transport", "traffic", "bus", "train", "rail", "car", "bicycle", "commute", "congestion"] },
  { topicKey: "urbanisation", aliases: ["city", "cities", "urban", "rural", "countryside", "overcrowding", "megacity", "town"] },
  { topicKey: "housing_affordability", aliases: ["housing", "house", "apartment", "rent", "accommodation", "property", "homeowner"] },
  { topicKey: "ageing_population", aliases: ["ageing", "aging", "elderly", "older people", "pension", "senior", "life expectancy", "retirement"] },
  { topicKey: "family_structure", aliases: ["family", "parent", "grandparent", "marriage", "household", "childcare"] },
  { topicKey: "children_education", aliases: ["child", "children", "kid", "teenager", "youth", "adolescent", "homework", "exam", "teacher"] },
  { topicKey: "gender_equality", aliases: ["equal", "gender", "inequality", "discrimination", "fairness", "women", "female", "male"] },
  { topicKey: "tradition_modernity", aliases: ["tradition", "modern", "custom", "festival", "generational", "old ways"] },
  { topicKey: "history_museums", aliases: ["history", "historic", "past", "monument", "archive", "ancient", "museum", "heritage"] },
  { topicKey: "arts_culture", aliases: ["art", "music", "painting", "gallery", "theatre", "film", "creative", "artist"] },
  { topicKey: "books_libraries", aliases: ["book", "reading", "library", "libraries", "e-book", "printed book", "novel"] },
  { topicKey: "news_media", aliases: ["news", "media", "newspaper", "journalis", "television", "broadcast", "misinformation", "fake news"] },
  { topicKey: "advertising_consumerism", aliases: ["advertis", "marketing", "commercial", "brand", "consumer", "shopping", "throwaway", "fashion"] },
  { topicKey: "social_media", aliases: ["social media", "social network", "platform", "influencer", "follower", "feed", "online communication"] },
  { topicKey: "international_tourism", aliases: ["touris", "travel", "holiday", "hotel", "visitor", "destination", "flight"] },
  { topicKey: "globalisation", aliases: ["globalis", "globaliz", "multinational", "language", "foreign language", "identity", "culture"] },
  { topicKey: "scientific_research", aliases: ["science", "scientific", "research", "experiment", "laboratory", "discover"] },
  { topicKey: "space_exploration", aliases: ["space", "planet", "moon", "mars", "satellite", "astronaut"] },
  { topicKey: "animal_wildlife", aliases: ["animal", "wildlife", "zoo", "species", "habitat", "endangered", "biodiversity"] },
  { topicKey: "online_learning", aliases: ["online learning", "e-learning", "distance learning", "mooc", "internet", "online course", "virtual class"] },
  { topicKey: "urban_green_spaces", aliases: ["park", "green space", "trees", "garden", "recreation", "playground"] },
  { topicKey: "local_vs_global_food", aliases: ["local food", "imported food", "food miles", "agriculture", "farm", "food security"] },
  { topicKey: "youth_gap_year", aliases: ["gap year", "take a year off", "career readiness", "work experience", "young adult"] },
  { topicKey: "charitable_aid", aliases: ["charity", "charitable", "aid", "foreign aid", "donate", "volunteer", "poverty"] },
  { topicKey: "noise_light_pollution", aliases: ["noise", "light pollution", "quiet", "night", "decibel", "sleep disturbance"] },
  { topicKey: "autonomous_transport", aliases: ["self-driving", "autonomous", "driverless", "smart traffic", "electric vehicle"] },
];

const STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "have", "more", "than", "some", "many",
  "people", "think", "believe", "should", "would", "could", "their", "they", "what", "which",
  "into", "about", "there", "where", "when", "your", "both", "views", "give", "opinion",
  "extent", "agree", "disagree", "discuss", "advantages", "disadvantages", "positive", "negative",
  "reasons", "solutions", "causes", "problems", "nowadays", "today", "society", "individual",
]);

export function detectTask2QuestionType(promptEn: string): {
  questionType: Task2GroupKey | "uncertain";
  confidence: "high" | "medium" | "uncertain";
  requirementCount: number;
  requiredPartsVi: string[];
} {
  const q = promptEn.toLowerCase().trim();
  const hasDiscussBoth = /\bdiscuss both\b/.test(q);
  const hasGiveOpinion = /\bgive your (own )?opinion\b/.test(q);
  const hasToWhatExtent = /\bto what extent\b/.test(q);
  const hasAgreeDisagree = /\bdo you agree or disagree\b/.test(q);
  const hasOutweigh = /\badvantages outweigh\b|\boutweigh the disadvantages\b/.test(q);
  const hasAdvDis = /\badvantages and disadvantages\b/.test(q) && !hasOutweigh;
  const hasCauses = /\bcauses?\b|\bwhy (is|are|do|has|have)\b|\breasons\b/.test(q);
  const hasProblems = /\bproblems?\b|\beffects?\b|\bissues?\b/.test(q);
  const hasSolutions = /\bsolutions?\b|\bmeasures?\b|\bwhat can be done\b|\bhow can\b|\bsolve\b/.test(q);
  const hasPosNeg = /\bpositive or negative\b/.test(q);

  const questionMarkCount = (q.match(/\?/g) ?? []).length;

  if (hasDiscussBoth && (hasSolutions || hasCauses)) {
    return {
      questionType: "mixed_questions",
      confidence: "high",
      requirementCount: 3,
      requiredPartsVi: ["Giải thích quan điểm 1", "Giải thích quan điểm 2", "Ý kiến cá nhân và câu hỏi bổ sung"],
    };
  }
  if ((hasCauses || hasProblems) && (hasPosNeg || hasAgreeDisagree || hasToWhatExtent)) {
    return {
      questionType: "mixed_questions",
      confidence: "high",
      requirementCount: 2,
      requiredPartsVi: ["Phân tích nguyên nhân/vấn đề", "Đánh giá tích cực/tiêu cực hoặc nêu quan điểm"],
    };
  }
  if (hasDiscussBoth) {
    return {
      questionType: "discuss_both_views",
      confidence: "high",
      requirementCount: hasGiveOpinion ? 3 : 2,
      requiredPartsVi: hasGiveOpinion
        ? ["Phân tích quan điểm 1", "Phân tích quan điểm 2", "Nêu quan điểm cá nhân rõ ràng"]
        : ["Phân tích quan điểm 1", "Phân tích quan điểm 2"],
    };
  }
  if (hasOutweigh) {
    return {
      questionType: "outweigh",
      confidence: "high",
      requirementCount: 3,
      requiredPartsVi: ["Ưu điểm", "Nhược điểm", "Kết luận bên nào nặng hơn và vì sao"],
    };
  }
  if (hasAdvDis) {
    return {
      questionType: "advantages_disadvantages",
      confidence: "high",
      requirementCount: hasGiveOpinion ? 3 : 2,
      requiredPartsVi: ["Trình bày ưu điểm", "Trình bày nhược điểm"],
    };
  }
  if (hasCauses && hasSolutions) {
    return {
      questionType: "causes_solutions",
      confidence: "high",
      requirementCount: 2,
      requiredPartsVi: ["Phân tích nguyên nhân gốc", "Đề xuất giải pháp gắn với nguyên nhân"],
    };
  }
  if (hasProblems && hasSolutions) {
    return {
      questionType: "problems_solutions",
      confidence: "high",
      requirementCount: 2,
      requiredPartsVi: ["Phân tích vấn đề/hệ quả", "Đề xuất giải pháp khả thi"],
    };
  }
  if (hasPosNeg) {
    return {
      questionType: "positive_or_negative",
      confidence: "high",
      requirementCount: 1,
      requiredPartsVi: ["Đánh giá xu hướng này tích cực, tiêu cực hay hỗn hợp kèm lập luận nhất quán"],
    };
  }
  if (hasToWhatExtent) {
    return {
      questionType: "to_what_extent",
      confidence: "high",
      requirementCount: 1,
      requiredPartsVi: ["Nêu rõ mức độ đồng ý (hoàn toàn hoặc một phần có phạm vi) và giữ nhất quán"],
    };
  }
  if (hasAgreeDisagree) {
    return {
      questionType: "agree_or_disagree",
      confidence: "high",
      requirementCount: 1,
      requiredPartsVi: ["Nêu lập trường đồng ý, không đồng ý hoặc đồng ý một phần có điều kiện"],
    };
  }
  if (questionMarkCount >= 2) {
    return {
      questionType: "two_part_questions",
      confidence: "medium",
      requirementCount: 2,
      requiredPartsVi: ["Trả lời đầy đủ câu hỏi thứ nhất", "Trả lời đầy đủ câu hỏi thứ hai"],
    };
  }
  if (questionMarkCount === 1 && /\b(what|why|how|who|which|is it better|do you think)\b/.test(q)) {
    return {
      questionType: "direct_questions",
      confidence: "medium",
      requirementCount: 1,
      requiredPartsVi: ["Trả lời trực diện câu hỏi được đặt ra trong đề"],
    };
  }

  return {
    questionType: "uncertain",
    confidence: "uncertain",
    requirementCount: 1,
    requiredPartsVi: ["Đọc kỹ động từ yêu cầu trong đề bài gốc trước khi chọn khung"],
  };
}

export function extractKeywordsFromPrompt(promptEn: string): string[] {
  const words = promptEn
    .toLowerCase()
    .replace(/[^a-z0-9-\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  return [...new Set(words)].slice(0, 10);
}

export function analyzeWritingPromptForIdeas(
  promptEn: string,
  ideaIndex: IdeaBankIndexEntry[],
): PromptAnalysisResult {
  const trimmed = promptEn.trim();
  const detection = detectTask2QuestionType(trimmed);
  const keywords = extractKeywordsFromPrompt(trimmed);
  const lower = trimmed.toLowerCase();

  // Score topic aliases
  const matchedTopics = new Set<string>();
  for (const rule of TOPIC_ALIAS_MAP) {
    if (rule.aliases.some((alias) => lower.includes(alias))) {
      matchedTopics.add(rule.topicKey);
    }
  }

  // Score Idea Bank entries deterministically
  const scored = ideaIndex
    .map((entry) => {
      let score = 0;
      if (matchedTopics.has(entry.topicKey)) score += 6;
      for (const kw of keywords) {
        if (entry.keywords.some((ek) => ek.toLowerCase().includes(kw))) score += 3;
        if (entry.claimEn.toLowerCase().includes(kw)) score += 2;
        if (entry.topicTitleEn.toLowerCase().includes(kw)) score += 2;
      }
      if (
        detection.questionType !== "uncertain" &&
        entry.suitableQuestionTypes.includes(detection.questionType)
      ) {
        score += 1;
      }
      return { entry, score };
    })
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 14)
    .map((x) => x.entry);

  const angleCounts = new Map<IdeaAngle, number>();
  for (const m of scored) {
    for (const a of m.angles) {
      angleCounts.set(a, (angleCounts.get(a) ?? 0) + 1);
    }
  }
  const fallbackAngles: IdeaAngle[] = ["time", "cost", "productivity", "health", "long_term_consequences"];
  const topAngles = ([...angleCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([a]) => a)
    .slice(0, 5));
  for (const fa of fallbackAngles) {
    if (topAngles.length >= 5) break;
    if (!topAngles.includes(fa)) topAngles.push(fa);
  }

  const suggestedAngles = topAngles.map((angle) => ({
    angle,
    labelVi: ANGLE_LABELS[angle],
    reasonVi:
      scored.length > 0
        ? `Xuất hiện nhiều trong các luận điểm khớp từ khóa (${ANGLE_LABELS[angle]}).`
        : `Góc nhìn dự phòng hữu ích để tách 2 luận điểm không trùng lặp.`,
  }));

  let honestFallbackNoticeVi: string | null = null;
  if (scored.length === 0) {
    honestFallbackNoticeVi =
      "Đề bài này chưa khớp rõ với từ khóa trong kho 840 luận điểm sẵn có. Hệ thống không tự bịa ý tưởng khớp đề; hãy dùng 5 góc nhìn gợi ý (Thời gian, Chi phí, Sức khỏe, Hiệu quả, Dài hạn) hoặc dùng cầu nối Gemini Ultra thủ công.";
  } else if (detection.confidence === "uncertain") {
    honestFallbackNoticeVi =
      "Chưa đủ căn cứ chắc chắn để phân loại tự động dạng đề này. Hãy đối chiếu từng yêu cầu trong câu hỏi cuối đề bài trước khi chọn khung.";
  }

  return {
    promptEn: trimmed,
    detectedQuestionType: detection.questionType,
    confidence: detection.confidence,
    requirementCount: detection.requirementCount,
    requiredPartsVi: detection.requiredPartsVi,
    keywords,
    suggestedAngles,
    matchedIdeas: scored,
    honestFallbackNoticeVi,
  };
}

export function buildOutlineFromSelectedIdeas(input: {
  promptEn: string;
  stanceLabelVi: string;
  thesisEn: string;
  selectedIdeas: IdeaBankItem[];
  template?: PlaybookTemplate | null;
}): {
  intro: string;
  overviewOrThesis: string;
  body1: string;
  body2: string;
  conclusion: string;
  vietnameseGuide: string[];
} {
  const idea1 = input.selectedIdeas[0];
  const idea2 = input.selectedIdeas[1] ?? input.selectedIdeas[0];

  const intro = input.template?.sections[0]?.templateEn
    ? `${input.template.sections[0].templateEn} (Chủ đề: ${input.promptEn.slice(0, 90)})`
    : `Paraphrase đề bài: ${input.promptEn}`;

  const body1 = idea1
    ? `${idea1.claimEn} | Cơ chế: ${idea1.mechanismEn} | Ví dụ: ${idea1.exampleEn}`
    : "Luận điểm 1 + Giải thích cơ chế + Ví dụ hợp lý";

  const body2 = idea2 && idea2.id !== idea1?.id
    ? `${idea2.claimEn} | Cơ chế: ${idea2.mechanismEn} | Ví dụ: ${idea2.exampleEn}`
    : "Luận điểm 2 (khác góc nhìn với Body 1) + Giải thích cơ chế + Ví dụ hợp lý";

  const conclusion = `Tóm lại lập trường (${input.stanceLabelVi}) từ 2 ý chính đã chọn, không thêm ý mới.`;

  const vietnameseGuide = [
    `Lập trường đã chọn: ${input.stanceLabelVi}`,
    idea1 ? `Body 1 (${idea1.topicTitleVi}): ${idea1.claimVi} -> ${idea1.mechanismVi}` : "Body 1: Chọn 1 luận điểm chính",
    idea2 && idea2.id !== idea1?.id
      ? `Body 2 (${idea2.topicTitleVi}): ${idea2.claimVi} -> ${idea2.mechanismVi}`
      : "Body 2: Chọn thêm 1 luận điểm khác góc nhìn",
  ];

  return {
    intro,
    overviewOrThesis: input.thesisEn,
    body1,
    body2,
    conclusion,
    vietnameseGuide,
  };
}
