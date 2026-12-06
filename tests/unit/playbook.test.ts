import { describe, expect, it } from "vitest";
import {
  analyzeWritingPromptForIdeas,
  buildOutlineFromSelectedIdeas,
  detectTask2QuestionType,
} from "../../shared/domain/ideaFinder.js";
import { checkTemplateUsage } from "../../shared/domain/templateChecker.js";
import { computePersonalPlaybookGuidance } from "../../shared/domain/playbookPersonalizer.js";
import type { IdeaBankIndexEntry, IdeaBankItem } from "../../shared/schemas/playbook.js";

const SAMPLE_IDEA_INDEX: IdeaBankIndexEntry[] = [
  {
    id: "idea-rw-1",
    topicKey: "remote_work",
    topicTitleVi: "Làm việc từ xa",
    topicTitleEn: "Remote Work",
    batchFile: "idea-bank/batch-02.json",
    stance: "pro",
    angles: ["time", "productivity"],
    keywords: ["remote", "commute", "office", "flexible"],
    claimVi: "Làm việc từ xa giúp giảm thời gian di chuyển hằng ngày.",
    claimEn: "Working from home saves substantial daily commuting time.",
    suitableQuestionTypes: ["outweigh", "advantages_disadvantages", "agree_or_disagree"],
  },
  {
    id: "idea-rw-2",
    topicKey: "remote_work",
    topicTitleVi: "Làm việc từ xa",
    topicTitleEn: "Remote Work",
    batchFile: "idea-bank/batch-02.json",
    stance: "con",
    angles: ["social_relationships"],
    keywords: ["remote", "isolation", "colleagues", "teamwork"],
    claimVi: "Thiếu trao đổi trực tiếp dễ làm giảm sự gắn kết nhóm.",
    claimEn: "Reduced face-to-face contact can weaken team collaboration.",
    suitableQuestionTypes: ["outweigh", "advantages_disadvantages"],
  },
];

describe("Idea Finder & Question Type Detection", () => {
  it("detects distinct Task 2 prompt types accurately", () => {
    expect(
      detectTask2QuestionType(
        "Some people think governments should spend money on railways rather than roads. Discuss both views and give your opinion.",
      ).questionType,
    ).toBe("discuss_both_views");

    expect(
      detectTask2QuestionType(
        "Many employees now work from home several days a week. Do the advantages outweigh the disadvantages?",
      ).questionType,
    ).toBe("outweigh");

    expect(
      detectTask2QuestionType(
        "Traffic congestion is worsening in major cities. What are the main causes of this problem and what solutions can governments take?",
      ).questionType,
    ).toBe("causes_solutions");
  });

  it("matches relevant Idea Bank items and triggers honest fallback on novel prompts", () => {
    const matched = analyzeWritingPromptForIdeas(
      "More companies let employees work from home. Do the advantages outweigh the disadvantages?",
      SAMPLE_IDEA_INDEX,
    );
    expect(matched.confidence).toBe("high");
    expect(matched.matchedIdeas.length).toBeGreaterThanOrEqual(1);
    expect(matched.honestFallbackNoticeVi).toBeNull();

    const novel = analyzeWritingPromptForIdeas(
      "Explain whether underwater archeological excavation should be regulated globally.",
      SAMPLE_IDEA_INDEX,
    );
    expect(novel.matchedIdeas).toHaveLength(0);
    expect(novel.honestFallbackNoticeVi).toBeTruthy();
  });

  it("builds a structured outline from selected ideas without fabricating essays", () => {
    const picked: IdeaBankItem[] = [
      {
        ...SAMPLE_IDEA_INDEX[0]!,
        explanationEn: "Staff reclaim up to two hours daily.",
        explanationVi: "Nhân viên tiết kiệm tới hai giờ mỗi ngày.",
        mechanismEn: "Without long traffic commutes, workers keep steadier energy.",
        mechanismVi: "Không kẹt xe kéo dài, người lao động giữ năng lượng ổn định hơn.",
        exampleKind: "hypothetical",
        exampleEn: "For instance, an analyst working remotely three days a week can start focused tasks earlier.",
        exampleVi: "Ví dụ, một chuyên viên làm từ xa ba ngày mỗi tuần có thể bắt đầu việc cần tập trung sớm hơn.",
        collocations: [{ en: "daily commute", vi: "việc đi lại hằng ngày" }, { en: "steady energy", vi: "năng lượng ổn định" }],
        whenNotToUseVi: "Không dùng cho đề chuyên về công nghiệp sản xuất bắt buộc có mặt.",
      },
    ];
    const outline = buildOutlineFromSelectedIdeas({
      promptEn: "Some companies allow remote work. Do advantages outweigh disadvantages?",
      stanceLabelVi: "Lợi ích vượt trội",
      thesisEn: "Although remote work brings challenges, its time savings outweigh the drawbacks.",
      selectedIdeas: picked,
      template: null,
    });
    expect(outline.body1).toContain("Working from home saves substantial daily commuting time.");
    expect(outline.vietnameseGuide).toHaveLength(3);
  });
});

