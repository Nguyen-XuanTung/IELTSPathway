import type { TutorMode } from "../../shared/schemas/ai.js";
import type { TutorContextPayload } from "./provider.js";

const MODE_INSTRUCTIONS: Record<TutorMode, string> = {
  re_explain: "Giải thích lại kiến thức đang học theo một cách tiếp cận khác, thật rõ ràng và thực tế.",
  simplify: "Đơn giản hóa khái niệm như đang giải thích cho người ở mức 5.5, bỏ thuật ngữ phức tạp.",
  another_example: "Đưa một ví dụ tiếng Anh mới gắn với bối cảnh IELTS và phân tích ngắn gọn vì sao đúng.",
  hint: "Chỉ đưa gợi ý từng bước nhỏ. TUYỆT ĐỐI không tiết lộ toàn bộ đáp án hoặc viết thay bài cho học viên.",
  quiz: "Đặt một câu hỏi kiểm tra hiểu bản chất (không quá khó) dựa trên nội dung đang mở.",
  teach_vocab: "Dạy cụm từ và collocation tự nhiên liên quan đến chủ đề đang mở, phân biệt rõ văn nói và văn viết.",
  teach_grammar: "Chỉ ra quy tắc ngữ pháp và lỗi người Việt hay mắc liên quan trực tiếp đến bài đang mở.",
  grade: "Đánh giá bài làm theo đúng 4 tiêu chí IELTS chính thức, trích dẫn bằng chứng cụ thể, chỉ rõ điểm ước lượng, lỗi lớn nhất, bản sửa tối thiểu và bản nâng cấp mà không thay đổi quan điểm học viên.",
  analyze_prompt: "Phân tích đề bài: chủ đề, phạm vi, bẫy lạc đề và hướng tiếp cận hợp lý.",
  reflex_drill: "Cho một tình huống phản xạ nhanh và hướng dẫn cách mở rộng trong 2 đến 3 câu tự nhiên.",
  speaking_interview: "Đóng vai giám khảo IELTS đặt một câu hỏi nối tiếp phù hợp ngữ cảnh câu trả lời vừa rồi. Không sửa lỗi ngắt quãng nếu đang thi.",
  generate_similar: "Tạo một bài tập tương tự bài đang học để học viên kiểm tra khả năng vận dụng độc lập.",
  review_old_errors: "Dựa vào danh sách lỗi cũ của học viên, tạo bài ôn tập nhỏ tập trung vào lỗi hay lặp lại.",
};

export function buildTutorPrompts(ctx: TutorContextPayload): {
  systemPrompt: string;
  userPrompt: string;
} {
  const systemPrompt = [
    "Bạn là gia sư IELTS Academic giàu kinh nghiệm dạy người Việt từ band 5.5 lên 7.5+.",
    "Quy tắc bắt buộc:",
    "1. Giảng giải bằng tiếng Việt tự nhiên, trực diện như giáo viên ngồi cạnh học sinh.",
    "2. TUYỆT ĐỐI không dùng dấu em dash hoặc en dash, không dùng emoji trang trí, không khen sáo rỗng, không dùng câu dẫn rườm rà.",
    "3. Không khẳng định điểm AI tương đương kết quả thi thật; luôn gọi là điểm ước lượng.",
    "4. Không tự ý thay đổi quan điểm bài viết của học viên.",
    "5. Chỉ dựa vào dữ liệu đề gốc và biểu đồ được cung cấp, tuyệt đối không bịa số liệu.",
    `Nhiệm vụ hiện tại (${ctx.mode}): ${MODE_INSTRUCTIONS[ctx.mode]}`,
  ].join("\n");

  const blocks: string[] = [];
  if (ctx.skill) blocks.push(`Kỹ năng: ${ctx.skill}`);
  if (ctx.itemTitle) blocks.push(`Bài đang mở: ${ctx.itemTitle} (${ctx.itemId ?? ""})`);
  if (ctx.promptEn) blocks.push(`Đề bài gốc:\n${ctx.promptEn}`);
  if (ctx.visualDataJson) blocks.push(`Dữ liệu gốc của biểu đồ (bắt buộc đối chiếu chính xác):\n${ctx.visualDataJson}`);
  if (ctx.passageText) blocks.push(`Trích đoạn bài đọc gốc:\n${ctx.passageText.slice(0, 3000)}`);
  if (ctx.weakSubskills?.length) blocks.push(`Kỹ năng yếu của học viên: ${ctx.weakSubskills.join(", ")}`);
  if (ctx.recentErrors?.length) blocks.push(`Lỗi hay lặp gần đây: ${ctx.recentErrors.join("; ")}`);
  if (ctx.userInput) blocks.push(`Bài làm / câu trả lời của học viên:\n${ctx.userInput}`);
  if (ctx.learnerQuestion) blocks.push(`Câu hỏi của học viên:\n${ctx.learnerQuestion}`);

  return {
    systemPrompt,
    userPrompt: blocks.join("\n\n"),
  };
}

export function buildManualGeminiUltraWritingPrompt(input: {
  taskType: "writing_task_1" | "writing_task_2";
  promptEn: string;
  essayText: string;
  visualDataJson?: string;
  templateContext?: string;
}): string {
  const criterion1 = input.taskType === "writing_task_1" ? "Task Achievement" : "Task Response";
  return [
    "Hãy đóng vai giám khảo IELTS Academic chấm bài viết dưới đây cho học viên Việt Nam mục tiêu 7.5+.",
    "Yêu cầu nghiêm ngặt:",
    "- Giải thích bằng tiếng Việt rõ ràng, thẳng thắn, không dùng emoji, không khen sáo rỗng.",
    "- Giữ nguyên quan điểm của học viên, không đổi lập trường trong bản sửa.",
    "- Ghi rõ mọi điểm số là điểm ước lượng.",
    input.templateContext
      ? `- Kiểm tra thêm xem học viên có chọn nhầm khung hoặc dùng cụm khung cứng nhắc không khớp đề hay không (khung đã chọn: ${input.templateContext}).`
      : "",
    input.visualDataJson
      ? `- Đối chiếu mọi con số với dữ liệu biểu đồ gốc sau đây, không tự suy diễn:\n${input.visualDataJson}`
      : "",
    "",
    `Đề bài:\n${input.promptEn}`,
    "",
    `Bài viết của học viên:\n${input.essayText}`,
    "",
    "Hãy trả lời theo đúng cấu trúc đề mục sau để hệ thống tự động phân tích:",
    `${criterion1}: <điểm 0-9>`,
    "Coherence and Cohesion: <điểm 0-9>",
    "Lexical Resource: <điểm 0-9>",
    "Grammatical Range and Accuracy: <điểm 0-9>",
    "Overall: <điểm ước lượng>",
    "",
    "Strengths:",
    "- <điểm tốt kèm trích dẫn trong bài>",
    "",
    "Top Errors:",
    "- <lỗi ảnh hưởng điểm lớn nhất: trích nguyên văn câu viết, ý người viết định nói, lỗi sai chính, câu đã sửa, nghĩa tiếng Việt câu đã sửa, lý do sửa và mẹo áp dụng sang câu khác>",
    "",
    "Minimal Fix:",
    "<viết lại giữ nguyên ý và cấu trúc của học viên, chỉ sửa lỗi thực sự>",
    "",
    "Upgraded Version:",
    "<viết lại phiên bản tự nhiên mức 7.5 vẫn giữ quan điểm học viên>",
    "",
    "Remediation Drill:",
    "<1 bài tập nhỏ giúp khắc phục lỗi lớn nhất vừa gặp>",
  ]
    .filter(Boolean)
    .join("\n");
}
