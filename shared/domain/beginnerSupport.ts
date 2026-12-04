export interface ClauseChunk {
  labelVi: string;
  text: string;
  grammarHintVi: string;
  grammarTopicId?: string;
}

export interface SentenceBreakdown {
  original: string;
  tenseSummaryVi: string;
  structureNoteVi: string;
  recommendedGrammarIds: string[];
  chunks: ClauseChunk[];
}

const MODAL_REGEX = /\b(should|must|can|could|may|might|would|will|need to|have to|ought to)\b/i;
const PASSIVE_REGEX = /\b(is|are|was|were|been|being)\s+[a-z]+(ed|en|shown|given|taken|made|built|seen|found|done|held|kept|brought|thought|written|spoken|broken)\b/i;
const RELATIVE_REGEX = /\b(which|who|whom|whose|where|when|that)\b/i;
const SUBORDINATOR_REGEX = /\b(although|though|even though|while|whereas|because|since|unless|if|once|after|before|until|despite|in spite of)\b/i;
const CONTRAST_LINKERS = /\b(however|nevertheless|nonetheless|conversely|in contrast|on the other hand|meanwhile|yet)\b/i;

const IRREGULAR_PAST_HINTS: Record<string, string> = {
  fell: "fall",
  rose: "rise",
  grew: "grow",
  went: "go",
  saw: "see",
  made: "make",
  took: "take",
  gave: "give",
  found: "find",
  built: "build",
  wrote: "write",
  spoke: "speak",
  became: "become",
  began: "begin",
  held: "hold",
  led: "lead",
  kept: "keep",
  spent: "spend",
  brought: "bring",
  bought: "buy",
  taught: "teach",
  caught: "catch",
  felt: "feel",
  left: "leave",
  met: "meet",
  lost: "lose",
  paid: "pay",
  said: "say",
  told: "tell",
  sold: "sell",
  ran: "run",
  came: "come",
  had: "have",
  did: "do",
  was: "be",
  were: "be",
  been: "be",
  has: "have",
  is: "be",
  are: "be",
  am: "be",
};

/**
 * Generate normalized lookup candidates for clicking a word or short phrase in prose.
 * Preserves exact order from most specific to base lemma.
 */
export function normalizeLookupCandidates(rawToken: string): string[] {
  const cleaned = rawToken
    .toLowerCase()
    .replace(/^[^a-z0-9'-]+|[^a-z0-9'-]+$/gi, "")
    .replace(/['’]s$/i, "")
    .trim();

  if (!cleaned) return [];

  const candidates = new Set<string>([cleaned]);

  if (IRREGULAR_PAST_HINTS[cleaned]) {
    candidates.add(IRREGULAR_PAST_HINTS[cleaned]);
  }

  if (cleaned.endsWith("ies") && cleaned.length > 4) {
    candidates.add(`${cleaned.slice(0, -3)}y`);
  }
  if (cleaned.endsWith("es") && cleaned.length > 3) {
    candidates.add(cleaned.slice(0, -2));
    candidates.add(cleaned.slice(0, -1));
  }
  if (cleaned.endsWith("s") && cleaned.length > 3 && !cleaned.endsWith("ss")) {
    candidates.add(cleaned.slice(0, -1));
  }
  if (cleaned.endsWith("ied") && cleaned.length > 4) {
    candidates.add(`${cleaned.slice(0, -3)}y`);
  }
  if (cleaned.endsWith("ed") && cleaned.length > 4) {
    const stem = cleaned.slice(0, -2);
    candidates.add(stem);
    candidates.add(`${stem}e`);
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.add(stem.slice(0, -1));
    }
  }
  if (cleaned.endsWith("ing") && cleaned.length > 5) {
    const stem = cleaned.slice(0, -3);
    candidates.add(stem);
    candidates.add(`${stem}e`);
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.add(stem.slice(0, -1));
    }
  }
  if (cleaned.endsWith("ly") && cleaned.length > 4) {
    const base = cleaned.slice(0, -2);
    candidates.add(base);
    if (base.endsWith("i")) {
      candidates.add(`${base.slice(0, -1)}y`);
    }
  }

  return Array.from(candidates).filter(Boolean);
}

/**
 * Break a complex English sentence into readable grammatical chunks for learners who find dense prose overwhelming.
 */
