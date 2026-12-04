import type { ExaminerErrorItem, WritingReviewPayload } from "../schemas/ai.js";
import { countIeltsWords } from "../utils/text.js";

export interface OfflineWritingAnalysisInput {
  taskType: "writing_task_1" | "writing_task_2";
  essayText: string;
  promptEn: string;
}

interface PatternDetector {
  regex: RegExp;
  category: ExaminerErrorItem["category"];
  criterion:
    | "Task Achievement / Task Response"
    | "Coherence and Cohesion"
    | "Lexical Resource"
    | "Grammatical Range and Accuracy";
  severity: ExaminerErrorItem["severity"];
  problemLabelVi: string;
  explanationVi: string;
  whyVi: string;
  transferRuleVi: string;
  examplePatternEn: string;
  examplePatternVi: string;
  suggestion: (match: string) => string;
  intendedMeaningVi?: (match: string) => string;
  correctedVi?: (match: string, fixed: string) => string;
}

const VIET_L1_DETECTORS: PatternDetector[] = [
  {
    regex: /\b(although|though|even though)\b[^.!?\n]{3,90}\bbut\b/gi,
    category: "other",
    criterion: "Grammatical Range and Accuracy",
    severity: "high",
    problemLabelVi: "Dùng thừa liên từ tương phản ('although ... but')",
    explanationVi:
      "Trong tiếng Anh không dùng cả 'although' và 'but' trong cùng một câu vì hai từ này đã mang nghĩa nhượng bộ.",
    whyVi:
      "Tiếng Việt hay nói 'Mặc dù... nhưng...', nhưng trong tiếng Anh 'although' đã nối hai mệnh đề nên thêm 'but' làm câu bị thừa từ nối.",
    transferRuleVi:
      "Chỉ giữ một liên từ: dùng 'Although A, B' HOẶC 'A, but B'. Không viết cả hai trong cùng một câu.",
    examplePatternEn: "Although solar panels are expensive initially, they lower electricity bills.",
    examplePatternVi: "Mặc dù pin mặt trời ban đầu đắt, chúng làm giảm hóa đơn tiền điện.",
    suggestion: (m) => m.replace(/\bbut\b/i, "").replace(/\s{2,}/g, " "),
  },
  {
    regex: /\b(because|since)\b[^.!?\n]{3,90}\bso\b/gi,
    category: "other",
    criterion: "Grammatical Range and Accuracy",
    severity: "high",
    problemLabelVi: "Dùng thừa cặp liên từ ('because ... so')",
    explanationVi:
      "Không dùng đồng thời 'because' và 'so' trong một câu. Chỉ giữ lại một từ nối nguyên nhân hoặc kết quả.",
    whyVi:
      "Dịch thẳng từ 'Vì... nên...' sang tiếng Anh tạo thành hai liên từ nối cho cùng một cặp mệnh đề.",
    transferRuleVi:
      "Chọn một cách: 'Because A, B' (bỏ 'so') HOẶC 'A, so B' (bỏ 'because').",
    examplePatternEn: "Because rents rose steeply, many workers moved to outer suburbs.",
    examplePatternVi: "Vì tiền thuê nhà tăng vọt, nhiều người lao động đã chuyển ra vùng ngoại ô.",
    suggestion: (m) => m.replace(/\bso\b/i, "").replace(/\s{2,}/g, " "),
  },
  {
    regex: /\bthe number of\s+[a-z]+\s+(?:is|are|was|were)\s+(?:increased|decreased|declined|dropped|risen|fallen)\b/gi,
    category: "tense_error",
    criterion: "Grammatical Range and Accuracy",
    severity: "high",
    problemLabelVi: "Hòa hợp chủ vị và thể chủ động/bị động của động từ xu hướng",
    explanationVi:
      "Chủ ngữ chính là 'the number' (số ít) và động từ tăng/giảm tự nhiên (increase, decrease, decline, drop) không dùng ở thể bị động khi mô tả xu hướng.",
    whyVi:
      "Thứ nhất, 'number' mới là chủ ngữ chính (số ít) chứ không phải danh từ số nhiều đứng sau 'of'. Thứ hai, số liệu tự tăng hoặc giảm nên giữ ở thể chủ động, không chia 'was/were + V3'.",
    transferRuleVi:
      "Với cấu trúc 'the number of + N(số nhiều)', luôn chia động từ theo danh từ 'number' và giữ các động từ xu hướng (increase, rise, fall, decline) ở dạng chủ động.",
    examplePatternEn: "The number of online shoppers rose steadily.",
    examplePatternVi: "Số lượng người mua sắm trực tuyến đã tăng đều đặn.",
    suggestion: (m) => m.replace(/\s+(?:is|are|was|were)\s+/i, " "),
    intendedMeaningVi: () => "Bạn đang muốn diễn đạt rằng số lượng đối tượng này đã tăng hoặc giảm.",
    correctedVi: (_m, fixed) =>
      `Bản sửa chuẩn xác hơn: "${fixed}" diễn đạt đúng ngữ pháp việc số lượng tự tăng hoặc giảm.`,
  },
  {
    regex: /\b(is|are|was|were|been)\s+(happened|occurred|appeared|disappeared|risen|fallen)\b/gi,
    category: "tense_error",
    criterion: "Grammatical Range and Accuracy",
    severity: "high",
    problemLabelVi: "Chia bị động sai cho nội động từ",
    explanationVi:
      "Các nội động từ như happen, occur, appear, rise, fall không chia ở dạng bị động với 'be + V3'.",
    whyVi:
      "Những động từ này không có tân ngữ tác động trực tiếp nên tiếng Anh luôn dùng ở dạng chủ động.",
    transferRuleVi:
      "Ghi nhớ nhóm nội động từ phổ biến: happen, occur, appear, disappear, rise, fall. Không bao giờ đặt is/are/was/were trước chúng như dạng bị động.",
    examplePatternEn: "Serious flooding occurred in coastal towns.",
    examplePatternVi: "Tình trạng ngập lụt nghiêm trọng đã xảy ra ở các thị trấn ven biển.",
    suggestion: (m) => m.replace(/^(is|are|was|were|been)\s+/i, ""),
  },
  {
    regex: /\b(informations|equipments|knowledges|advices|researches|traffics|homeworks)\b/gi,
    category: "countable_uncountable",
    criterion: "Grammatical Range and Accuracy",
    severity: "high",
    problemLabelVi: "Thêm số nhiều 's' vào danh từ không đếm được",
    explanationVi:
      "Đây là danh từ không đếm được trong tiếng Anh học thuật nên không thêm 's' ở cuối.",
    whyVi:
      "Trong tiếng Anh, những danh từ chỉ khối thông tin/nghiên cứu/giao thông này luôn ở dạng không đếm được, không mang đuôi số nhiều.",
    transferRuleVi:
      "Khi muốn nói nhiều thông tin hoặc nghiên cứu, giữ nguyên dạng gốc và dùng từ chỉ lượng như 'much / a great deal of / pieces of' thay vì thêm -s.",
    examplePatternEn: "Further research is needed before drawing conclusions.",
    examplePatternVi: "Cần thêm nghiên cứu trước khi rút ra kết luận.",
    suggestion: (m) => m.slice(0, -1),
  },
  {
    regex: /\bamount of\s+(people|students|cars|vehicles|visitors|users|workers|children|books|houses)\b/gi,
    category: "countable_uncountable",
    criterion: "Lexical Resource",
    severity: "medium",
    problemLabelVi: "Nhầm lẫn 'amount of' với 'number of'",
    explanationVi:
      "'amount of' chỉ đi với danh từ không đếm được. Với danh từ đếm được số nhiều cần dùng 'number of'.",
    whyVi:
      "Các danh từ như people, students, visitors, cars đếm được từng đơn vị riêng lẻ nên phải đi với 'number of'.",
    transferRuleVi:
      "Đếm được từng chiếc/người -> a number of / the number of. Không đếm được (water, money, time) -> an amount of.",
    examplePatternEn: "A growing number of commuters choose bicycles.",
    examplePatternVi: "Ngày càng có nhiều người đi làm chọn xe đạp.",
    suggestion: (m) => m.replace(/amount of/i, "number of"),
  },
  {
    regex: /\baccording to me\b/gi,
    category: "unnatural_lexis",
    criterion: "Lexical Resource",
    severity: "medium",
    problemLabelVi: "Diễn đạt thiếu tự nhiên khi nêu quan điểm cá nhân",
    explanationVi:
      "Người bản xứ không dùng 'according to me' để nêu quan điểm cá nhân. Hãy dùng 'in my view' hoặc 'from my perspective'.",
    whyVi:
      "'According to' chỉ dùng để trích dẫn nguồn khác hoặc người khác, không đi với 'me'.",
    transferRuleVi:
      "Khi muốn nói theo ý tôi, dùng cố định 'in my view', 'in my opinion' hoặc 'from my perspective'.",
    examplePatternEn: "In my view, governments should invest more in public transit.",
    examplePatternVi: "Theo quan điểm của tôi, chính phủ nên đầu tư nhiều hơn vào giao thông công cộng.",
    suggestion: () => "in my view",
  },
  {
    regex: /\bdespite of\b/gi,
    category: "other",
    criterion: "Grammatical Range and Accuracy",
    severity: "high",
    problemLabelVi: "Thừa giới từ 'of' sau 'despite'",
    explanationVi:
      "'despite' đi trực tiếp với danh từ hoặc V-ing, không có giới từ 'of' đi kèm (chỉ 'in spite of' mới có 'of').",
    whyVi:
      "Nhiều người học trộn lẫn hai cụm đồng nghĩa 'despite' và 'in spite of'.",
    transferRuleVi:
      "Chỉ chọn một trong hai: 'despite + N/V-ing' HOẶC 'in spite of + N/V-ing', không trộn hai cụm lại.",
    examplePatternEn: "Despite the high initial cost, solar panels save money over time.",
    examplePatternVi: "Mặc dù chi phí ban đầu cao, pin mặt trời tiết kiệm tiền về lâu dài.",
    suggestion: () => "despite",
  },
  {
    regex: /\b(rose|increased|grew|climbed|dropped|fell|decreased)\s+to\s+\d+(?:\.\d+)?%\s+between\b/gi,
    category: "preposition_by_to",
    criterion: "Task Achievement / Task Response",
    severity: "medium",
    problemLabelVi: "Kiểm tra giới từ mô tả khoảng thời gian và mức đích",
    explanationVi:
      "Kiểm tra lại giới từ 'to' (chỉ mức đích) và 'by' (chỉ mức chênh lệch tăng thêm hoặc giảm đi).",
    whyVi:
      "Khi đặt 'between ... and ...' cạnh mốc phần trăm, hãy bảo đảm con số đích là giá trị cuối kỳ chứ không phải mức chênh lệch.",
    transferRuleVi:
      "Tăng từ A lên B trong khoảng thời gian: rose from A to B between Year 1 and Year 2.",
    examplePatternEn: "The proportion rose from 15% to 42% between 2010 and 2020.",
    examplePatternVi: "Tỷ lệ đã tăng từ 15% lên 42% trong giai đoạn 2010 đến 2020.",
    suggestion: (m) => m,
  },
  {
    regex: /\b(increased|rose|grew|decreased|dropped|fell)\s+by\s+\d+(?:\.\d+)?%\s+from\s+\d+(?:\.\d+)?%/gi,
    category: "percentage_vs_point",
    criterion: "Task Achievement / Task Response",
    severity: "medium",
    problemLabelVi: "Nhầm giữa '%' và 'percentage points'",
    explanationVi:
      "Khi nói mức chênh lệch giữa hai số phần trăm (ví dụ từ 20% lên 25%), cần dùng 'percentage points' thay cho '%'.",
    whyVi:
      "Nếu viết 'increased by 5% from 20%', người đọc có thể hiểu là 20% tăng thêm 5% của chính nó thành 21%, thay vì thành 25%.",
    transferRuleVi:
      "Hiệu số của hai con số % luôn là 'percentage points' (điểm phần trăm), hoặc viết thẳng 'rose from 20% to 25%'.",
    examplePatternEn: "The rate increased by 5 percentage points, from 20% to 25%.",
    examplePatternVi: "Tỷ lệ đã tăng thêm 5 điểm phần trăm, từ 20% lên 25%.",
    suggestion: (m) => m.replace(/%\s+from\b/i, " percentage points from"),
  },
  {
    regex: /\b(very|really)\s+(important|good|bad|big|small|many)\b/gi,
    category: "unnatural_lexis",
    criterion: "Lexical Resource",
    severity: "low",
    problemLabelVi: "Từ vựng còn đơn giản ('very + tính từ thường')",
    explanationVi:
      "Trong văn viết học thuật, nên thay các cụm 'very + tính từ đơn giản' bằng tính từ chính xác theo ngữ cảnh (crucial, considerable, detrimental).",
    whyVi:
      "Dùng tính từ học thuật đúng sắc thái giúp câu súc tích và nâng điểm Lexical Resource hơn so với ghép 'very' liên tục.",
    transferRuleVi:
      "Thay 'very important' -> 'crucial / vital', 'very big' -> 'substantial / considerable', 'very bad' -> 'detrimental / severe'.",
    examplePatternEn: "Affordable childcare plays a crucial role in workforce participation.",
    examplePatternVi: "Dịch vụ giữ trẻ giá hợp lý đóng vai trò thiết yếu đối với sự tham gia lực lượng lao động.",
    suggestion: (m) => {
      const lower = m.toLowerCase();
      if (lower.includes("important")) return "crucial";
      if (lower.includes("good")) return "beneficial";
      if (lower.includes("bad")) return "detrimental";
      if (lower.includes("big")) return "substantial";
      if (lower.includes("small")) return "negligible";
      if (lower.includes("many")) return "numerous";
      return m;
    },
  },
];

