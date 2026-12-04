import type { DbAdapter } from "../db/types.js";
import type { SpeakingReviewPayload, WritingReviewPayload } from "../../shared/schemas/ai.js";
import {
  analyzeWritingOffline,
  detectVietnameseL1Errors,
} from "../../shared/domain/writingAnalyzer.js";
import { countIeltsWords } from "../../shared/utils/text.js";
import { OfflineTutorProvider, type AIProvider, type AiCompletionResult, type TutorContextPayload } from "./provider.js";
import { GeminiApiProvider } from "./geminiProvider.js";
import { buildTutorPrompts } from "./promptBuilder.js";
import { parseManualGeminiWritingResponse } from "../../shared/domain/manualAiParser.js";

export class TutorService {
  private offline = new OfflineTutorProvider();

  constructor(
    db: DbAdapter,
    private geminiProvider?: GeminiApiProvider,
    env: Record<string, string | undefined> = process.env,
  ) {
    this.geminiProvider = geminiProvider ?? new GeminiApiProvider({ db, env });
  }

  private async getProvider(preferLive: boolean): Promise<AIProvider> {
    if (preferLive && this.geminiProvider && (await this.geminiProvider.isConfigured())) {
      return this.geminiProvider;
    }
    return this.offline;
  }

  async ask(ctx: TutorContextPayload, preferLive = true): Promise<AiCompletionResult> {
    const { systemPrompt, userPrompt } = buildTutorPrompts(ctx);
    const provider = await this.getProvider(preferLive);
    try {
      return await provider.complete(systemPrompt, userPrompt, ctx.mode);
    } catch {
      return this.offline.complete(systemPrompt, userPrompt, ctx.mode);
    }
  }

  async gradeWriting(input: {
    taskType: "writing_task_1" | "writing_task_2";
    promptEn: string;
    essayText: string;
    visualDataJson?: string;
    preferLive?: boolean;
  }): Promise<WritingReviewPayload> {
    const offlineReview = analyzeWritingOffline({
      taskType: input.taskType,
      promptEn: input.promptEn,
      essayText: input.essayText,
    });

    if (input.preferLive && this.geminiProvider && (await this.geminiProvider.isConfigured())) {
      const { systemPrompt, userPrompt } = buildTutorPrompts({
        mode: "grade",
        skill: input.taskType,
        promptEn: input.promptEn,
        visualDataJson: input.visualDataJson,
        userInput: input.essayText,
      });
      try {
        const res = await this.geminiProvider.complete(systemPrompt, userPrompt, "grade");
        const parsed = parseManualGeminiWritingResponse(res.text, input.taskType);
        if (parsed.ok && parsed.review) {
          return {
            ...parsed.review,
            source: "gemini_api",
            disclaimerVi:
              "Điểm ước lượng từ Gemini API theo 4 tiêu chí công khai, không tương đương kết quả chấm chính thức.",
          };
        }
      } catch {
        // Fall through cleanly to deterministic analyzer
      }
    }

    return offlineReview;
  }

