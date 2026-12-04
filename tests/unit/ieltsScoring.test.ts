import { describe, expect, it } from "vitest";
import {
  calculateOverallBand,
  calculateSpeakingBand,
  calculateWritingCombinedBand,
  convertAcademicReadingRawToBand,
  roundIeltsBand,
} from "../../shared/domain/ieltsScoring.js";

describe("ieltsScoring", () => {
  it("rounds overall band according to official .25 and .75 IELTS rules", () => {
    expect(roundIeltsBand(6.125)).toBe(6.0);
    expect(roundIeltsBand(6.25)).toBe(6.5);
    expect(roundIeltsBand(6.625)).toBe(6.5);
    expect(roundIeltsBand(6.75)).toBe(7.0);
    expect(
      calculateOverallBand({ listening: 6.5, reading: 6.5, writing: 5.0, speaking: 7.0 }),
    ).toBe(6.5);
  });

  it("weights Writing Task 2 double Task 1", () => {
    // (6.0 + 2 * 7.5) / 3 = 7.0
    expect(calculateWritingCombinedBand(6.0, 7.5)).toBe(7.0);
    // (5.5 + 2 * 6.5) / 3 = 6.166 -> 6.0
    expect(calculateWritingCombinedBand(5.5, 6.5)).toBe(6.0);
    // (6.0 + 2 * 6.5) / 3 = 6.333 -> 6.5
    expect(calculateWritingCombinedBand(6.0, 6.5)).toBe(6.5);
  });

  it("converts Academic Reading raw score accurately", () => {
    expect(convertAcademicReadingRawToBand(40)).toBe(9.0);
    expect(convertAcademicReadingRawToBand(33)).toBe(7.5);
    expect(convertAcademicReadingRawToBand(30)).toBe(7.0);
    expect(convertAcademicReadingRawToBand(23)).toBe(6.0);
    expect(convertAcademicReadingRawToBand(19)).toBe(5.5);
    expect(convertAcademicReadingRawToBand(0)).toBe(0.0);
  });

  it("never fakes pronunciation when null", () => {
    const res = calculateSpeakingBand({
      fluencyCoherence: 6.5,
      lexicalResource: 6.5,
      grammaticalRange: 6.0,
      pronunciation: null,
    });
    expect(res.pronunciationAssessed).toBe(false);
    expect(res.criteriaCount).toBe(3);
    expect(res.band).toBe(6.5);
  });
});
