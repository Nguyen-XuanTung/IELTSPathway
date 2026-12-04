import { calculateOverallBand, roundIeltsBand } from "./ieltsScoring.js";

export type ReadinessStatus =
  | "insufficient_evidence"
  | "building_foundation"
  | "approaching_target"
  | "ready_estimate";

export type ReadinessConfidence = "thap" | "trung_binh" | "cao";

export interface ReadinessInput {
  targetBand: number;
  unseenReadingBands: number[];
  practiceReadingBands: number[];
  writingEstimatedBands: number[];
  speakingEstimatedBands: number[];
  manualListeningBand: number | null;
  vocabStudied: number;
  vocabTrulyMastered: number;
  errorActiveCount: number;
  errorResolvedCount: number;
  highSeverityOpenErrors: number;
}

export interface ReadinessReport {
  targetBand: number;
  status: ReadinessStatus;
  statusLabelVi: string;
  confidence: ReadinessConfidence;
  confidenceLabelVi: string;
  estimatedOverallBand: number | null;
  skills: {
    readingUnseen: number | null;
    readingPractice: number | null;
    writingEstimated: number | null;
    speakingEstimated: number | null;
    listeningManual: number | null;
  };
  retentionRatioPct: number;
  errorResolutionPct: number;
  evidenceBasisVi: string[];
  missingSkillsVi: string[];
  nextActionsVi: string[];
  disclaimerVi: string;
}