  evaluateSpeakingTranscript(input: {
    part: "part_1" | "part_2" | "part_3";
    questionEn: string;
    transcript: string;
  }): SpeakingReviewPayload {
    const text = input.transcript.trim();
    const words = countIeltsWords(text);
    const sentences = text
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const minTarget = input.part === "part_2" ? 140 : input.part === "part_3" ? 55 : 28;
    const uniqueWords = new Set(text.toLowerCase().match(/\b[a-z]{3,}\b/g) ?? []);
    const connectorMatches =
      text.match(/\b(because|since|so|for example|for instance|actually|however|although|while|when|if|so that)\b/gi) ??
      [];
    const hasSelfCorrection = /\b(sorry|i mean|actually|rather|let me rephrase)\b/i.test(text);

    const strengthsVi: string[] = [];
    if (words >= minTarget) {
      strengthsVi.push(`Độ dài câu trả lời đủ phát triển cho ${input.part.toUpperCase()} (${words} từ).`);
    }
    if (connectorMatches.length > 0) {
      strengthsVi.push(
        `Đã nối ý tự nhiên bằng ${connectorMatches.slice(0, 3).join(", ")} thay vì câu rời rạc.`,
      );
    }
    if (hasSelfCorrection) {
      strengthsVi.push("Biết tự điều chỉnh diễn đạt giữa chừng khi nói.");
    }
    if (uniqueWords.size >= 22) {
      strengthsVi.push(`Vốn từ trong lượt nói đa dạng (${uniqueWords.size} từ độc lập).`);
    }
    if (strengthsVi.length === 0) {
      strengthsVi.push("Đã hoàn thành lượt trả lời và lưu transcript để tự rà soát lại.");
    }

    const improvementsVi: string[] = [];
    const selfFixChecklistVi: string[] = [];
    if (words < minTarget) {
      improvementsVi.push(
        `Câu trả lời mới đạt ${words} từ. Với ${input.part.toUpperCase()}, nên mở rộng thêm lý do và một ví dụ thật khoảng ${minTarget}+ từ.`,
      );
      selfFixChecklistVi.push(`Kéo dài câu trả lời lên tối thiểu ${minTarget} từ bằng cách thêm 1 lý do + 1 ví dụ cụ thể.`);
    }
    if (connectorMatches.length === 0) {
      improvementsVi.push("Thiếu từ nối giải thích lý do hoặc ví dụ như because, for example, whereas.");
      selfFixChecklistVi.push("Chèn ít nhất 1 cụm nối lý do (because / the main reason is) và 1 ví dụ (for instance).");
    }
    if (sentences.length < 2) {
      improvementsVi.push("Mới nói một mạch ngắn. Hãy tách thành ít nhất 2 đến 3 ý rõ: Trả lời thẳng -> Giải thích -> Mở rộng.");
      selfFixChecklistVi.push("Chia câu trả lời làm 2 đến 3 ý rõ ràng trước khi bấm nói lại lần 2.");
    }
    improvementsVi.push(
      "Nghe lại bản thu âm để tự kiểm tra âm cuối bật rõ (/t, d, s, z/) và nhấn đúng trọng âm từ.",
    );
    if (selfFixChecklistVi.length === 0) {
      selfFixChecklistVi.push("Giữ nguyên khung ý, thử nói lại mượt hơn và nhấn trọng âm tự nhiên hơn ở lần 2.");
    }

    const recoverySuggestionsEn =
      input.part === "part_3"
        ? [
            "Well, it is hard to generalize, because conditions vary widely...",
            "What I am trying to describe is a policy or habit that...",
            "Let me put that a simpler way with an everyday example...",
          ]
        : [
            "Let me think for a second, I suppose the main reason is...",
            "I cannot recall the exact English word, basically it is a tool for...",
            "Sorry, let me rephrase that more clearly...",
          ];

    const followUp =
      input.part === "part_1"
        ? "Has your habit or view on this changed compared to a few years ago?"
        : input.part === "part_2"
          ? "Looking back, why does that experience still stand out clearly to you today?"
          : "What practical step could schools or cities take first to address that issue?";

    const l1Detected = detectVietnameseL1Errors(text, "Fluency and Coherence");
    const speakingTopErrors = [
      ...l1Detected.errors,
      ...(words < minTarget
        ? [
            {
              original: text.slice(0, 80) || "Câu trả lời ngắn",
              correction: "Trả lời thẳng -> thêm 1 lý do -> thêm 1 ví dụ ngắn",
              category: "speaking_short_answer" as const,
              severity: "medium" as const,
              problemLabelVi: "Câu trả lời quá ngắn, chưa đủ độ phát triển ý",
              explanationVi: "Câu trả lời quá ngắn chưa đủ cơ hội thể hiện khả năng kéo dài ý tự nhiên.",
              whyVi: "Ở IELTS Speaking, trả lời 1 câu cụt làm giám khảo phải hỏi gặng và không thấy được cấu trúc liên kết ý.",
              transferRuleVi: "Mỗi lượt Part 1/Part 3 nên đi theo khung 3 bước: Trả lời trực tiếp -> Vì sao (because) -> Ví dụ thật (for example).",
              kind: "improvement_suggestion" as const,
            },
          ]
        : []),
    ];

    return {
      isEstimated: true,
      analysisMode: "offline_rules_only",
      disclaimerVi:
        "Chế độ offline chỉ kiểm tra độ dài, từ nối, tự sửa, lỗi diễn đạt phổ biến trên transcript và đa dạng từ. Hệ thống tuyệt đối không bịa điểm Fluency, Lexical, Grammar hay Pronunciation từ số từ.",
      pronunciationAssessed: false,
      pronunciationNoteVi:
        "Pronunciation và Fluency thực tế phụ thuộc vào sóng âm, tốc độ ngắt nghỉ và ngữ điệu nên cần nghe lại bản thu âm hoặc đánh giá qua Gemini / giám khảo.",
      estimatedBand: null,
      criteria: {
        fluencyCoherence: null,
        lexicalResource: null,
        grammaticalRange: null,
        pronunciation: null,
      },
      strengthsVi,
      improvementsVi,
      selfFixChecklistVi,
      recoverySuggestionsEn,
      followUpQuestionEn: followUp,
      topErrors: speakingTopErrors,
      source: "offline_analyzer",
    };
  }
}
