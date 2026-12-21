/** So câu người học gõ với đáp án. Bỏ qua hoa thường, dấu câu và dạng rút gọn. */

const CONTRACTIONS: [RegExp, string][] = [
  [/\bcan't\b/g, "can not"], [/\bcannot\b/g, "can not"], [/\bwon't\b/g, "will not"], [/\bshan't\b/g, "shall not"],
  [/n't\b/g, " not"], [/\bi'm\b/g, "i am"], [/'re\b/g, " are"], [/'ve\b/g, " have"], [/'ll\b/g, " will"],
  [/\blet's\b/g, "let us"], [/\bit's\b/g, "it is"], [/\b(he|she|that|there|what|who|where|how)'s\b/g, "$1 is"],
  [/\bgonna\b/g, "going to"], [/\bwanna\b/g, "want to"], [/\bok\b/g, "okay"],
];
const SPELLING: [RegExp, string][] = [
  [/\b(\w{3,})is(e|es|ed|ing|ation)\b/g, "$1iz$2"], [/our\b/g, "or"], [/\bcentre/g, "center"],
  [/\bmetre/g, "meter"], [/\bkilometre/g, "kilometer"], [/\btravell/g, "travel"], [/\bprogramme/g, "program"],
  [/\bgrey\b/g, "gray"], [/\bfavourite/g, "favorite"],
];
const NUMBERS: Record<string, string> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8",
  nine: "9", ten: "10", eleven: "11", twelve: "12", fifteen: "15", twenty: "20", thirty: "30", forty: "40", fifty: "50",
};

export function normalise(text: string): string {
  let s = text.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”"]/g, "");
  for (const [re, to] of CONTRACTIONS) s = s.replace(re, to);
  s = s.replace(/(\d)[,.](?=\d{3}\b)/g, "$1").replace(/[^\w\s%£$€.:/-]/g, " ").replace(/(?<!\d)[.:/]|[.:/](?!\d)/g, " ").replace(/-/g, " ");
  for (const [re, to] of SPELLING) s = s.replace(re, to);
  return s.split(/\s+/).filter(Boolean).map((w) => NUMBERS[w] ?? w).join(" ");
}

export function distance(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length]!;
}

export type Verdict = "right" | "close" | "wrong";

export function judge(typed: string, expected: string | string[]): Verdict {
  const t = normalise(typed);
  if (!t) return "wrong";
  let best: Verdict = "wrong";
  for (const e of Array.isArray(expected) ? expected : [expected]) {
    const n = normalise(e);
    if (t === n) return "right";
    // Một lỗi gõ ở từ đủ dài vẫn được xem là nhớ từ, nhưng phải được nhắc lại chính tả.
    if (n.length >= 5 && distance(t, n) <= (n.length >= 12 ? 2 : 1)) best = "close";
  }
  return best;
}

export interface DiffToken {
  text: string;
  state: "ok" | "typo" | "missing" | "extra";
  typed?: string;
}

/** So chép chính tả theo từng từ: từ nào đúng, thiếu, thừa hay gần đúng. */
export function diffWords(typed: string, expected: string): { tokens: DiffToken[]; right: number; total: number } {
  const display = expected.replace(/[“”"]/g, "").split(/\s+/).filter((w) => normalise(w));
  const exp = display.map(normalise);
  const got = typed.split(/\s+/).map(normalise).filter(Boolean);
  const cost = (a: string, b: string) => (a === b ? 0 : a.length > 3 && distance(a, b) <= 1 ? 0.5 : 2.1);
  const dp: number[][] = Array.from({ length: exp.length + 1 }, (_, i) => Array.from({ length: got.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= exp.length; i++) {
    for (let j = 1; j <= got.length; j++) {
      dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + cost(exp[i - 1]!, got[j - 1]!));
    }
  }
  const tokens: DiffToken[] = [];
  let i = exp.length;
  let j = got.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && dp[i]![j] === dp[i - 1]![j - 1]! + cost(exp[i - 1]!, got[j - 1]!)) {
      const same = exp[i - 1] === got[j - 1];
      tokens.unshift({ text: display[i - 1]!, state: same ? "ok" : "typo", ...(same ? {} : { typed: got[j - 1]! }) });
      i--;
      j--;
    } else if (i > 0 && dp[i]![j] === dp[i - 1]![j]! + 1) {
      tokens.unshift({ text: display[i - 1]!, state: "missing" });
      i--;
    } else {
      tokens.unshift({ text: got[j - 1]!, state: "extra" });
      j--;
    }
  }
  return { tokens, right: tokens.filter((t) => t.state === "ok").length, total: exp.length };
}

/** Câu tự đặt có đủ điều kiện tối thiểu để tính là đã thử dùng từ hay chưa. */
export function looksLikeSentence(text: string): boolean {
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  if (words.length < 4) return false;
  if (new Set(words).size < Math.ceil(words.length * 0.6)) return false;
  const pronounceable = words.filter((w) => /[aeiouy]/.test(w) && !/[^aeiouy']{5,}/.test(w));
  if (pronounceable.length < words.length * 0.8) return false;
  // Một câu tiếng Anh thường có ít nhất hai từ chức năng (I, the, is, to…).
  const FUNCTION = /^(?:i|you|he|she|it|we|they|the|a|an|my|your|his|her|our|their|is|are|am|was|were|be|been|do|does|did|have|has|had|will|would|can|could|should|to|of|in|on|at|for|with|from|and|but|so|because|if|when|that|this|there|not|me|him|them|us|who|what|about|by|than|as|or|i'm|it's|don't|didn't|can't|i've|he's|she's|we're|they're|let's|won't|after|before|every|last|never|always|some|no|up|out)$/;
  return words.filter((w) => FUNCTION.test(w)).length >= 2;
}
