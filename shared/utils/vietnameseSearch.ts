/**
 * Vietnamese diacritic normalization, unaccented search tokenization,
 * and intent-alias expansion for bilingual IELTS + English Discovery search.
 */

const COMBINING_MARKS = /[\u0300-\u036f]/g;

export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export function normalizeSearchText(input: string): string {
  return stripVietnameseDiacritics(input)
    .replace(/[^\p{L}\p{N}\s_-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeSearchTokens(input: string): string[] {
  const norm = normalizeSearchText(input);
  if (!norm) return [];
  return norm.split(" ").filter((t) => t.length >= 2);
}

export interface ExpandedSearchIntent {
  rawQuery: string;
  normalizedQuery: string;
  tokens: string[];
  expandedTerms: string[];
  preferredTypes: string[];
  preferredDifficulty?: string;
  filterUnreadOnly: boolean;
}

interface AliasRule {
  triggers: string[];
  terms: string[];
  preferredTypes?: string[];
  preferredDifficulty?: string;
  filterUnreadOnly?: boolean;
}

const INTENT_RULES: AliasRule[] = [
  {
    triggers: ["mo bai", "introduction", "intro"],
    terms: ["introduction", "paraphrase", "task 1", "task 2", "thesis"],
    preferredTypes: ["playbook", "writing_task_1", "writing_task_2"],
  },
  {
    triggers: ["agree", "disagree", "dong y"],
    terms: ["agree", "disagree", "agree_disagree", "to_what_extent"],
    preferredTypes: ["playbook", "writing_task_2"],
  },
  {
    triggers: ["nguyen nhan", "cause", "reason"],
    terms: ["cause", "causes", "reason", "explaining reasons", "because", "due to"],
    preferredTypes: ["playbook", "phrase", "writing_task_2"],
  },
  {
    triggers: ["giai phap", "solution"],
    terms: ["solution", "solutions", "suggesting solutions", "measure", "policy"],
    preferredTypes: ["playbook", "phrase", "writing_task_2"],
  },
  {
    triggers: ["lap trinh", "coding", "code", "programming", "programmer", "software"],
    terms: ["programming", "programmer", "software", "computer", "code", "story"],
    preferredTypes: ["story", "serial", "playbook", "video"],
  },
  {
    triggers: ["bi an", "mystery", "detective", "trinh tham"],
    terms: ["mystery", "detective", "clue", "secret"],
    preferredTypes: ["story", "serial"],
  },
  {
    triggers: ["de doc", "co ban", "a1", "a2", "moi bat dau", "foundation", "developing"],
    terms: ["foundation", "developing", "simple"],
    preferredDifficulty: "foundation_or_developing",
  },
  {
    triggers: ["khoa hoc", "science", "physics", "biology", "astronomy", "vu tru"],
    terms: ["science", "physics", "biology", "astronomy", "nature", "what if"],
    preferredTypes: ["video", "world", "what_if"],
  },
  {
    triggers: ["truyen", "story", "stories"],
    terms: ["story", "serial", "chapter"],
    preferredTypes: ["story", "serial"],
  },
  {
    triggers: ["video", "xem"],
    terms: ["video", "watch", "shadowing"],
    preferredTypes: ["video"],
  },
  {
    triggers: ["cum tu", "mau cau", "phrase", "collocation"],
    terms: ["phrase", "collocation", "chunk", "phrasal"],
    preferredTypes: ["phrase", "playbook", "vocabulary"],
  },
  {
    triggers: ["chua doc", "chua xem", "unread", "unseen", "chua hoc"],
    terms: [],
    filterUnreadOnly: true,
  },
];

export function expandSearchQuery(rawQuery: string): ExpandedSearchIntent {
  const normalizedQuery = normalizeSearchText(rawQuery);
  const tokens = normalizeSearchTokens(rawQuery);
  const expanded = new Set<string>(tokens);
  const preferredTypes = new Set<string>();
  let preferredDifficulty: string | undefined;
  let filterUnreadOnly = false;

  for (const rule of INTENT_RULES) {
    if (rule.triggers.some((trig) => normalizedQuery.includes(trig))) {
      for (const term of rule.terms) {
        expanded.add(normalizeSearchText(term));
      }
      for (const tp of rule.preferredTypes ?? []) {
        preferredTypes.add(tp);
      }
      if (rule.preferredDifficulty) {
        preferredDifficulty = rule.preferredDifficulty;
      }
      if (rule.filterUnreadOnly) {
        filterUnreadOnly = true;
      }
    }
  }

  return {
    rawQuery,
    normalizedQuery,
    tokens,
    expandedTerms: [...expanded].filter(Boolean),
    preferredTypes: [...preferredTypes],
    preferredDifficulty,
    filterUnreadOnly,
  };
}

export function scoreTextMatch(
  haystackNormalized: string,
  intent: ExpandedSearchIntent,
  meta?: { type?: string; difficulty?: string; isUnseen?: boolean },
): number {
  if (intent.filterUnreadOnly && meta?.isUnseen === false) {
    return 0;
  }
  if (intent.preferredDifficulty === "foundation_or_developing" && meta?.difficulty) {
    const diff = meta.difficulty.toLowerCase();
    if (diff !== "foundation" && diff !== "developing" && !diff.includes("5.5") && !diff.includes("6.0")) {
      return 0;
    }
  }

  let score = 0;
  if (intent.normalizedQuery && !intent.filterUnreadOnly && haystackNormalized.includes(intent.normalizedQuery)) {
    score += 12;
  }

  // Non-status content tokens (exclude "bai", "chua", "doc", "xem", "de")
  const stopWords = new Set(["bai", "chua", "doc", "xem", "nay", "nao", "cho", "cua", "voi", "ve"]);
  const contentTokens = intent.tokens.filter((t) => !stopWords.has(t));

  let directTokenHits = 0;
  for (const tok of contentTokens) {
    if (haystackNormalized.includes(tok)) {
      directTokenHits++;
      score += 5;
    }
  }

  let expandedHits = 0;
  for (const term of intent.expandedTerms) {
    if (haystackNormalized.includes(term)) {
      expandedHits++;
      score += 2;
    }
  }

  if (intent.preferredTypes.length > 0 && meta?.type && intent.preferredTypes.includes(meta.type)) {
    score += 6;
    if (contentTokens.length === 0 && !intent.filterUnreadOnly) {
      score += 4;
    }
  }

  // For pure unread filter queries ("bai chua doc"), allow matching unread items directly
  if (intent.filterUnreadOnly && contentTokens.length <= 1) {
    return meta?.isUnseen !== false ? Math.max(score, 8) : 0;
  }

  // Require at least one semantic match (either direct token or expanded domain hit)
  if (directTokenHits === 0 && expandedHits === 0 && !(intent.preferredTypes.length > 0 && meta?.type && intent.preferredTypes.includes(meta.type))) {
    return 0;
  }

  return score;
}