function findSentenceWithFragment(sentences: string[], fragment: string): string | undefined {
  const lowerFrag = fragment.toLowerCase();
  return sentences.find((s) => s.toLowerCase().includes(lowerFrag));
}

export function detectVietnameseL1Errors(
  text: string,
  firstCriterionName = "Task Response",
): {
  errors: ExaminerErrorItem[];
  criterionNotes: Array<{ criterion: string; note: string }>;
} {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const errors: ExaminerErrorItem[] = [];
  const criterionNotes: Array<{ criterion: string; note: string }> = [];

  for (const detector of VIET_L1_DETECTORS) {
    const matches = text.match(detector.regex);
    if (!matches) continue;
    for (const m of matches.slice(0, 2)) {
      const cleanMatch = m.trim();
      const correction = detector.suggestion(cleanMatch);
      const sentOrig = findSentenceWithFragment(sentences, cleanMatch);
      const sentFixed =
        sentOrig && correction !== cleanMatch
          ? sentOrig.replace(cleanMatch, correction)
          : undefined;
      errors.push({
        original: cleanMatch,
        correction,
        category: detector.category,
        severity: detector.severity,
        explanationVi: detector.explanationVi,
        kind: "actual_error",
        problemLabelVi: detector.problemLabelVi,
        whyVi: detector.whyVi,
        transferRuleVi: detector.transferRuleVi,
        examplePatternEn: detector.examplePatternEn,
        examplePatternVi: detector.examplePatternVi,
        intendedMeaningVi: detector.intendedMeaningVi?.(cleanMatch),
        correctedVi: detector.correctedVi?.(cleanMatch, correction),
        sentenceOriginal: sentOrig,
        sentenceCorrected: sentFixed,
      });
      const targetCrit =
        detector.criterion === "Task Achievement / Task Response"
          ? firstCriterionName
          : detector.criterion;
      criterionNotes.push({
        criterion: targetCrit,
        note: `${cleanMatch}: ${detector.explanationVi}`,
      });
    }
  }

  return { errors, criterionNotes };
}

