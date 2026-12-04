import type { TutorMode } from "../../shared/schemas/ai.js";

export interface TutorContextPayload {
  mode: TutorMode;
  skill?: string;
  itemId?: string;
  itemTitle?: string;
  promptEn?: string;
  visualDataJson?: string;
  passageText?: string;
  userInput?: string;
  learnerQuestion?: string;
  weakSubskills?: string[];
  recentErrors?: string[];
}

export interface AiCompletionResult {
  text: string;
  model: string;
  promptTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  cached: boolean;
  provider: "offline" | "gemini_api";
}

export interface AIProvider {
  readonly name: "offline" | "gemini_api";
  isConfigured(): boolean | Promise<boolean>;
  complete(systemPrompt: string, userPrompt: string, mode: TutorMode): Promise<AiCompletionResult>;
}

/**
 * Deterministic offline tutor fallback so all 13 tutor modes work with zero API key.
 */
export class OfflineTutorProvider implements AIProvider {
  readonly name = "offline" as const;

  isConfigured(): boolean {
    return true;
  }

  async complete(_systemPrompt: string, userPrompt: string, mode: TutorMode): Promise<AiCompletionResult> {
    const snippet = userPrompt.slice(0, 220).replace(/\s+/g, " ");
    const responses: Record<TutorMode, string> = {
      re_explain:
        "Hãy tách vấn đề thành ba phần: đối tượng chính là ai hoặc cái gì, hành động hoặc xu hướng chính xảy ra thế nào, và mốc thời gian ở đâu. Sau đó mới chọn thì và cấu trúc câu phù hợp.",
      simplify:
        "Nói ngắn gọn nhất: câu tiếng Anh học thuật chỉ cần một chủ ngữ rõ ràng, một động từ chính chia đúng thì và một ý hỗ trợ cụ thể. Đừng cố ghép quá ba mệnh đề trong một câu.",
      another_example:
        "Ví dụ đối chiếu: Thay vì viết 'According to me, technology brings many benefits', hãy viết 'In my view, digital tools improve access to education because learners in remote areas can attend live lectures.'",
      hint:
        "Gợi ý bước đầu: Đừng vội viết câu hoàn chỉnh. Hãy gạch ra 2 ý chính bằng tiếng Việt trước, kiểm tra xem hai ý đó có trả lời trực tiếp câu hỏi không rồi mới chuyển sang tiếng Anh.",
      quiz:
        "Câu hỏi kiểm tra nhanh: Trong Writing Task 1, nếu số liệu tăng từ 20% lên 35%, ta viết 'increased by 15 percentage points' hay 'increased by 15%'? Hãy giải thích ngắn lý do trước khi xem đáp án.",
      teach_vocab:
        "Khi học từ mới cho IELTS, hãy học theo cụm (collocation) thay vì từ đơn. Ví dụ đi với 'problem' nên dùng 'address a problem' hoặc 'alleviate the issue' thay vì 'solve' lặp đi lặp lại.",
      teach_grammar:
        "Lỗi thường gặp nhất ở mức 5.5 là thiếu hòa hợp chủ vị và nhầm mạo từ. Hãy kiểm tra từng danh từ đếm được số ít xem phía trước đã có a/an/the hoặc tính từ sở hữu chưa.",
      grade:
        "Ở chế độ offline, hệ thống đã chạy bộ phân tích cấu trúc và lỗi tiếng Việt phổ biến. Để có nhận xét sâu hơn về lập luận và độ tự nhiên, bạn có thể dùng nút 'Gemini Ultra thủ công' hoặc nhập Gemini API key ở Settings.",
      analyze_prompt:
        "Khi đọc đề, hãy gạch chân ba yếu tố: chủ đề rộng (topic), phạm vi thu hẹp (scope) và câu hỏi yêu cầu làm gì (task words: discuss both views, outweigh, causes/solutions).",
      reflex_drill:
        "Luyện phản xạ nhanh trong 30 giây: Trả lời trực tiếp câu hỏi trong 1 câu, nêu 1 lý do bắt đầu bằng 'mainly because', rồi thêm 1 ví dụ cá nhân ngắn trong 1 câu nữa.",
      speaking_interview:
        "Câu hỏi nối tiếp: Why do you think people's habits regarding this topic have changed compared to twenty years ago? Hãy trả lời bằng cách so sánh quá khứ và hiện tại.",
      generate_similar:
        "Bài tập tương tự: Hãy viết lại câu sau sao cho không lặp từ 'important': 'Education plays an important role in reducing poverty.' (Gợi ý: crucial, instrumental, play a decisive part in).",
      review_old_errors:
        "Trước khi viết bài mới, hãy rà lại ba nhóm lỗi bạn hay lặp nhất trong Sổ lỗi sai: mạo từ, chia thì quá khứ/hiện tại, và giới từ sau động từ tăng giảm.",
    };

    const text = `${responses[mode]}\n\n[Ngữ cảnh đang mở: ${snippet}${userPrompt.length > 220 ? "..." : ""}]`;
    return {
      text,
      model: "offline-rule-tutor",
      promptTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      cached: false,
      provider: "offline",
    };
  }
}
