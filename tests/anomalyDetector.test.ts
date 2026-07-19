import { describe, expect, it } from "vitest";
import { AnomalyDetector } from "../src/anomalyDetector.js";
import type { MetricPoint } from "../src/types.js";

function point(value: number, overrides: Partial<MetricPoint> = {}): MetricPoint {
  return { service: "checkout-api", metric: "error_rate", value, timestamp: Date.now(), ...overrides };
}

describe("AnomalyDetector", () => {
  it("does not flag anomalies before minSamplesForDetection is reached", () => {
    const detector = new AnomalyDetector({ minSamplesForDetection: 5 });
    for (let i = 0; i < 4; i++) {
      const result = detector.process(point(1));
      expect(result).toBeNull();
    }
    // Even a wild spike shouldn't be flagged yet — not enough history.
    const spike = detector.process(point(1000));
    expect(spike).toBeNull();
  });

  it("flags a spike once baseline is established", () => {
    const detector = new AnomalyDetector({ minSamplesForDetection: 10, warningThreshold: 2.5, criticalThreshold: 4 });
    for (let i = 0; i < 10; i++) {
      detector.process(point(1 + (i % 2 === 0 ? 0.1 : -0.1)));
    }
    const anomaly = detector.process(point(50));
    expect(anomaly).not.toBeNull();
    expect(anomaly?.severity).toBe("critical");
  });

  it("keeps separate baselines per service+metric series", () => {
    const detector = new AnomalyDetector({ minSamplesForDetection: 5 });
    for (let i = 0; i < 5; i++) {
      detector.process(point(1, { service: "svc-a" }));
      detector.process(point(1000, { service: "svc-b" })); // svc-b just runs "hot"
    }
    // A value of 1000 is totally normal for svc-b's own baseline.
    const result = detector.process(point(1005, { service: "svc-b" }));
    expect(result).toBeNull();
  });

  it("does not flag values within normal variance", () => {
    const detector = new AnomalyDetector({ minSamplesForDetection: 5 });
    const stableValues = [10, 11, 9, 10, 11, 9, 10, 10, 11, 9, 10];
    let lastResult = null;
    for (const v of stableValues) {
      lastResult = detector.process(point(v));
    }
    expect(lastResult).toBeNull();
  });

  it("classifies severity based on threshold configuration", () => {
    const detector = new AnomalyDetector({ minSamplesForDetection: 5, warningThreshold: 2, criticalThreshold: 1_000_000 });
    for (let i = 0; i < 5; i++) detector.process(point(10 + (i % 2 === 0 ? 0.2 : -0.2)));
    const anomaly = detector.process(point(50));
    expect(anomaly?.severity).toBe("warning"); // z clears warningThreshold but critical is set unreachably high
  });

  it("exposes current per-series baseline stats", () => {
    const detector = new AnomalyDetector({ minSamplesForDetection: 3 });
    detector.process(point(10));
    detector.process(point(20));
    const stats = detector.getSeriesStats();
    expect(stats).toHaveLength(1);
    expect(stats[0].service).toBe("checkout-api");
    expect(stats[0].count).toBe(2);
  });
});