describe("Template Usage Checker (Offline Rule-Based)", () => {
  it("flags unfinished slots, memorized clichés, wrong Task 2 template, and includes disclaimer", () => {
    const report = checkTemplateUsage({
      taskType: "writing_task_2",
      promptEn: "Some people prefer living in cities while others prefer towns. Discuss both views and give your opinion.",
      selectedGroupKey: "advantages_disadvantages",
      userText:
        "In today's rapidly evolving world, this essay examines the advantages and disadvantages of [city topic].\n\nFirstly, there are pros and cons.\n\nIn conclusion, every people can choose.",
    });

    const categories = report.ruleBasedErrors.map((e) => e.category);
    expect(report.unfinishedSlots).toContain("[city topic]");
    expect(categories).toContain("unfinished_slot");
    expect(categories).toContain("memorized_cliche");
    expect(categories).toContain("wrong_template");
    expect(report.semanticCheckDisclaimerVi).toContain("theo quy tắc");
  });

  it("flags trend verbs used on a static Task 1 chart and L1 errors", () => {
    const report = checkTemplateUsage({
      taskType: "writing_task_1",
      promptEn: "The pie chart shows household spending in 2020.",
      visualSpec: {
        kind: "pie",
        title: "Household spending 2020",
        unit: "%",
        panels: [
          {
            label: "2020",
            slices: [
              { name: "Housing", value: 45 },
              { name: "Food", value: 30 },
              { name: "Other", value: 25 },
            ],
          },
        ],
      },
      userText:
        "The chart shows spending in 2020. Overall, housing accounted for the biggest share. Food increased sharply to 30% over the period while the number of visitors was increased.",
    });

    expect(report.ruleBasedErrors.some((e) => e.id === "pb-err-t1-static-trend")).toBe(true);
    expect(report.ruleBasedErrors.some((e) => e.category === "tense_error")).toBe(true);
  });
});

describe("Personal Playbook Guidance", () => {
  it("recommends Level 1 simple frames when learner has recurring basic grammar errors", () => {
    const guidance = computePersonalPlaybookGuidance({
      errors: [
        {
          id: "e1",
          originalText: "every people",
          category: "sv_agreement",
          correction: "everyone",
          explanationVi: "sai chia số",
          context: "wt2",
          skill: "writing_task_2",
          severity: "high",
          recurrenceCount: 5,
          discoveredAt: "2026-12-01T00:00:00.000Z",
          nextReviewAt: "2026-12-06T00:00:00.000Z",
          intervalDays: 1,
          stability: 2,
          difficulty: 5,
          resolved: false,
        },
      ],
      itemStates: [],
      customTemplatesCount: 0,
    });
    expect(guidance.recommendedWritingLevel).toBe(1);
    expect(guidance.preferSimpleAccurateLanguage).toBe(true);
  });
});
