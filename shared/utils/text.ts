/**
 * IELTS official word counter: hyphenated compounds count as 1 word,
 * contractions count as 1 word, pure punctuation marks are ignored.
 */
export function countIeltsWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  const tokens = cleaned
    .split(/\s+/)
    .map((token) => token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter((token) => /[\p{L}\p{N}]/u.test(token));
  return tokens.length;
}

export interface DiffToken {
  type: "equal" | "added" | "removed";
  text: string;
}

/**
 * Word-level diff (LCS) for comparing a learner's first draft with a rewrite.
 */
export function diffWords(beforeText: string, afterText: string): DiffToken[] {
  const a = beforeText.trim() ? beforeText.trim().split(/\s+/) : [];
  const b = afterText.trim() ? afterText.trim().split(/\s+/) : [];
  const m = a.length;
  const n = b.length;

  // Guard against extreme size O(m*n) blowup
  if (m * n > 250000) {
    const out: DiffToken[] = [];
    if (beforeText.trim()) out.push({ type: "removed", text: beforeText.trim() });
    if (afterText.trim()) out.push({ type: "added", text: afterText.trim() });
    return out;
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i]![j] = 1 + dp[i + 1]![j + 1]!;
      } else {
        dp[i]![j] = Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
      }
    }
  }

  const raw: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: "equal", text: a[i]! });
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      raw.push({ type: "removed", text: a[i]! });
      i++;
    } else {
      raw.push({ type: "added", text: b[j]! });
      j++;
    }
  }
  while (i < m) {
    raw.push({ type: "removed", text: a[i]! });
    i++;
  }
  while (j < n) {
    raw.push({ type: "added", text: b[j]! });
    j++;
  }

  // Coalesce adjacent tokens of the same type
  const merged: DiffToken[] = [];
  for (const tok of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === tok.type) {
      prev.text = `${prev.text} ${tok.text}`;
    } else {
      merged.push({ ...tok });
    }
  }
  return merged;
}

export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\s+/g, " ")
    .replace(/^[.,;:!?]+|[.,;:!?]+$/g, "");
}