function mean(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return roundIeltsBand(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function spread(nums: number[]): number {
  if (nums.length < 2) return 0;
  return Math.max(...nums) - Math.min(...nums);
}

export function evaluateIeltsReadiness(input: ReadinessInput): ReadinessReport {
  const readingUnseen = mean(input.unseenReadingBands);
  const readingPractice = mean(input.practiceReadingBands);
  const effectiveReading = readingUnseen ?? readingPractice;

  const writingEstimated = mean(input.writingEstimatedBands);
  const speakingEstimated = mean(input.speakingEstimatedBands);
  const listeningManual = input.manualListeningBand;

  const missingSkillsVi: string[] = [];
  if (input.unseenReadingBands.length === 0) {
    missingSkillsVi.push("Chưa có bài Reading chưa từng học (40 câu) để kiểm chứng tránh học vẹt đề cũ.");
  }
  if (writingEstimated === null) {
    missingSkillsVi.push("Chưa có bài đánh giá Writing ước lượng (từ Gemini API hoặc nhập tay Gemini Ultra).");
  }
  if (speakingEstimated === null) {
    missingSkillsVi.push("Chưa có lượt đánh giá Speaking ước lượng ngoài chế độ kiểm tra từ vựng offline.");
  }
  if (listeningManual === null) {
    missingSkillsVi.push("Chưa nhập điểm Listening tự luyện.");
  }

  const totalErrors = input.errorActiveCount + input.errorResolvedCount;
  const errorResolutionPct =
    totalErrors > 0 ? Math.round((input.errorResolvedCount / totalErrors) * 100) : 100;
  const retentionRatioPct =
    input.vocabStudied > 0 ? Math.round((input.vocabTrulyMastered / input.vocabStudied) * 100) : 0;

  const estimatedOverallBand =
    effectiveReading !== null &&
    writingEstimated !== null &&
    speakingEstimated !== null &&
    listeningManual !== null
      ? calculateOverallBand({
          reading: effectiveReading,
          writing: writingEstimated,
          speaking: speakingEstimated,
          listening: listeningManual,
        })
      : null;

  let confidence: ReadinessConfidence = "thap";
  if (
    input.unseenReadingBands.length >= 1 &&
    writingEstimated !== null &&
    speakingEstimated !== null &&
    listeningManual !== null
  ) {
    const unstableReading =
      input.unseenReadingBands.length >= 2 && spread(input.unseenReadingBands) > 1.0;
    const manyEvidence =
      input.writingEstimatedBands.length >= 2 &&
      input.practiceReadingBands.length >= 2 &&
      !unstableReading;
    confidence = manyEvidence ? "cao" : "trung_binh";
  }

  let status: ReadinessStatus = "insufficient_evidence";
  if (estimatedOverallBand === null || input.unseenReadingBands.length === 0) {
    status = estimatedOverallBand === null ? "insufficient_evidence" : "building_foundation";
  } else if (
    estimatedOverallBand >= input.targetBand &&
    confidence !== "thap" &&
    input.highSeverityOpenErrors === 0 &&
    (readingUnseen ?? 0) >= input.targetBand - 0.5 &&
    writingEstimated !== null &&
    speakingEstimated !== null &&
    listeningManual !== null &&
    writingEstimated >= input.targetBand - 0.5 &&
    speakingEstimated >= input.targetBand - 0.5 &&
    listeningManual >= input.targetBand - 0.5
  ) {
    status = "ready_estimate";
  } else if (estimatedOverallBand >= input.targetBand - 0.5) {
    status = "approaching_target";
  } else {
    status = "building_foundation";
  }

  const statusLabels: Record<ReadinessStatus, string> = {
    insufficient_evidence: "Chưa đủ bằng chứng đo lường đa kỹ năng",
    building_foundation: "Đang xây nền và gỡ lỗ hổng",
    approaching_target: "Gần chạm ngưỡng mục tiêu, cần ổn định thêm",
    ready_estimate: "Đủ tín hiệu sẵn sàng ước lượng theo dữ liệu hiện tại",
  };

  const confidenceLabels: Record<ReadinessConfidence, string> = {
    thap: "Thấp (thiếu đề mới chưa học hoặc thiếu điểm 4 kỹ năng)",
    trung_binh: "Trung bình (có đủ 4 kỹ năng nhưng cần thêm bài kiểm chứng lặp lại)",
    cao: "Khá cao trên phần mềm (có đề Reading chưa từng học và dữ liệu ổn định nhiều lần)",
  };

  const evidenceBasisVi: string[] = [
    readingUnseen !== null
      ? `Reading đề mới chưa từng học (chấm theo đáp án): ${readingUnseen.toFixed(1)} (${input.unseenReadingBands.length} lượt)`
      : `Reading luyện tập ngân hàng cũ: ${readingPractice !== null ? readingPractice.toFixed(1) : "Chưa có"} (không thay thế được bài kiểm chứng đề mới)`,
    `Writing ước lượng (Gemini / Manual Ultra): ${writingEstimated !== null ? writingEstimated.toFixed(1) : "Chưa có"} (${input.writingEstimatedBands.length} bài)`,
    `Speaking ước lượng (Gemini / Manual Ultra): ${speakingEstimated !== null ? speakingEstimated.toFixed(1) : "Chưa có"}`,
    `Listening (người học tự nhập): ${listeningManual !== null ? listeningManual.toFixed(1) : "Chưa có"}`,
    `Từ vựng thành thạo bền vững đa ngày: ${input.vocabTrulyMastered}/${input.vocabStudied} (${retentionRatioPct}%) | Tỷ lệ xử lý xong lỗi cũ: ${errorResolutionPct}% (${input.highSeverityOpenErrors} lỗi nặng còn mở)`,
  ];

  const nextActionsVi: string[] = [];
  if (input.unseenReadingBands.length === 0) {
    nextActionsVi.push("Làm bài Reading đánh giá độc lập 40 câu chưa từng học ở trang Thi thử.");
  }
  if (input.highSeverityOpenErrors > 0) {
    nextActionsVi.push(`Xử lý dứt điểm ${input.highSeverityOpenErrors} lỗi mức độ nặng trong Sổ lỗi sai.`);
  }
  if (writingEstimated !== null && writingEstimated < input.targetBand) {
    nextActionsVi.push("Nâng Writing bằng cách viết lại bản nháp theo phản hồi và sửa lỗi lặp.");
  }
  if (speakingEstimated === null) {
    nextActionsVi.push("Thực hiện vòng Nói -> Sửa -> Nói lại và đánh giá qua Gemini để có ước lượng Speaking.");
  }
  if (nextActionsVi.length === 0) {
    nextActionsVi.push("Duy trì nhịp Daily English hằng ngày và thi thử mô phỏng định kỳ trước ngày thi thật.");
  }

  return {
    targetBand: input.targetBand,
    status,
    statusLabelVi: statusLabels[status],
    confidence,
    confidenceLabelVi: confidenceLabels[confidence],
    estimatedOverallBand,
    skills: {
      readingUnseen,
      readingPractice,
      writingEstimated,
      speakingEstimated,
      listeningManual,
    },
    retentionRatioPct,
    errorResolutionPct,
    evidenceBasisVi,
    missingSkillsVi,
    nextActionsVi,
    disclaimerVi:
      "Hoàn thành 24 tuần học trên phần mềm không bảo đảm tự động đạt Band 7.5. Điểm Reading là điểm khách quan theo khóa đáp án; Writing và Speaking là ước lượng tham khảo; phát âm thật và giám khảo trực tiếp trong phòng thi vẫn là thước đo cuối cùng.",
  };
}