const MECHANICAL_LINKERS = [
  "firstly",
  "secondly",
  "thirdly",
  "moreover",
  "furthermore",
  "in addition",
  "on the other hand",
  "in conclusion",
];

/**
 * Deterministic offline IELTS Writing diagnostic analyzer.
 * Strictly avoids fabricating full IELTS band scores from regex/length heuristics.
 * Reports concrete structural checks, sentence diagnostics, and Vietnamese L1 traps.
 */
export function analyzeWritingOffline(input: OfflineWritingAnalysisInput): WritingReviewPayload {
  const text = input.essayText.trim();
  const wordCount = countIeltsWords(text);
  const minWords = input.taskType === "writing_task_1" ? 150 : 250;
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const detectedErrors: ExaminerErrorItem[] = [];
  const sentenceDiagnostics: NonNullable<WritingReviewPayload["sentenceDiagnostics"]> = [];
  const criterionErrorMap: Record<string, string[]> = {
    [input.taskType === "writing_task_1" ? "Task Achievement" : "Task Response"]: [],
    "Coherence and Cohesion": [],
    "Lexical Resource": [],
    "Grammatical Range and Accuracy": [],
  };

  const firstCriterionName =
    input.taskType === "writing_task_1" ? "Task Achievement" : "Task Response";

  const l1Check = detectVietnameseL1Errors(text, firstCriterionName);
  detectedErrors.push(...l1Check.errors);
  for (const item of l1Check.criterionNotes) {
    criterionErrorMap[item.criterion]?.push(item.note);
  }

  // Sentence-by-sentence diagnostics (length, comma-splice heuristic, detector hits)
  sentences.forEach((sent, idx) => {
    const swc = countIeltsWords(sent);
    if (swc > 38) {
      sentenceDiagnostics.push({
        sentenceIndex: idx + 1,
        originalSentence: sent,
        issueType: "Câu quá dài",
        commentVi: `Câu này dài ${swc} từ nên dễ rối nghĩa hoặc sai dấu câu. Cân nhắc tách thành 2 câu rõ ý.`,
        minimalFix: sent,
      });
    } else if (/,\s+(however|therefore|moreover|furthermore|consequently)\s*,/i.test(sent)) {
      const fixed = sent.replace(/,\s+(however|therefore|moreover|furthermore|consequently)\s*,/i, "; $1,");
      sentenceDiagnostics.push({
        sentenceIndex: idx + 1,
        originalSentence: sent,
        issueType: "Comma splice với trạng từ nối",
        commentVi:
          "Trước however, therefore, moreover cần dùng dấu chấm câu hoặc dấu chấm phẩy (;), không dùng dấu phẩy đơn để nối hai mệnh đề độc lập.",
        minimalFix: fixed,
      });
      criterionErrorMap["Grammatical Range and Accuracy"]?.push(
        `Câu ${idx + 1}: dấu phẩy trước trạng từ nối (${sent.slice(0, 50)}...)`,
      );
    }
  });

  // Check Task 1 Overview presence heuristic
  const hasOverviewSignal =
    /\b(overall|in general|generally|it is clear that|at first glance|the most noticeable)\b/i.test(
      text,
    );
  if (input.taskType === "writing_task_1" && !hasOverviewSignal && wordCount >= 60) {
    const msg =
      "Bài Task 1 chưa thấy dấu hiệu đoạn Overview tách riêng rõ ràng (ví dụ bắt đầu bằng 'Overall, ...'). Thiếu Overview rõ khiến Task Achievement bị giới hạn ở mức 5.0 đến 5.5.";
    detectedErrors.push({
      original: paragraphs[1] ? paragraphs[1].slice(0, 70) : "Thân bài đầu tiên",
      correction: "Overall, ...",
      category: "missing_overview",
      severity: "high",
      explanationVi: msg,
      kind: "actual_error",
    });
    criterionErrorMap[firstCriterionName]?.push(msg);
  }

  // Check mechanical linker density
  const lower = text.toLowerCase();
  let linkerCount = 0;
  for (const l of MECHANICAL_LINKERS) {
    const hits = lower.match(new RegExp(`\\b${l}\\b`, "g"));
    if (hits) linkerCount += hits.length;
  }
  if (linkerCount >= 4) {
    const msg =
      "Bài viết đang dùng nhiều từ nối liệt kê đầu câu. Để tự nhiên hơn ở Coherence and Cohesion, hãy thay một phần bằng đại từ quy chiếu (this trend, such policies) hoặc mệnh đề quan hệ.";
    detectedErrors.push({
      original: `Dùng ${linkerCount} từ nối liệt kê đầu câu`,
      correction: "Thay bằng referencing (this trend, such measures) hoặc mệnh đề quan hệ",
      category: "mechanical_linkers",
      severity: "medium",
      explanationVi: msg,
      kind: "improvement_suggestion",
    });
    criterionErrorMap["Coherence and Cohesion"]?.push(msg);
  }

  // Word repetition check (content words >= 5 chars repeated >= 5 times)
  const words = lower.match(/\b[a-z]{5,}\b/g) ?? [];
  const freq = new Map<string, number>();
  for (const w of words) {
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const repeatedWords = [...freq.entries()]
    .filter(
      ([w, c]) =>
        c >= 5 && !["which", "there", "their", "these", "those", "about", "while"].includes(w),
    )
    .map(([w]) => w);

  if (repeatedWords.length > 0) {
    const msg = `Một số từ (${repeatedWords.slice(0, 3).join(", ")}) lặp lại nhiều lần. Hãy đổi dạng từ hoặc dùng cụm thay thế tự nhiên theo ngữ cảnh.`;
    detectedErrors.push({
      original: repeatedWords.slice(0, 3).join(", "),
      correction: "Dùng từ đồng nghĩa hoặc đại từ thay thế theo ngữ cảnh",
      category: "unnatural_lexis",
      severity: "low",
      explanationVi: msg,
      kind: "improvement_suggestion",
    });
    criterionErrorMap["Lexical Resource"]?.push(msg);
  }

  const avgSentenceLen = sentences.length > 0 ? wordCount / sentences.length : 0;
  const actualErrorCount = detectedErrors.filter((e) => e.kind === "actual_error").length;

  const strengthsVi: string[] = [];
  if (wordCount >= minWords) {
    strengthsVi.push(`Đạt đủ độ dài tối thiểu (${wordCount}/${minWords} từ).`);
  }
  if (paragraphs.length >= 4) {
    strengthsVi.push(`Chia đoạn rõ ràng (${paragraphs.length} đoạn).`);
  }
  if (input.taskType === "writing_task_1" && hasOverviewSignal) {
    strengthsVi.push("Đã có tín hiệu đoạn Overview tổng quan.");
  }
  if (actualErrorCount === 0 && wordCount >= 80) {
    strengthsVi.push("Không phát hiện lỗi mẫu người Việt phổ biến trong các câu đã viết.");
  }
  if (strengthsVi.length === 0) {
    strengthsVi.push("Đã bắt đầu hình thành bài viết theo đề; cần mở rộng đủ độ dài và chia đoạn rõ.");
  }

  return {
    isEstimated: true,
    analysisMode: "offline_rules_only",
    disclaimerVi:
      "Chế độ ngoại tuyến chỉ kiểm tra lỗi ngữ pháp phổ biến, độ dài, chia đoạn và cấu trúc câu (chưa đủ cơ sở để gán điểm band Task Response hay điểm tổng). Hãy dùng Gemini API hoặc chế độ Gemini Ultra thủ công để nhận đánh giá 4 tiêu chí.",
    taskType: input.taskType,
    estimatedBand: null,
    criteria: [
      {
        criterion: firstCriterionName,
        estimatedBand: null,
        evidenceQuotes: [paragraphs[0]?.slice(0, 90) || "Chưa có đoạn mở bài đủ rõ"],
        commentVi:
          wordCount < minWords
            ? `Bài viết mới có ${wordCount} từ (tối thiểu ${minWords} từ). Quy tắc ngoại tuyến không chấm điểm ý tưởng; hãy đối chiếu từng luận điểm với dàn ý hoặc gửi Gemini Ultra để chấm chi tiết.`
            : `Độ dài đạt ${wordCount} từ. Cần AI hoặc người hướng dẫn kiểm tra độ xác đáng của lập luận và dẫn chứng.`,
      },
      {
        criterion: "Coherence and Cohesion",
        estimatedBand: null,
        evidenceQuotes: [`Số đoạn văn: ${paragraphs.length}`, `Từ nối đầu câu: ${linkerCount}`],
        commentVi:
          paragraphs.length < 4
            ? "Nên tách rõ 4 đoạn (Mở bài, Tổng quan hoặc Thân bài 1, Thân bài 2, Kết luận nếu là Task 2)."
            : "Bố cục đoạn rõ ràng; rà soát lại cách nối ý giữa các câu trong từng đoạn.",
      },
      {
        criterion: "Lexical Resource",
        estimatedBand: null,
        evidenceQuotes:
          repeatedWords.length > 0
            ? [`Từ lặp nhiều: ${repeatedWords.slice(0, 3).join(", ")}`]
            : ["Chưa phát hiện lặp từ khóa bất thường"],
        commentVi:
          repeatedWords.length > 0
            ? "Cần paraphrase các từ lặp nhiều lần bằng collocation phù hợp ngữ cảnh."
            : "Kiểm tra lại sự tự nhiên của các cặp động từ và danh từ (collocation).",
      },
      {
        criterion: "Grammatical Range and Accuracy",
        estimatedBand: null,
        evidenceQuotes: [
          `Độ dài trung bình mỗi câu: ${avgSentenceLen.toFixed(1)} từ`,
          `Lỗi mẫu phát hiện ngoại tuyến: ${actualErrorCount}`,
        ],
        commentVi:
          actualErrorCount > 0
            ? "Cần sửa các lỗi ngữ pháp đã đánh dấu trước khi nâng độ phức tạp câu."
            : "Chưa thấy lỗi trong danh sách mẫu phổ biến; hãy kiểm tra thêm mạo từ, chia thì và hòa hợp chủ vị.",
      },
    ],
    strengthsVi,
    topErrors: detectedErrors,
    sentenceDiagnostics,
    criterionErrorMap,
    minimalFixEn: detectedErrors.length > 0 ? applySimpleFixes(text, detectedErrors) : text,
    upgradedVersionEn:
      "Bản nâng cấp đầy đủ giữ nguyên lập trường của bạn chỉ được tạo khi dùng Gemini API hoặc chế độ Gemini Ultra thủ công.",
    remediationDrillVi:
      detectedErrors[0]?.explanationVi ??
      "Chọn một đoạn thân bài và viết lại sao cho mỗi luận điểm đều có câu giải thích nguyên nhân và ví dụ cụ thể.",
    rewriteInstructionVi:
      "Hãy giữ nguyên quan điểm của bạn, sửa các lỗi đã chỉ ra và viết lại hoàn chỉnh trước khi đối chiếu hai phiên bản.",
    source: "offline_analyzer",
  };
}

function applySimpleFixes(text: string, errors: ExaminerErrorItem[]): string {
  let out = text;
  for (const err of errors) {
    if (
      err.kind === "actual_error" &&
      err.original &&
      err.correction &&
      err.original !== err.correction
    ) {
      out = out.replace(err.original, err.correction);
    }
  }
  return out;
}
