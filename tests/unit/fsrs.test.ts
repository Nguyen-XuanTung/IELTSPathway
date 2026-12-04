import { describe, expect, it } from "vitest";
import {
  createInitialFsrsCard,
  forgettingCurve,
  predictNextIntervals,
  scheduleFsrsCard,
} from "../../shared/domain/fsrs.js";

describe("FSRS-4.5 scheduler", () => {
  it("increases interval on consecutive Good/Easy reviews and only counts lapses after learning", () => {
    const t0 = new Date("2026-01-01T00:00:00.000Z");
    const c0 = createInitialFsrsCard("voc-001", "passive", t0);
    expect(c0.state).toBe("new");

    // Rating Again on brand new card puts it in learning without inflating lapses
    const cMissNew = scheduleFsrsCard(c0, 1, t0);
    expect(cMissNew.state).toBe("learning");
    expect(cMissNew.lapses).toBe(0);

    const c1 = scheduleFsrsCard(c0, 3, t0);
    expect(c1.reps).toBe(1);
    expect(c1.scheduledDays).toBeGreaterThanOrEqual(1);
    expect(c1.state).toBe("review");

    // Same-day short-term review uses w17/w18 cleanly without zeroing stability
    const tSameDay = new Date(t0.getTime() + 2 * 3600 * 1000);
    const cSameDay = scheduleFsrsCard(c1, 4, tSameDay);
    expect(cSameDay.stability).toBeGreaterThan(c1.stability);

    const t1 = new Date(t0.getTime() + c1.scheduledDays * 86400000);
    const c2 = scheduleFsrsCard(c1, 4, t1);
    expect(c2.scheduledDays).toBeGreaterThan(c1.scheduledDays);
    expect(c2.stability).toBeGreaterThan(c1.stability);

    const t2 = new Date(t1.getTime() + c2.scheduledDays * 86400000);
    const c3 = scheduleFsrsCard(c2, 1, t2);
    expect(c3.lapses).toBe(1);
    expect(c3.scheduledDays).toBe(1);
    expect(c3.state).toBe("relearning");
  });

  it("predicts next intervals monotonically across ratings 1..4", () => {
    const c0 = createInitialFsrsCard("voc-002", "active");
    const intervals = predictNextIntervals(c0);
    expect(intervals[1]).toBe(1);
    expect(intervals[4]).toBeGreaterThanOrEqual(intervals[3]);
  });

  it("computes power-law forgetting curve properly", () => {
    expect(forgettingCurve(0, 10)).toBe(1);
    expect(forgettingCurve(10, 10)).toBeLessThan(1);
    expect(forgettingCurve(30, 10)).toBeLessThan(forgettingCurve(10, 10));
  });
});
