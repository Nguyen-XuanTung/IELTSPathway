export interface AntiSlopViolation {
  path: string;
  rule: string;
  excerpt: string;
}

const EM_DASH = "\u2014";
const EN_DASH = "\u2013";

// Matches common decorative emoji blocks (excludes basic symbols/arrows/letters)
const EMOJI_REGEX =
  /[\u{1F300}-\u{1F9FF}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

const BANNED_PHRASES = [
  "lorem ipsum",
  "coming soon",
  "to be determined",
  "tbd",
  "placeholder",
  "tuyet voi! ban da lam rat tot",
  "tuyệt vời! bạn đã làm rất tốt",
  "xuất sắc! tiếp tục phát huy nhé",
  "trong thế giới hiện đại ngày nay, việc học ielts",
  "sử dụng từ này sẽ giúp bạn tăng 0.5 band",
  "tăng ngay 0.5 band",
  "đảm bảo đạt 7.5",
];

// Detects Vietnamese Title Case where 4+ consecutive words start with uppercase
// excluding ALL-CAPS acronyms like IELTS, FSRS, IPA, AI
const VIET_TITLE_CASE_REGEX =
  /(?:^|\n)#{0,3}\s*(?:[A-ZÀ-Ỹ][a-zà-ỹ]{1,15}\s+){4,}[A-ZÀ-Ỹ][a-zà-ỹ]{1,15}(?:\n|$)/m;

export function scanStringForSlop(text: string, path: string): AntiSlopViolation[] {
  const violations: AntiSlopViolation[] = [];

  if (text.includes(EM_DASH)) {
    violations.push({
      path,
      rule: "no_em_dash",
      excerpt: text.slice(Math.max(0, text.indexOf(EM_DASH) - 20), text.indexOf(EM_DASH) + 20),
    });
  }
  if (text.includes(EN_DASH)) {
    violations.push({
      path,
      rule: "no_en_dash",
      excerpt: text.slice(Math.max(0, text.indexOf(EN_DASH) - 20), text.indexOf(EN_DASH) + 20),
    });
  }
  const emojiMatch = EMOJI_REGEX.exec(text);
  if (emojiMatch) {
    violations.push({
      path,
      rule: "no_decorative_emoji",
      excerpt: emojiMatch[0],
    });
  }

  const lower = text.toLowerCase();
  for (const phrase of BANNED_PHRASES) {
    if (lower.includes(phrase)) {
      violations.push({
        path,
        rule: "banned_slop_phrase",
        excerpt: phrase,
      });
    }
  }

  if (VIET_TITLE_CASE_REGEX.test(text)) {
    const match = VIET_TITLE_CASE_REGEX.exec(text);
    if (match) {
      violations.push({
        path,
        rule: "no_title_case_heading",
        excerpt: match[0].trim().slice(0, 60),
      });
    }
  }

  return violations;
}

export function scanObjectForSlop(value: unknown, path = "root"): AntiSlopViolation[] {
  const violations: AntiSlopViolation[] = [];

  if (typeof value === "string") {
    violations.push(...scanStringForSlop(value, path));
    return violations;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      violations.push(...scanObjectForSlop(value[i], `${path}[${i}]`));
    }
    return violations;
  }

  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      violations.push(...scanObjectForSlop(v, `${path}.${k}`));
    }
  }

  return violations;
}

/**
 * 3-gram word shingle Jaccard similarity to detect near-duplicate content items.
 */
export function textJaccardSimilarity(a: string, b: string): number {
  const tokenize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter(Boolean);

  const makeShingles = (tokens: string[]) => {
    const set = new Set<string>();
    if (tokens.length < 3) {
      for (const t of tokens) set.add(t);
      return set;
    }
    for (let i = 0; i <= tokens.length - 3; i++) {
      set.add(`${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`);
    }
    return set;
  };

  const s1 = makeShingles(tokenize(a));
  const s2 = makeShingles(tokenize(b));
  if (s1.size === 0 || s2.size === 0) return 0;

  let intersection = 0;
  for (const item of s1) {
    if (s2.has(item)) intersection++;
  }
  const union = s1.size + s2.size - intersection;
  return union === 0 ? 0 : intersection / union;
}
