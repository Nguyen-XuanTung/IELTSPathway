/**
 * Official IELTS band rounding and calculation utilities.
 * Reference: ielts.org/organisations/ielts-for-organisations/test-format/ielts-scoring-in-detail
 */

export function roundIeltsBand(value: number): number {
  const clamped = Math.max(0, Math.min(9, value));
  // IELTS rule: .25 rounds up to .5; .75 rounds up to next whole band.
  // Adding tiny epsilon prevents IEEE-754 underflow (e.g. 6.249999999999999).
  return Math.floor((clamped + 1e-9) * 2 + 0.5) / 2;
}

export function calculateOverallBand(scores: {
  listening: number;
  reading: number;
  writing: number;
  speaking: number;
}): number {
  const mean = (scores.listening + scores.reading + scores.writing + scores.speaking) / 4;
  return roundIeltsBand(mean);
}

/**
 * Academic Reading raw score (0..40) to IELTS band conversion reference.
 * Official note: exact thresholds may vary slightly by test form difficulty.
 */
export function convertAcademicReadingRawToBand(rawCorrect: number): number {
  const score = Math.max(0, Math.min(40, Math.round(rawCorrect)));
  if (score >= 39) return 9.0;
  if (score >= 37) return 8.5;
  if (score >= 35) return 8.0;
  if (score >= 33) return 7.5;
  if (score >= 30) return 7.0;
  if (score >= 27) return 6.5;
  if (score >= 23) return 6.0;
  if (score >= 19) return 5.5;
  if (score >= 15) return 5.0;
  if (score >= 13) return 4.5;
  if (score >= 10) return 4.0;
  if (score >= 8) return 3.5;
  if (score >= 6) return 3.0;
  if (score >= 4) return 2.5;
  if (score >= 2) return 2.0;
  if (score >= 1) return 1.0;
  return 0.0;
}

/**
 * IELTS Writing combined band: Task 2 carries double the weight of Task 1.
 */
export function calculateWritingCombinedBand(task1Band: number, task2Band: number): number {
  const weighted = (task1Band + 2 * task2Band) / 3;
  return roundIeltsBand(weighted);
}

export function calculateCriteriaBand(criteriaScores: number[]): number {
  if (criteriaScores.length === 0) return 0;
  const sum = criteriaScores.reduce((acc, val) => acc + val, 0);
  return roundIeltsBand(sum / criteriaScores.length);
}

export interface SpeakingCriteriaInput {
  fluencyCoherence: number;
  lexicalResource: number;
  grammaticalRange: number;
  pronunciation: number | null;
}

export interface SpeakingBandResult {
  band: number;
  pronunciationAssessed: boolean;
  criteriaCount: 3 | 4;
}

/**
 * Computes Speaking band cleanly without ever inventing Pronunciation from text.
 */
export function calculateSpeakingBand(input: SpeakingCriteriaInput): SpeakingBandResult {
  if (input.pronunciation === null) {
    return {
      band: calculateCriteriaBand([
        input.fluencyCoherence,
        input.lexicalResource,
        input.grammaticalRange,
      ]),
      pronunciationAssessed: false,
      criteriaCount: 3,
    };
  }
  return {
    band: calculateCriteriaBand([
      input.fluencyCoherence,
      input.lexicalResource,
      input.grammaticalRange,
      input.pronunciation,
    ]),
    pronunciationAssessed: true,
    criteriaCount: 4,
  };
}