export function analyzeSentenceForBeginners(sentence: string): SentenceBreakdown {
  const original = sentence.trim();
  const recommended = new Set<string>();

  let tenseSummaryVi = "Thì hiện tại hoặc cấu trúc mô tả chung";
  if (PASSIVE_REGEX.test(original)) {
    tenseSummaryVi = "Có dạng bị động (be + V3/ed), nhấn mạnh đối tượng chịu tác động";
    recommended.add("gra-passive");
  } else if (MODAL_REGEX.test(original)) {
    tenseSummaryVi = "Có động từ khuyết thiếu (should/must/can/may...) nêu khuyến nghị hoặc khả năng";
    recommended.add("gra-modals");
  } else if (/\b(was|were|fell|rose|grew|had|did|[a-z]{3,}ed)\b/i.test(original)) {
    tenseSummaryVi = "Thì quá khứ đơn hoặc hoàn thành, diễn tả sự kiện/xu hướng đã xảy ra";
    recommended.add("gra-tenses");
  } else {
    recommended.add("gra-tenses");
  }

  const structureNotes: string[] = [];
  if (SUBORDINATOR_REGEX.test(original)) {
    structureNotes.push("câu phức có mệnh đề phụ nối bằng liên từ nguyên nhân/tương phản/điều kiện");
    recommended.add("gra-complex");
  }
  if (RELATIVE_REGEX.test(original)) {
    structureNotes.push("có mệnh đề quan hệ bổ nghĩa cho danh từ đứng trước");
    recommended.add("gra-relative");
  }
  if (CONTRAST_LINKERS.test(original)) {
    structureNotes.push("dùng từ nối chuyển ý hoặc đối chiếu giữa hai nhận định");
    recommended.add("gra-cohesion");
  }

  const structureNoteVi =
    structureNotes.length > 0
      ? `Cấu trúc cần chú ý: ${structureNotes.join("; ")}.`
      : "Câu đơn hoặc câu ghép ngắn: hãy xác định Chủ ngữ chính -> Động từ chính -> Tân ngữ hoặc phần bổ sung thời gian/nơi chốn.";

  // Split around punctuation and major clause boundaries without breaking abbreviations or numbers.
  const rawSegments = original
    .split(/(?<=[,;:])\s+|\s+(?=(?:although|though|even though|whereas|while|because|unless|which|who)\b)/i)
    .map((part) => part.trim())
    .filter(Boolean);

  const chunks: ClauseChunk[] = [];
  if (rawSegments.length <= 1) {
    const modalMatch = original.match(/\b(should|must|can|could|may|might|would|will|is|are|was|were)\b/i);
    if (modalMatch && modalMatch.index && modalMatch.index > 3) {
      const subjectPart = original.slice(0, modalMatch.index).trim();
      const predicatePart = original.slice(modalMatch.index).trim();
      chunks.push({
        labelVi: "Chủ ngữ chính",
        text: subjectPart,
        grammarHintVi: "Ai hoặc cái gì thực hiện hoặc chịu tác động của hành động.",
        grammarTopicId: "gra-sva",
      });
      chunks.push({
        labelVi: "Cụm động từ và ý chính",
        text: predicatePart,
        grammarHintVi: "Hành động, trạng thái hoặc khuyến nghị chính của câu.",
        grammarTopicId: PASSIVE_REGEX.test(predicatePart) ? "gra-passive" : "gra-tenses",
      });
    } else {
      chunks.push({
        labelVi: "Cả câu chính",
        text: original,
        grammarHintVi: "Đọc cụm danh từ đầu câu trước rồi nối tới động từ chính để nắm ý.",
        grammarTopicId: "gra-tenses",
      });
    }
  } else {
    rawSegments.forEach((segment, idx) => {
      let labelVi = idx === 0 ? "Mệnh đề mở đầu / Ý 1" : `Cụm ý ${idx + 1}`;
      let grammarHintVi = "Bổ sung ý hoặc chi tiết cho mệnh đề đứng trước.";
      let grammarTopicId: string | undefined;

      if (/^(although|though|even though|whereas|while|however|despite|in spite of)\b/i.test(segment)) {
        labelVi = "Mệnh đề tương phản / nhượng bộ";
        grammarHintVi = "Báo hiệu sự đối lập hoặc ngoại lệ so với ý chính.";
        grammarTopicId = "gra-complex";
      } else if (/^(because|since|as|so that|in order to)\b/i.test(segment)) {
        labelVi = "Mệnh đề nguyên nhân / mục đích";
        grammarHintVi = "Giải thích lý do hoặc mục tiêu của hành động chính.";
        grammarTopicId = "gra-complex";
      } else if (/^(which|who|whom|whose|where|when|that)\b/i.test(segment)) {
        labelVi = "Mệnh đề quan hệ bổ nghĩa";
        grammarHintVi = "Giải thích rõ hơn cho danh từ ngay phía trước nó.";
        grammarTopicId = "gra-relative";
      } else if (/^(if|unless|provided that)\b/i.test(segment)) {
        labelVi = "Mệnh đề điều kiện";
        grammarHintVi = "Nêu điều kiện để kết quả ở vế còn lại xảy ra.";
        grammarTopicId = "gra-conditionals";
      }

      chunks.push({
        labelVi,
        text: segment,
        grammarHintVi,
        grammarTopicId,
      });
    });
  }

  return {
    original,
    tenseSummaryVi,
    structureNoteVi,
    recommendedGrammarIds: Array.from(recommended).slice(0, 3),
    chunks,
  };
}
