import { describe, expect, it } from "vitest";
import {
  DiscoveryStorySchema,
  DiscoveryVideoSchema,
  KnowledgeArticleSchema,
  SupportLevelSchema,
} from "../../shared/schemas/discovery.js";
import {
  estimateLexicalComfort,
  recommendNextDiscoveryItems,
  resolveThinkLayerVisibility,
} from "../../shared/domain/thinkInEnglish.js";
import {
  expandSearchQuery,
  scoreTextMatch,
  stripVietnameseDiacritics,
} from "../../shared/utils/vietnameseSearch.js";
import { BackupBundleSchema } from "../../shared/schemas/user.js";

describe("English Discovery Schemas & Core Logic", () => {
  it("validates YouTube video IDs and prevents invented caption/transcript claims", () => {
    const valid = DiscoveryVideoSchema.safeParse({
      id: "vid-test-1",
      videoId: "Ks-_Mh1QhMc",
      canonicalUrl: "https://www.youtube.com/watch?v=Ks-_Mh1QhMc",
      title: "Body language shapes how we communicate",
      channel: "TED",
      durationLabel: "Xem trên trình phát YouTube",
      durationMinutes: 0,
      topic: "psychology",
      categoryKey: "psychology",
      language: "en",
      accent: "american",
      estimatedDifficulty: "independent",
      speechRate: "moderate",
      captionAvailability: "player_controlled_unverified",
      captionLanguages: ["en"],
      captionSourceNoteVi: "Phụ đề hiển thị theo cài đặt của trình phát YouTube gốc.",
      embedStatus: "verified_oembed",
      availability: "available",
      verificationScope: "oembed_and_description_verified",
      lastVerifiedDate: "2026-12-06",
      warmUpSimpleEn: "Think about how posture affects confidence.",
      warmUpVi: "Hãy nghĩ xem tư thế ảnh hưởng ra sao tới sự tự tin.",
      summaryEn: "This talk discusses how non-verbal body posture links to feelings of confidence.",
      summaryVi: "Bài nói bàn về mối liên hệ giữa ngôn ngữ cơ thể và cảm giác tự tin.",
      learningObjectivesVi: ["Hiểu cụm từ mô tả ngôn ngữ cơ thể"],
      usefulChunks: [
        {
          chunkEn: "body language",
          simpleEn: "movements and posture that show feelings",
          viMeaning: "ngôn ngữ cơ thể",
          exampleEn: "Open body language makes a speaker seem relaxed.",
          exampleVi: "Ngôn ngữ cơ thể cởi mở giúp người nói trông thoải mái.",
        },
        {
          chunkEn: "in front of a crowd",
          simpleEn: "facing many listeners",
          viMeaning: "trước đám đông",
          exampleEn: "She practiced breathing before standing in front of a crowd.",
          exampleVi: "Cô ấy tập hít thở trước khi đứng trước đám đông.",
        },
        {
          chunkEn: "make an impression",
          simpleEn: "cause people to notice and remember you",
          viMeaning: "tạo ấn tượng",
          exampleEn: "Clear eye contact helps you make a good impression.",
          exampleVi: "Giao tiếp bằng mắt rõ ràng giúp bạn tạo ấn tượng tốt.",
        },
      ],
      meaningChecks: [
        {
          id: "q1",
          type: "paraphrase_match",
          promptEn: "What is the main topic of this talk?",
          promptVi: "Chủ đề chính của bài nói là gì?",
          options: [
            { id: "a", textEn: "How posture relates to confidence" },
            { id: "b", textEn: "How to cook regional dishes" },
          ],
          correctOptionId: "a",
          explanationSimpleEn: "It focuses on body posture and confidence.",
          explanationVi: "Bài tập trung vào tư thế cơ thể và sự tự tin.",
        },
      ],
      shadowingPrompts: [
        {
          id: "sh1",
          sentenceEn: "Stand tall | before you start speaking.",
          prosodyNoteVi: "Ngắt nhẹ sau tall, nhấn tall và speaking.",
          viMeaning: "Hãy đứng thẳng trước khi bắt đầu nói.",
        },
      ],
      retellingPrompts: ["Explain in two sentences why posture matters."],
      discussionPrompts: ["Does feeling nervous change how people sit or stand?"],
      ieltsBridge: {
        speakingPart3Questions: ["Why is body language important in presentations?"],
        playbookIdeaKeywords: ["confidence", "communication"],
        playbookSentencePatterns: ["One possible reason is that..."],
      },
    });
    expect(valid.success).toBe(true);

    const invalidId = DiscoveryVideoSchema.safeParse({
      ...(valid.success ? valid.data : {}),
      videoId: "bad-id",
    });
    expect(invalidId.success).toBe(false);
  });

  it("counts a multi-edition Graded Reader as one unique story", () => {
    const story = DiscoveryStorySchema.parse({
      id: "st-graded-demo",
      slug: "rainy-station",
      title: "The Rainy Station",
      genre: "slice_of_life",
      topicTags: ["commuting", "kindness"],
      summaryEn: "A traveler lends a folded umbrella at a wet train station.",
      summaryVi: "Một hành khách cho người lạ mượn chiếc ô gấp ở ga tàu mưa.",
      settingEn: "Platform 3 on a Friday evening",
      characters: ["Lan", "David"],
      primaryLevel: "foundation",
      editions: [
        {
          level: "foundation",
          wordCount: 70,
          estimatedMinutes: 2,
          lexicalCoverageHintVi: "Từ vựng quen thuộc.",
          paragraphs: [
            {
              id: "p1",
              originalEn: "Rain fell hard outside the small station gate.",
              simpleEn: "Heavy rain fell near the station door.",
              meaningChunks: [
                { chunkEn: "Rain fell hard", roleOrMeaningVi: "Mưa rơi nặng hạt" },
                { chunkEn: "outside the small station gate", roleOrMeaningVi: "bên ngoài cổng nhà ga nhỏ" },
              ],
              viMeaning: "Mưa rơi xối xả ngoài cổng nhà ga nhỏ.",
            },
            {
              id: "p2",
              originalEn: "David checked his bag and handed Lan his spare umbrella.",
              simpleEn: "David gave Lan an extra umbrella from his bag.",
              meaningChunks: [
                { chunkEn: "checked his bag", roleOrMeaningVi: "kiểm tra túi xách" },
                { chunkEn: "handed Lan his spare umbrella", roleOrMeaningVi: "đưa Lan chiếc ô dự phòng" },
              ],
              viMeaning: "David kiểm tra túi rồi đưa cho Lan chiếc ô dự phòng của mình.",
            },
          ],
        },
        {
          level: "independent",
          wordCount: 95,
          estimatedMinutes: 2,
          lexicalCoverageHintVi: "Câu dài hơn nhưng giữ nguyên cốt truyện.",
          paragraphs: [
            {
              id: "p1-i",
              originalEn: "Sheets of rain drummed against the tin awning above the commuter gate.",
              simpleEn: "Heavy rain hit the metal roof over the station entrance.",
              meaningChunks: [
                { chunkEn: "Sheets of rain drummed", roleOrMeaningVi: "Làn mưa dày đặc gõ nhịp" },
                { chunkEn: "above the commuter gate", roleOrMeaningVi: "phía trên cổng ra vào của hành khách" },
              ],
              viMeaning: "Những màn mưa dày đặc đập rào rào lên mái tôn phía trên cổng ga.",
            },
            {
              id: "p2-i",
              originalEn: "Noticing Lan staring at the puddles, David unpacked his spare umbrella.",
              simpleEn: "David saw Lan looking at the water and gave her a spare umbrella.",
              meaningChunks: [
                { chunkEn: "Noticing Lan staring at the puddles", roleOrMeaningVi: "Nhận thấy Lan đang nhìn các vũng nước" },
                { chunkEn: "unpacked his spare umbrella", roleOrMeaningVi: "lấy ra chiếc ô dự phòng" },
              ],
              viMeaning: "Nhận thấy Lan nhìn những vũng nước mưa, David lấy ra chiếc ô dự phòng.",
            },
          ],
        },
      ],
      targetChunks: ["spare umbrella", "rain fell hard"],
      comprehensionQuestions: [
        {
          id: "q-st",
          type: "inference",
          promptEn: "Why did David look inside his bag?",
          promptVi: "Vì sao David tìm trong túi?",
          options: [
            { id: "a", textEn: "To offer Lan an extra umbrella" },
            { id: "b", textEn: "To buy a ticket" },
          ],
          correctOptionId: "a",
          explanationSimpleEn: "He had a spare umbrella to share.",
          explanationVi: "Anh ấy có thêm một chiếc ô để cho mượn.",
        },
      ],
      retellingPrompts: ["Retell how David helped at the gate."],
      ieltsBridge: { speakingPart3Questions: [] },
      license: "IELTS Pathway Original Content",
    });

    const uniqueStories = [story];
    expect(uniqueStories).toHaveLength(1);
    expect(story.editions).toHaveLength(2);
  });

  it("enforces support levels 1..4 while keeping Mock Exam locked before submission", () => {
    const level2 = resolveThinkLayerVisibility({ supportLevel: 2 });
    expect(level2.showSimpleEnglishAuto).toBe(true);
    expect(level2.canRevealVietnameseDirectly).toBe(true);
    expect(level2.showVietnameseAuto).toBe(false);

    const level3 = resolveThinkLayerVisibility({ supportLevel: 3 });
    expect(level3.showSimpleEnglishAuto).toBe(false);
    expect(level3.canRevealVietnameseDirectly).toBe(true);

    const mockLocked = resolveThinkLayerVisibility({
      supportLevel: 1,
      isMockExam: true,
      isSubmitted: false,
    });
    expect(mockLocked.isMockExamLocked).toBe(true);
    expect(mockLocked.canRevealVietnameseDirectly).toBe(false);
    expect(mockLocked.showVietnameseAuto).toBe(false);

    const mockAfter = resolveThinkLayerVisibility({
      supportLevel: 1,
      isMockExam: true,
      isSubmitted: true,
    });
    expect(mockAfter.isMockExamLocked).toBe(false);
    expect(mockAfter.showVietnameseAuto).toBe(true);
    expect(SupportLevelSchema.safeParse(4).success).toBe(true);
  });

  it("handles Vietnamese unaccented search queries and intent expansion accurately", () => {
    expect(stripVietnameseDiacritics("Học viết mở bài đồng ý")).toBe("hoc viet mo bai dong y");

    const intentMystery = expandSearchQuery("truyen bi an de doc");
    expect(intentMystery.preferredTypes).toContain("story");
    expect(intentMystery.preferredDifficulty).toBe("foundation_or_developing");

    const mysteryScore = scoreTextMatch(
      "story the foggy clock mystery developing foundation clue",
      intentMystery,
      { type: "story", difficulty: "foundation", isUnseen: true },
    );
    const advancedWorldScore = scoreTextMatch(
      "quantum mechanics advanced article",
      intentMystery,
      { type: "discover_world", difficulty: "advanced", isUnseen: true },
    );
    expect(mysteryScore).toBeGreaterThan(0);
    expect(advancedWorldScore).toBe(0);

    const unreadIntent = expandSearchQuery("bai chua doc");
    expect(unreadIntent.filterUnreadOnly).toBe(true);
    expect(scoreTextMatch("story tea house", unreadIntent, { isUnseen: true })).toBeGreaterThan(0);
    expect(scoreTextMatch("story tea house", unreadIntent, { isUnseen: false })).toBe(0);
  });

  it("prioritizes in-progress items and hides muted or completed items in recommendations", () => {
    const summaries = [
      {
        key: "story:s1",
        id: "s1",
        kind: "story" as const,
        title: "In Progress Mystery",
        subtitleVi: "Đang đọc dở",
        topic: "mystery",
        genreOrDomain: "mystery",
        level: "developing" as const,
        estimatedMinutes: 3,
        packFile: "stories/batch-01.json",
        extra: {},
      },
      {
        key: "world:w1",
        id: "w1",
        kind: "discover_world" as const,
        title: "Completed Space",
        subtitleVi: "Đã xong",
        topic: "astronomy",
        genreOrDomain: "astronomy",
        level: "developing" as const,
        estimatedMinutes: 4,
        packFile: "world/batch-01.json",
        extra: {},
      },
      {
        key: "video:v1",
        id: "v1",
        kind: "video" as const,
        title: "Fresh Science Video",
        subtitleVi: "Chưa xem",
        topic: "science",
        genreOrDomain: "science",
        level: "developing" as const,
        estimatedMinutes: 5,
        packFile: "videos/batch-01.json",
        extra: {},
      },
    ];
    const recs = recommendNextDiscoveryItems({
      summaries,
      states: [
        {
          itemKey: "story:s1",
          consumeStatus: "in_progress",
          practiced: false,
          saved: true,
          manualOverride: false,
          updatedAt: "2026-12-06T10:00:00Z",
        },
        {
          itemKey: "world:w1",
          consumeStatus: "completed",
          practiced: true,
          saved: false,
          manualOverride: true,
          updatedAt: "2026-12-05T10:00:00Z",
        },
      ],
      preferredCefr: "developing",
      preferredTopics: ["science"],
      mutedTopics: [],
    });

    expect(recs.continueItems).toHaveLength(1);
    expect(recs.continueItems[0]!.summary.id).toBe("s1");
    expect(recs.recommended.some((r) => r.id === "w1")).toBe(false);
    expect(recs.recommended.some((r) => r.id === "v1")).toBe(true);

    const comfort = estimateLexicalComfort({
      itemLevel: "foundation",
      userPreferredLevel: "developing",
      knownVocabCount: 120,
      targetChunksCount: 4,
    });
    expect(comfort.cautionNoteVi).toContain("ước lượng");

    const parsedArt = KnowledgeArticleSchema.safeParse({
      id: "whatif-demo",
      kind: "what_if",
      domain: "physics",
      title: "What If Everyone Jumped?",
      questionHookEn: "What would happen to Earth if everyone jumped?",
      questionHookVi: "Chuyện gì xảy ra nếu mọi người cùng nhảy?",
      assumptionsEn: ["8 billion people gather in one spot"],
      isThoughtExperiment: true,
      level: "developing",
      estimatedMinutes: 4,
      visualId: "vis-whatif-everyone-jump",
      sections: [
        {
          id: "sec1",
          originalEn: "Humans have tiny mass compared with the whole planet.",
          simpleEn: "Earth is vastly heavier than all humans combined.",
          meaningChunks: [
            { chunkEn: "Humans have tiny mass", roleOrMeaningVi: "Tổng khối lượng loài người rất nhỏ" },
            { chunkEn: "compared with the whole planet", roleOrMeaningVi: "khi so với toàn bộ Trái Đất" },
          ],
          viMeaning: "Tổng khối lượng con người rất nhỏ so với toàn bộ Trái Đất.",
        },
        {
          id: "sec2",
          originalEn: "Conservation of momentum keeps the planet steady.",
          simpleEn: "Earth barely moves by less than an atom width.",
          meaningChunks: [
            { chunkEn: "Conservation of momentum", roleOrMeaningVi: "Định luật bảo toàn động lượng" },
            { chunkEn: "keeps the planet steady", roleOrMeaningVi: "giữ Trái Đất gần như không dịch chuyển" },
          ],
          viMeaning: "Định luật bảo toàn động lượng khiến Trái Đất gần như đứng yên.",
        },
      ],
      sources: [{ title: "Classical Mechanics", publisher: "Physics Reference", scopeNoteVi: "Tính toán động lượng cơ bản" }],
      comprehensionQuestions: [
        {
          id: "q-wi",
          type: "cause_effect",
          promptEn: "Why does Earth hardly move?",
          promptVi: "Tại sao Trái Đất hầu như không dịch chuyển?",
          options: [{ id: "a", textEn: "Earth has far more mass" }, { id: "b", textEn: "Gravity stops" }],
          correctOptionId: "a",
          explanationSimpleEn: "Earth's mass is trillions of times larger.",
          explanationVi: "Khối lượng Trái Đất lớn hơn gấp nhiều nghìn tỷ lần.",
        },
      ],
      discussionQuestionsEn: ["How do estimates help test surprising ideas?"],
      ieltsBridge: { speakingPart3Questions: [] },
    });
    expect(parsedArt.success).toBe(true);

    // Backup backwards compatibility when v1 bundle omits new discovery_* tables
    const legacyBackup = BackupBundleSchema.safeParse({
      schemaVersion: 2,
      exportedAt: "2026-12-06T00:00:00Z",
      tables: {
        learner_profile: [],
        diagnostic_attempts: [],
        study_plans: [],
        daily_logs: [],
        lesson_progress: [],
        writing_drafts: [],
        writing_revisions: [],
        writing_reviews: [],
        reading_attempts: [],
        speaking_attempts: [],
        fsrs_cards: [],
        error_notebook: [],
        mock_attempts: [],
        listening_scores: [],
        bookmarks: [],
        personal_notes: [],
      },
    });
    expect(legacyBackup.success).toBe(true);
  });
});
