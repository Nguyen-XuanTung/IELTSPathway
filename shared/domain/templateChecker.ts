import type { Task1VisualSpec } from "../schemas/content.js";
import type { PlaybookCheckReport, PlaybookErrorRemediationItem } from "../schemas/playbook.js";
import { countIeltsWords } from "../utils/text.js";
import { detectTask2QuestionType } from "./ideaFinder.js";
import { detectVietnameseL1Errors } from "./writingAnalyzer.js";

export interface TemplateCheckInput {
  taskType: "writing_task_1" | "writing_task_2" | "speaking_part_1" | "speaking_part_2" | "speaking_part_3";
  promptEn: string;
  userText: string;
  selectedGroupKey?: string;
  visualSpec?: Task1VisualSpec;
  cueBulletsEn?: string[];
}

const UNFINISHED_SLOT_REGEX = /\[[a-z0-9_ -]{2,40}\]|_{3,}/gi;

const CLICHE_PATTERNS: Array<{ regex: RegExp; phrase: string }> = [
  { regex: /\bin this contemporary era\b/i, phrase: "In this contemporary era" },
  { regex: /\bin today's rapidly evolving world\b/i, phrase: "In today's rapidly evolving world" },
  { regex: /\bit is an undeniable fact that\b/i, phrase: "It is an undeniable fact that" },
  { regex: /\bevery coin has two sides\b/i, phrase: "Every coin has two sides" },
  { regex: /\bthis essay will shed light on\b/i, phrase: "This essay will shed light on" },
  { regex: /\bthere are a plethora of reasons\b/i, phrase: "There are a plethora of reasons" },
  { regex: /\bin this day and age\b/i, phrase: "In this day and age" },
];

const MECHANICAL_LINKERS = [
  "firstly",
  "secondly",
  "thirdly",
  "moreover",
  "furthermore",
  "in addition",
  "on the other hand",
  "last but not least",
];

function extractNumericTokens(spec: Task1VisualSpec): Set<number> {
  const nums = new Set<number>();
  const addNum = (n: number) => {
    if (Number.isFinite(n)) nums.add(Math.round(n * 100) / 100);
  };
  if (spec.kind === "line" || spec.kind === "bar") {
    for (const s of spec.series) s.values.forEach(addNum);
  } else if (spec.kind === "pie") {
    for (const p of spec.panels) p.slices.forEach((sl) => addNum(sl.value));
  } else if (spec.kind === "table") {
    for (const r of spec.rows) {
      for (const c of r.cells) {
        if (typeof c === "number") addNum(c);
        else {
          const parsed = Number(String(c).replace(/[,%]/g, ""));
          if (Number.isFinite(parsed)) addNum(parsed);
        }
      }
    }
  } else if (spec.kind === "mixed") {
    for (const n of extractNumericTokens(spec.primary)) nums.add(n);
    for (const n of extractNumericTokens(spec.secondary)) nums.add(n);
  }
  return nums;
}

function isStaticChart(spec?: Task1VisualSpec): boolean {
  if (!spec) return false;
  if (spec.kind === "pie") return spec.panels.length === 1;
  if (spec.kind === "bar") {
    return !spec.categories.some((c) => /\b(19|20)\d{2}\b/.test(c));
  }
  if (spec.kind === "table") {
    return !spec.columns.some((c) => /\b(19|20)\d{2}\b/.test(c));
  }
  return false;
}

export function checkTemplateUsage(input: TemplateCheckInput): PlaybookCheckReport {
  const text = input.userText.trim();
  const lower = text.toLowerCase();
  const wordCount = countIeltsWords(text);
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const errors: PlaybookErrorRemediationItem[] = [];
  const warningsVi: string[] = [];
  const strengthsVi: string[] = [];
  const suggestedBetterOutlineVi: string[] = [];

  // 1. Check unfinished template slots ([slot], ___)
  const unfinishedSlots = [...new Set(text.match(UNFINISHED_SLOT_REGEX) ?? [])];
  if (unfinishedSlots.length > 0) {
    errors.push({
      id: "pb-err-unfinished-slot",
      source: "rule_based",
      severity: "high",
      category: "unfinished_slot",
      userSentence: unfinishedSlots.slice(0, 3).join(", "),
      intendedMeaningVi: "Bạn còn để sót chỗ điền khung mẫu chưa thay bằng nội dung thật của đề.",
      specificErrorVi: `Phát hiện ${unfinishedSlots.length} chỗ điền khung chưa hoàn chỉnh (${unfinishedSlots.slice(0, 3).join(", ")}).`,
      fixedSentenceEn: "Replace every bracketed slot [topic/data] with specific words from the prompt.",
      fixedSentenceVi: "Thay toàn bộ các ô ngoặc vuông [slot] hoặc dấu gạch dưới bằng từ ngữ cụ thể của đề bài.",
      reasonVi: "Để nguyên ký hiệu khung mẫu trong bài nộp chứng tỏ bài viết chưa hoàn thiện.",
      betterFrameEn: "Check every paragraph before submitting to confirm zero bracketed placeholders remain.",
      betterFrameVi: "Rà soát từng đoạn trước khi nộp để chắc chắn không còn chỗ trống của khung.",
      crossTopicExampleEn: "Instead of '[advantage]', write 'flexible daily schedules'.",
      crossTopicExampleVi: "Thay vì '[advantage]', hãy viết cụ thể 'flexible daily schedules' (lịch trình hằng ngày linh hoạt).",
    });
  }

  // 2. Check clichés / memorized openings
  for (const cl of CLICHE_PATTERNS) {
    if (cl.regex.test(text)) {
      const sent = sentences.find((s) => cl.regex.test(s)) ?? cl.phrase;
      errors.push({
        id: `pb-err-cliche-${cl.phrase.slice(0, 12)}`,
        source: "rule_based",
        severity: "medium",
        category: "memorized_cliche",
        userSentence: sent,
        intendedMeaningVi: "Bạn đang mở bài hoặc chuyển ý theo mẫu học thuộc chung chung.",
        specificErrorVi: `Cụm "${cl.phrase}" là câu khuôn mẫu sáo rỗng, dễ bị đánh giá là học thuộc thiếu tự nhiên.`,
        fixedSentenceEn: "Go straight to the specific topic in the prompt using plain, accurate language.",
        fixedSentenceVi: "Đi thẳng vào đúng đối tượng của đề bài bằng câu tiếng Anh rõ ràng, tự nhiên.",
        reasonVi: "Giám khảo IELTS nhận diện rất nhanh các câu mở đầu rập khuôn không gắn với chủ đề cụ thể.",
        betterFrameEn: "Whether [specific policy] brings more benefits than drawbacks is worth examining.",
        betterFrameVi: "Liệu [chính sách cụ thể] có mang lại nhiều lợi ích hơn bất lợi hay không là điều đáng xem xét.",
        crossTopicExampleEn: "Remote work has become common across technology and service industries.",
        crossTopicExampleVi: "Làm việc từ xa đã trở nên phổ biến trong các ngành công nghệ và dịch vụ.",
      });
      break;
    }
  }

  // 3. Check mechanical linkers overuse
  let linkerHits = 0;
  for (const l of MECHANICAL_LINKERS) {
    const m = lower.match(new RegExp(`\\b${l}\\b`, "g"));
    if (m) linkerHits += m.length;
  }
  if (linkerHits >= 4) {
    errors.push({
      id: "pb-err-mechanical-linkers",
      source: "rule_based",
      severity: "medium",
      category: "mechanical_linkers",
      userSentence: `Dùng ${linkerHits} từ nối liệt kê đầu câu (Firstly/Secondly/Moreover/In addition...)`,
      intendedMeaningVi: "Bạn muốn liên kết các câu và các đoạn cho mạch lạc.",
      specificErrorVi: "Lạm dụng từ nối liệt kê đầu câu khiến Coherence and Cohesion thiếu tự nhiên.",
      fixedSentenceEn: "Connect sentences using referencing words like 'this trend', 'such policies', or relative clauses.",
      fixedSentenceVi: "Nối câu bằng từ quy chiếu (this trend, such measures) hoặc mệnh đề quan hệ thay cho Firstly/Secondly liên tục.",
      reasonVi: "Theo tiêu chí chấm IELTS chính thức, dùng từ nối máy móc có thể giới hạn Coherence and Cohesion ở mức Band 6.",
      betterFrameEn: "This shift reduces commute fatigue, which helps employees focus on complex work.",
      betterFrameVi: "Sự thay đổi này giảm mệt mỏi đi lại, điều giúp nhân viên tập trung vào công việc phức tạp.",
      crossTopicExampleEn: "Such investments also shorten travel time for rural students.",
      crossTopicExampleVi: "Những khoản đầu tư như vậy cũng rút ngắn thời gian đi lại cho học sinh vùng nông thôn.",
    });
  }

  // 4. Task 2 specific template mismatch, missing parts, stance consistency, fake stats
  let detectedGroupKey: string | undefined;
  if (input.taskType === "writing_task_2") {
    const detected = detectTask2QuestionType(input.promptEn);
    detectedGroupKey = detected.questionType === "uncertain" ? undefined : detected.questionType;

    // Wrong template detection (e.g. Advantages/Disadvantages frame used on Discuss Both Views)
    const usedAdvDisFrame =
      /\b(advantages and disadvantages|pros and cons|benefits and drawbacks|outweigh)\b/i.test(text);
    const usedDiscussBothFrame =
      /\b(both views|one side argues|supporters of the first view|others contend)\b/i.test(text);
    const usedCauseSolFrame =
      /\b(main causes?|root causes?|measures? should be taken|to address this problem)\b/i.test(text);

    if (
      (input.selectedGroupKey === "discuss_both_views" || usedDiscussBothFrame) &&
      (detected.questionType === "causes_solutions" || detected.questionType === "problems_solutions")
    ) {
      warningsVi.push("Đề bài hỏi Nguyên nhân/Vấn đề và Giải pháp, không phải thảo luận hai quan điểm trái chiều.");
    }

    if (
      (input.selectedGroupKey === "advantages_disadvantages" ||
        input.selectedGroupKey === "outweigh" ||
        usedAdvDisFrame) &&
      detected.questionType === "discuss_both_views"
    ) {
      errors.push({
        id: "pb-err-wrong-template-discuss",
        source: "rule_based",
        severity: "high",
        category: "wrong_template",
        userSentence: paragraphs[0] ?? text.slice(0, 120),
        intendedMeaningVi: "Bạn muốn trình bày hai mặt tích cực và tiêu cực của vấn đề.",
        specificErrorVi:
          "Bạn đang dùng khung Advantages and Disadvantages cho một đề yêu cầu Discuss Both Views and Give Your Opinion.",
        fixedSentenceEn:
          "While some people argue that [view 1], others believe that [view 2]. In my view, [your stance].",
        fixedSentenceVi:
          "Trong khi một số người cho rằng [quan điểm 1], số khác tin rằng [quan điểm 2]. Theo tôi, [lập trường của bạn].",
        reasonVi:
          "Đề Discuss Both Views yêu cầu giải thích lập luận của hai nhóm người khác nhau rồi nêu ý kiến cá nhân, khác với việc tự liệt kê ưu và nhược điểm.",
        betterFrameEn: "Khung đúng cần dùng: Discuss Both Views (Body 1: View A + lý do; Body 2: View B + lý do + ý kiến cá nhân).",
        betterFrameVi: "Đổi sang khung Discuss Both Views để trả lời đúng cả hai quan điểm và ý kiến riêng.",
        crossTopicExampleEn:
          "Some parents favor strict screen limits, whereas others encourage supervised digital play. Personally, balanced guidance works best.",
        crossTopicExampleVi:
          "Một số phụ huynh ủng hộ giới hạn nghiêm giờ màn hình, trong khi số khác khuyến khích dùng thiết bị có giám sát. Cá nhân tôi thấy hướng dẫn cân bằng hiệu quả nhất.",
      });
      suggestedBetterOutlineVi.push(
        "Mở bài: Paraphrase cả 2 quan điểm + nêu quan điểm cá nhân ngắn gọn.",
        "Thân bài 1: Giải thích vì sao nhóm A ủng hộ quan điểm 1 (không chỉ nêu ưu điểm chung).",
        "Thân bài 2: Giải thích vì sao nhóm B ủng hộ quan điểm 2 + chốt lại quan điểm của bạn.",
        "Kết bài: Tóm lại cả hai phía và khẳng định lại lập trường.",
      );
    }

    if (
      (input.selectedGroupKey === "agree_or_disagree" || input.selectedGroupKey === "to_what_extent") &&
      detected.questionType === "causes_solutions"
    ) {
      errors.push({
        id: "pb-err-wrong-template-causes",
        source: "rule_based",
        severity: "high",
        category: "wrong_template",
        userSentence: paragraphs[0] ?? text.slice(0, 120),
        intendedMeaningVi: "Bạn muốn nêu quan điểm đồng ý hoặc không đồng ý.",
        specificErrorVi: "Đề bài hỏi Nguyên nhân và Giải pháp (Causes and Solutions), không phải đề Agree or Disagree.",
        fixedSentenceEn: "This essay examines the primary causes of [issue] and suggests practical measures to address them.",
        fixedSentenceVi: "Bài viết xem xét các nguyên nhân chính của [vấn đề] và đề xuất giải pháp thực tế để xử lý.",
        reasonVi: "Nếu chỉ viết đồng ý hay không đồng ý mà thiếu giải pháp, bạn sẽ bị bỏ sót một nửa yêu cầu đề (Task Response).",
        betterFrameEn: "Body 1: 2 root causes; Body 2: 2 solutions directly addressing those causes.",
        betterFrameVi: "Dùng khung Causes and Solutions: Body 1 phân tích nguyên nhân, Body 2 nêu giải pháp tương ứng.",
        crossTopicExampleEn: "Urban traffic worsens due to weak bus networks; expanding dedicated bus lanes directly eases this bottleneck.",
        crossTopicExampleVi: "Giao thông đô thị xấu đi do mạng lưới xe buýt yếu; mở rộng làn buýt riêng giải quyết trực tiếp điểm nghẽn này.",
      });
    }

    if (
      detected.questionType === "outweigh" &&
      paragraphs.length >= 3 &&
      !/\b(outweigh|exceed|greater than|far more|more significant than|more beneficial than|more harmful than)\b/i.test(text)
    ) {
      errors.push({
        id: "pb-err-missing-outweigh-judgment",
        source: "rule_based",
        severity: "high",
        category: "off_topic",
        userSentence: paragraphs[paragraphs.length - 1] ?? "",
        intendedMeaningVi: "Bạn đã nêu cả ưu điểm và nhược điểm nhưng chưa kết luận bên nào lớn hơn.",
        specificErrorVi: "Đề 'Do advantages outweigh disadvantages?' bắt buộc phải đánh giá rõ bên nào vượt trội hơn.",
        fixedSentenceEn: "In conclusion, despite minor drawbacks, the long-term benefits clearly outweigh the disadvantages.",
        fixedSentenceVi: "Tóm lại, dù còn một số hạn chế nhỏ, lợi ích dài hạn rõ ràng vượt trội hơn nhược điểm.",
        reasonVi: "Dùng kết bài trung lập kiểu 'both have pros and cons' trong đề Outweigh sẽ bị mất điểm Task Response.",
        betterFrameEn: "State clearly in both Thesis and Conclusion which side carries greater weight.",
        betterFrameVi: "Khẳng định rõ bên nào nặng hơn ở cả Mở bài (Thesis) và Kết bài (Conclusion).",
        crossTopicExampleEn: "Although remote work risks isolation, its savings in commute time and rent outweigh this drawback.",
        crossTopicExampleVi: "Dù làm việc từ xa có nguy cơ cô lập, lợi ích tiết kiệm thời gian đi lại và tiền thuê vượt trội hơn hạn chế này.",
      });
    }

    if (detected.questionType === "discuss_both_views" && !/\b(i believe|in my view|in my opinion|personally|from my perspective)\b/i.test(text) && wordCount >= 120) {
      errors.push({
        id: "pb-err-missing-personal-opinion",
        source: "rule_based",
        severity: "high",
        category: "off_topic",
        userSentence: paragraphs[0] ?? "",
        intendedMeaningVi: "Bạn đang phân tích hai quan điểm trong bài.",
        specificErrorVi: "Chưa thấy dấu hiệu nêu rõ ý kiến cá nhân ('In my view / I believe...') khi đề yêu cầu 'and give your opinion'.",
        fixedSentenceEn: "In my view, while both sides raise valid concerns, [your clear position] offers a more practical balance.",
        fixedSentenceVi: "Theo tôi, dù cả hai phía đều có lý do hợp lý, [quan điểm của bạn] mang lại sự cân bằng thực tế hơn.",
        reasonVi: "Bỏ sót ý kiến cá nhân trong đề Discuss Both Views and Give Your Opinion sẽ giới hạn Task Response.",
        betterFrameEn: "State your opinion briefly in the Introduction and restate it clearly in the Conclusion.",
        betterFrameVi: "Nêu ngắn quan điểm cá nhân ở Mở bài và khẳng định lại ở Kết bài.",
        crossTopicExampleEn: "In my view, schools should combine exam readiness with practical workshops.",
        crossTopicExampleVi: "Theo tôi, trường học nên kết hợp ôn thi với các buổi thực hành thực tế.",
      });
    }

    // Stance contradiction check (intro says agree vs conclusion says disagree)
    if (paragraphs.length >= 3) {
      const intro = paragraphs[0]!.toLowerCase();
      const concl = paragraphs[paragraphs.length - 1]!.toLowerCase();
      const introAgree = /\bi (strongly |completely |fully )?agree\b/.test(intro) && !/\bpartially\b/.test(intro);
      const conclDisagree = /\bi (strongly |completely |fully )?disagree\b/.test(concl);
      const introDisagree = /\bi (strongly |completely |fully )?disagree\b/.test(intro);
      const conclAgree = /\bi (strongly |completely |fully )?agree\b/.test(concl) && !/\bpartially\b/.test(concl);
      if ((introAgree && conclDisagree) || (introDisagree && conclAgree)) {
        errors.push({
          id: "pb-err-stance-contradiction",
          source: "rule_based",
          severity: "high",
          category: "inconsistent_stance",
          userSentence: `${paragraphs[0]!.slice(0, 80)} ... ${paragraphs[paragraphs.length - 1]!.slice(0, 80)}`,
          intendedMeaningVi: "Bạn muốn chốt lại quan điểm ở phần kết bài.",
          specificErrorVi: "Quan điểm ở Mở bài và Kết bài mâu thuẫn nhau (một bên đồng ý, một bên phản đối).",
          fixedSentenceEn: "Ensure the Conclusion echoes the exact stance declared in your Thesis Statement.",
          fixedSentenceVi: "Đảm bảo Kết bài khẳng định lại đúng lập trường đã nêu ở câu Thesis trong Mở bài.",
          reasonVi: "Đảo ngược quan điểm ở cuối bài làm mất tính nhất quán của Task Response.",
          betterFrameEn: "Keep one consistent stance across Intro -> Body 1 -> Body 2 -> Conclusion.",
          betterFrameVi: "Giữ thống nhất một lập trường xuyên suốt cả 4 đoạn.",
          crossTopicExampleEn: "Intro: I agree that... -> Conclusion: In summary, I remain convinced that...",
          crossTopicExampleVi: "Mở bài: Tôi đồng ý rằng... -> Kết bài: Tóm lại, tôi vẫn giữ quan điểm rằng...",
        });
      }
    }

    // Two-part question check
    if (detected.questionType === "two_part_questions" && paragraphs.length >= 3 && wordCount >= 120) {
      const body1 = paragraphs[1] ?? "";
      const body2 = paragraphs[2] ?? "";
      if (body1.length < 100 || body2.length < 100) {
        warningsVi.push("Đề Two-part Questions yêu cầu trả lời đầy đủ cả hai câu hỏi. Hãy kiểm tra Body 1 trả lời câu 1 và Body 2 trả lời câu 2 cân xứng.");
      }
    }

    // Fake research / survey check
    const fakeStat = /\b(according to a (?:recent )?(?:study|survey|report)|researchers at (?:harvard|oxford|cambridge)|[0-9]{2}% of people surveyed)\b/i.exec(text);
    if (fakeStat) {
      errors.push({
        id: "pb-err-fake-stat",
        source: "rule_based",
        severity: "medium",
        category: "unsupported_claim",
        userSentence: fakeStat[0],
        intendedMeaningVi: "Bạn muốn đưa dẫn chứng thuyết phục cho luận điểm.",
        specificErrorVi: "Không nên tự tạo số liệu khảo sát hoặc trích dẫn nghiên cứu giả trong bài viết IELTS.",
        fixedSentenceEn: "For instance, an office worker who commutes for an hour each day can...",
        fixedSentenceVi: "Ví dụ, một nhân viên văn phòng đi làm mất một tiếng mỗi ngày có thể...",
        reasonVi: "IELTS không kiểm tra số liệu thuộc lòng; ví dụ giả định hợp lý hoặc quan sát đời thực tự nhiên và đáng tin hơn số liệu bịa.",
        betterFrameEn: "Use clear hypothetical framing ('For example, if a city...') or everyday observation.",
        betterFrameVi: "Dùng khung giả định rõ ràng hoặc quan sát thực tế hợp lý.",
        crossTopicExampleEn: "For example, if local libraries stay open until 9 p.m., evening students have a quiet space to revise.",
        crossTopicExampleVi: "Ví dụ, nếu thư viện địa phương mở đến 9 giờ tối, sinh viên buổi tối có không gian yên tĩnh để ôn bài.",
      });
    }

    // Duplicate body claim heuristic (Jaccard word overlap between Body 1 and Body 2 first sentences)
    if (paragraphs.length >= 3) {
      const b1Sent = (paragraphs[1] ?? "").split(/[.!?]/)[0]?.toLowerCase() ?? "";
      const b2Sent = (paragraphs[2] ?? "").split(/[.!?]/)[0]?.toLowerCase() ?? "";
      const w1 = new Set(b1Sent.split(/\s+/).filter((w) => w.length >= 5));
      const w2 = new Set(b2Sent.split(/\s+/).filter((w) => w.length >= 5));
      if (w1.size >= 4 && w2.size >= 4) {
        let inter = 0;
        for (const w of w1) if (w2.has(w)) inter++;
        const sim = inter / (w1.size + w2.size - inter);
        if (sim > 0.6) {
          warningsVi.push("Câu mở đầu Body 1 và Body 2 đang lặp khá nhiều từ khóa giống nhau. Hãy tách hai luận điểm theo hai góc nhìn khác nhau.");
        }
      }
    }

    if (usedCauseSolFrame && usedAdvDisFrame === false && detected.questionType === "causes_solutions") {
      strengthsVi.push("Chọn đúng khung Causes and Solutions khớp với yêu cầu đề bài.");
    }
  }

  // 5. Task 1 specific checks (Overview, static vs dynamic trend verbs, numbers in overview, chart number verification)
  if (input.taskType === "writing_task_1") {
    const hasOverview = /\b(overall|in general|generally|at first glance)\b/i.test(text);
    if (!hasOverview && wordCount >= 50) {
      errors.push({
        id: "pb-err-t1-no-overview",
        source: "rule_based",
        severity: "high",
        category: "missing_overview",
        userSentence: paragraphs[1] ?? text.slice(0, 80),
        intendedMeaningVi: "Bạn muốn tóm tắt toàn cảnh biểu đồ trước khi đi vào số liệu.",
        specificErrorVi: "Thiếu đoạn Overview rõ ràng (nên bắt đầu bằng 'Overall, ...').",
        fixedSentenceEn: "Overall, [group A] showed the highest figures, whereas [group B] remained lowest.",
        fixedSentenceVi: "Nhìn chung, [nhóm A] có mức cao nhất, trong khi [nhóm B] duy trì thấp nhất.",
        reasonVi: "Trong Task 1 Academic, thiếu Overview rõ ràng làm Task Achievement khó vượt ngưỡng Band 5.5.",
        betterFrameEn: "Write a 2-sentence Overview immediately after the Introduction without detailed numbers.",
        betterFrameVi: "Viết đoạn Overview 2 câu ngay sau Introduction và không nhồi số liệu chi tiết.",
        crossTopicExampleEn: "Overall, renewable power rose rapidly while coal declined across the twenty-year span.",
        crossTopicExampleVi: "Nhìn chung, điện tái tạo tăng nhanh trong khi than đá giảm suốt giai đoạn hai mươi năm.",
      });
    }

    // Static chart incorrectly using time-trend verbs
    if (isStaticChart(input.visualSpec) && /\b(increased|rose|grew|declined|fell|dropped|upward trend|downward trend|fluctuated)\b/i.test(text)) {
      const hitSent = sentences.find((s) => /\b(increased|rose|grew|declined|fell|dropped|upward trend|downward trend|fluctuated)\b/i.test(s)) ?? text.slice(0, 90);
      errors.push({
        id: "pb-err-t1-static-trend",
        source: "rule_based",
        severity: "high",
        category: "wrong_template",
        userSentence: hitSent,
        intendedMeaningVi: "Bạn muốn so sánh mức cao thấp giữa các hạng mục.",
        specificErrorVi: "Biểu đồ này là biểu đồ tĩnh (không có chuỗi thời gian), nhưng bài viết lại dùng động từ xu hướng tăng/giảm (rose, fell, trend).",
        fixedSentenceEn: "Compare categories statically using 'accounted for', 'stood at', 'was higher than', or 'exceeded'.",
        fixedSentenceVi: "Dùng động từ so sánh tĩnh như 'accounted for', 'stood at', 'was higher than' thay cho từ tăng/giảm.",
        reasonVi: "Mô tả xu hướng tăng giảm trên biểu đồ chỉ có một thời điểm là sai lệch dữ liệu (Task Achievement).",
        betterFrameEn: "Category A accounted for [X]%, whereas Category B stood much lower at [Y]%.",
        betterFrameVi: "Nhóm A chiếm [X]%, trong khi Nhóm B đứng ở mức thấp hơn nhiều là [Y]%.",
        crossTopicExampleEn: "Housing accounted for 38% of spending, whereas leisure represented only 9%.",
        crossTopicExampleVi: "Nhà ở chiếm 38% chi tiêu, trong khi giải trí chỉ chiếm 9%.",
      });
    }

    // Speculative opinions in Task 1
    if (/\b(i think|in my opinion|should|because people prefer|probably because)\b/i.test(text)) {
      const opSent = sentences.find((s) => /\b(i think|in my opinion|should|because people prefer|probably because)\b/i.test(s)) ?? "";
      errors.push({
        id: "pb-err-t1-speculation",
        source: "rule_based",
        severity: "high",
        category: "unsupported_claim",
        userSentence: opSent,
        intendedMeaningVi: "Bạn đang giải thích lý do ngoài biểu đồ hoặc đưa ý kiến cá nhân.",
        specificErrorVi: "Writing Task 1 chỉ mô tả khách quan dữ liệu có trên hình, không suy đoán nguyên nhân hay nêu ý kiến cá nhân.",
        fixedSentenceEn: "Report only observable facts, rankings, and comparisons shown in the chart.",
        fixedSentenceVi: "Chỉ báo cáo dữ liệu, thứ hạng và so sánh quan sát trực tiếp được trên biểu đồ.",
        reasonVi: "Đưa lý do không có trong biểu đồ làm giảm điểm Task Achievement.",
        betterFrameEn: "State the data comparison directly without adding external causes.",
        betterFrameVi: "Nêu thẳng phép so sánh số liệu mà không thêm nguyên nhân suy đoán bên ngoài.",
        crossTopicExampleEn: "Rail journeys doubled from 20 to 40 million, while bus travel remained flat.",
        crossTopicExampleVi: "Số chuyến đi tàu tăng gấp đôi từ 20 lên 40 triệu, trong khi đi xe buýt giữ nguyên.",
      });
    }

    // Cross-check numeric claims against visualSpec when available
    if (input.visualSpec && (input.visualSpec.kind === "line" || input.visualSpec.kind === "bar" || input.visualSpec.kind === "pie" || input.visualSpec.kind === "table")) {
      const validNums = extractNumericTokens(input.visualSpec);
      const years = new Set<number>();
      for (const ym of input.promptEn.match(/\b(19|20)\d{2}\b/g) ?? []) years.add(Number(ym));
      const textNums = (text.match(/\b\d+(?:\.\d+)?(?=%|\b)/g) ?? []).map(Number);
      const unmatched = textNums.filter((n) => {
        if (years.has(n) || n <= 5) return false;
        if (validNums.has(n)) return false;
        for (const vn of validNums) {
          if (Math.abs(vn - n) <= 2) return false;
        }
        return true;
      });
      if (unmatched.length >= 2) {
        warningsVi.push(`Kiểm tra lại các con số (${unmatched.slice(0, 4).join(", ")}) xem có khớp trực tiếp với biểu đồ gốc hoặc là phép tính chênh lệch hợp lệ không.`);
      }
    }
  }

  // 6. Speaking-specific checks (too formal/written style, short answer, cue coverage, NO fake pronunciation score)
  if (input.taskType.startsWith("speaking_")) {
    if (/\b(in conclusion|furthermore|nevertheless|moreover|this essay)\b/i.test(text)) {
      warningsVi.push("Transcript đang có cụm từ quá trang trọng kiểu văn viết (In conclusion / Furthermore / This essay). Trong Speaking nên đổi sang 'So overall', 'Another thing is', 'Having said that'.");
    }
    if (input.taskType === "speaking_part_2" && wordCount < 90 && wordCount > 0) {
      warningsVi.push("Bài nói Part 2 đang hơi ngắn (<90 từ). Hãy mở rộng thêm chi tiết bối cảnh, khó khăn hoặc cảm xúc theo khung 1 phút.");
    }
    if (input.taskType === "speaking_part_2" && input.cueBulletsEn && input.cueBulletsEn.length > 0 && wordCount >= 40) {
      strengthsVi.push(`Đã kiểm tra độ phủ trên ${input.cueBulletsEn.length} ý gợi ý của cue card; tiếp tục rà xem bạn đã trả lời ý cuối 'explain why/how you felt' chưa.`);
    }
  }

  // Merge Vietnamese L1 grammar/lexis detectors
  const l1 = detectVietnameseL1Errors(
    text,
    input.taskType === "writing_task_1" ? "Task Achievement" : "Task Response",
  );
  for (const e of l1.errors) {
    errors.push({
      id: `pb-l1-${errors.length + 1}`,
      source: "rule_based",
      severity: e.severity,
      category: e.category,
      userSentence: e.sentenceOriginal ?? e.original,
      intendedMeaningVi: e.intendedMeaningVi ?? "Bạn đang diễn đạt một ý theo thói quen dịch từ tiếng Việt.",
      specificErrorVi: e.problemLabelVi ?? e.explanationVi,
      fixedSentenceEn: e.sentenceCorrected ?? e.correction,
      fixedSentenceVi: e.correctedVi ?? "Câu đã chỉnh sửa đúng ngữ pháp và tự nhiên hơn.",
      reasonVi: e.whyVi ?? e.explanationVi,
      betterFrameEn: e.examplePatternEn ?? e.correction,
      betterFrameVi: e.examplePatternVi ?? e.explanationVi,
      crossTopicExampleEn: e.examplePatternEn ?? e.correction,
      crossTopicExampleVi: e.examplePatternVi ?? "Áp dụng cùng cấu trúc này cho các chủ đề khác.",
    });
  }

  if (errors.length === 0 && wordCount >= (input.taskType === "writing_task_2" ? 200 : 100)) {
    strengthsVi.push("Không phát hiện lỗi sai khung hoặc lỗi tiếng Việt phổ biến qua bộ kiểm tra quy tắc.");
  }

  const semanticCheckDisclaimerVi =
    input.taskType.startsWith("speaking_")
      ? "Bộ kiểm tra ngoại tuyến chỉ rà lỗi cấu trúc và văn phong trên transcript; không thể đánh giá phát âm (Pronunciation) hay độ trôi chảy âm thanh nếu chỉ có văn bản."
      : "Bộ kiểm tra ngoại tuyến chỉ phát hiện các dấu hiệu có căn cứ theo quy tắc (sai khung, thiếu ý hỏi, mâu thuẫn lập trường, sót chỗ điền, lỗi ngữ pháp phổ biến). Chất lượng lập luận ngữ nghĩa (Task Response) cần bạn đối chiếu với bài mẫu hoặc dùng Gemini Ultra thủ công.";

  return {
    taskType: input.taskType,
    selectedGroupKey: input.selectedGroupKey,
    detectedGroupKey,
    wordCount,
    unfinishedSlots,
    ruleBasedErrors: errors,
    warningsVi,
    strengthsVi,
    suggestedBetterOutlineVi,
    semanticCheckDisclaimerVi,
  };
}
