import { describe, expect, it } from "vitest";
import { RunningStats } from "../src/stats.js";

describe("RunningStats", () => {
  it("computes mean and stddev matching a naive batch calculation", () => {
    const values = [10, 12, 9, 11, 10, 13, 8, 12, 11, 10];
    const stats = new RunningStats();
    for (const v of values) stats.update(v);

    const naiveMean = values.reduce((a, b) => a + b, 0) / values.length;
    const naiveVariance = values.reduce((a, b) => a + (b - naiveMean) ** 2, 0) / values.length;

    expect(stats.mean).toBeCloseTo(naiveMean, 10);
    expect(stats.variance).toBeCloseTo(naiveVariance, 10);
  });

  it("returns zScore of 0 with fewer than 2 samples", () => {
    const stats = new RunningStats();
    expect(stats.zScore(100)).toBe(0);
    stats.update(5);
    expect(stats.zScore(100)).toBe(0);
  });

  it("flags a value far from the mean with a large zScore", () => {
    const stats = new RunningStats();
    for (const v of [10, 10, 11, 9, 10, 10, 9, 11, 10, 10]) stats.update(v);
    const z = stats.zScore(500);
    expect(Math.abs(z)).toBeGreaterThan(10);
  });

  it("rejects an invalid ewmaAlpha", () => {
    expect(() => new RunningStats(0)).toThrow(RangeError);
    expect(() => new RunningStats(1.5)).toThrow(RangeError);
  });

  it("tracks an exponentially weighted moving average", () => {
    const stats = new RunningStats(0.5);
    stats.update(10);
    expect(stats.exponentialMovingAverage).toBe(10);
    stats.update(20);
    // 0.5 * 20 + 0.5 * 10 = 15
    expect(stats.exponentialMovingAverage).toBe(15);
  });
});
