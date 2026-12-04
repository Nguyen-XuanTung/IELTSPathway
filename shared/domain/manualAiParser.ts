import type { WritingReviewPayload } from "../schemas/ai.js";
import { WritingReviewPayloadSchema } from "../schemas/ai.js";
import { calculateCriteriaBand } from "./ieltsScoring.js";

export interface ManualParseResult {
  ok: boolean;
  review: WritingReviewPayload | null;
  warnings: string[];
}

function extractBand(text: string, labels: string[], fallback = 6.0): number {
  for (const label of labels) {
    const regex = new RegExp(`${label}[^0-9\\n]{0,25}([0-9](?:\\.5|\\.0)?)`, "i");
    const m = regex.exec(text);
    if (m?.[1]) {
      const val = Number(m[1]);
      if (val >= 0 && val <= 9) return val;
    }
  }
  return fallback;
}

function extractSection(text: string, headings: string[]): string {
  for (const heading of headings) {
    const regex = new RegExp(
      `(?:^|\\n)\\s*(?:\\*\\*|#+)?\\s*${heading}[:\\s*]*(?:\\*\\*)?\\s*([\\s\\S]*?)(?=\\n\\s*(?:\\*\\*|#+)?\\s*(?:Task Achievement|Task Response|Coherence|Lexical|Grammatical|Strengths|Điểm mạnh|Lỗi sai|Top Errors|Minimal Fix|Bản sửa tối thiểu|Upgraded|Bản nâng cấp|Bài tập|Remediation)|$)`,
      "i",
    );
    const m = regex.exec(text);
    if (m?.[1]?.trim()) return m[1].trim();
  }
  return "";
}

/**
 * Parses pasted Gemini Ultra text (JSON block or natural headings) into a structured
 * WritingReviewPayload without requiring learners to hand-edit JSON.
 */
export function parseManualGeminiWritingResponse(
  rawText: string,
  taskType: "writing_task_1" | "writing_task_2",
): ManualParseResult {
  const warnings: string[] = [];
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, review: null, warnings: ["Nội dung dán vào đang trống."] };
  }

  // 1. Try extracting fenced or raw JSON first
  const jsonBlockMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const jsonCandidate = jsonBlockMatch?.[1]?.trim() ?? (trimmed.startsWith("{") ? trimmed : "");
  if (jsonCandidate) {
    try {
      const parsed = JSON.parse(jsonCandidate) as Record<string, unknown>;
      const normalized = {
        ...parsed,
        isEstimated: true,
        taskType,
        source: "manual_gemini_ultra",
        disclaimerVi:
          typeof parsed.disclaimerVi === "string"
            ? parsed.disclaimerVi
            : "Điểm ước lượng nhập từ Gemini Ultra, không tương đương kết quả thi chính thức.",
      };
      const validated = WritingReviewPayloadSchema.safeParse(normalized);
      if (validated.success) {
        return { ok: true, review: validated.data, warnings };
      }
      warnings.push("Đoạn JSON chưa khớp đủ trường, đã chuyển sang phân tích theo đề mục.");
    } catch {
      warnings.push("Không đọc được khối JSON, đã tự động tách theo tiêu đề văn bản.");
    }
  }

  // 2. Fallback: forgiving heading & band extraction
  const firstCriterion =
    taskType === "writing_task_1" ? "Task Achievement" : "Task Response";

  const c1 = extractBand(trimmed, [firstCriterion, "TA", "TR"], 6.0);
  const c2 = extractBand(trimmed, ["Coherence and Cohesion", "Coherence", "CC"], 6.0);
  const c3 = extractBand(trimmed, ["Lexical Resource", "Lexical", "LR"], 6.0);
  const c4 = extractBand(trimmed, ["Grammatical Range and Accuracy", "Grammatical", "Grammar", "GRA"], 6.0);
  const overall = extractBand(trimmed, ["Overall", "Estimated Band", "Điểm ước lượng"], calculateCriteriaBand([c1, c2, c3, c4]));

  const strengthsText = extractSection(trimmed, ["Strengths", "Điểm tốt", "Điểm mạnh"]);
  const errorsText = extractSection(trimmed, ["Top Errors", "Lỗi sai", "Errors"]);
  const minimalFix = extractSection(trimmed, ["Minimal Fix", "Bản sửa tối thiểu"]);
  const upgraded = extractSection(trimmed, ["Upgraded Version", "Bản nâng cấp"]);
  const drill = extractSection(trimmed, ["Remediation Drill", "Bài tập khắc phục"]);

  if (!minimalFix && !upgraded && !errorsText) {
    warnings.push(
      "Chưa nhận diện đầy đủ các mục (Bản sửa tối thiểu, Bản nâng cấp, Lỗi sai). Toàn bộ phản hồi gốc đã được giữ lại để bạn kiểm tra.",
    );
  }

  const linesToBullets = (block: string) =>
    block
      .split(/\n/)
      .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
      .filter((l) => l.length > 3);

  const review: WritingReviewPayload = {
    isEstimated: true,
    analysisMode: "ai_estimated",
    disclaimerVi:
      "Điểm ước lượng được nhập từ phiên Gemini Ultra thủ công, không thay thế kết quả chấm chính thức.",
    taskType,
    estimatedBand: overall,
    criteria: [
      {
        criterion: firstCriterion,
        estimatedBand: c1,
        evidenceQuotes: [],
        commentVi: extractSection(trimmed, [firstCriterion]) || "Đã nhập đánh giá từ Gemini Ultra.",
      },
      {
        criterion: "Coherence and Cohesion",
        estimatedBand: c2,
        evidenceQuotes: [],
        commentVi: extractSection(trimmed, ["Coherence and Cohesion", "Coherence"]) || "Xem nhận xét chi tiết bên dưới.",
      },
      {
        criterion: "Lexical Resource",
        estimatedBand: c3,
        evidenceQuotes: [],
        commentVi: extractSection(trimmed, ["Lexical Resource", "Lexical"]) || "Xem nhận xét chi tiết bên dưới.",
      },
      {
        criterion: "Grammatical Range and Accuracy",
        estimatedBand: c4,
        evidenceQuotes: [],
        commentVi: extractSection(trimmed, ["Grammatical Range and Accuracy", "Grammar"]) || "Xem nhận xét chi tiết bên dưới.",
      },
    ],
    strengthsVi:
      linesToBullets(strengthsText).length > 0
        ? linesToBullets(strengthsText)
        : ["Đã nhận phản hồi từ Gemini Ultra."],
    topErrors: linesToBullets(errorsText).map((line) => ({
      original: line.slice(0, 80),
      correction: "Xem giải thích bên cạnh",
      category: "other",
      severity: "medium",
      explanationVi: line,
      kind: "actual_error",
    })),
    minimalFixEn: minimalFix || trimmed.slice(0, 600),
    upgradedVersionEn: upgraded || "Chưa tách riêng được mục bản nâng cấp trong phản hồi đã dán.",
    remediationDrillVi: drill || "Hãy viết lại bài sửa dựa trên các lỗi vừa nhận.",
    rewriteInstructionVi: "Sửa lại bài viết của bạn theo phản hồi và đối chiếu hai phiên bản.",
    source: "manual_gemini_ultra",
  };

  return { ok: true, review, warnings };
}
