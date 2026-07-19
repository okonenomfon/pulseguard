import { randomUUID } from "node:crypto";
import { RunningStats } from "./stats.js";
import { seriesKeyToString, type AnomalyRecord, type MetricPoint, type SeriesStats } from "./types.js";

export interface DetectorConfig {
  warningThreshold: number;
  criticalThreshold: number;
  minSamplesForDetection: number;
}

export const DEFAULT_DETECTOR_CONFIG: DetectorConfig = {
  warningThreshold: 2.5,
  criticalThreshold: 4,
  minSamplesForDetection: 10,
};

export class AnomalyDetector {
  private readonly series = new Map<string, RunningStats>();
  private readonly config: DetectorConfig;

  constructor(config: Partial<DetectorConfig> = {}) {
    this.config = { ...DEFAULT_DETECTOR_CONFIG, ...config };
  }

  process(point: MetricPoint): AnomalyRecord | null {
    const key = seriesKeyToString(point);
    let stats = this.series.get(key);
    if (!stats) {
      stats = new RunningStats();
      this.series.set(key, stats);
    }

    const hasEnoughHistory = stats.count >= this.config.minSamplesForDetection;
    const z = stats.zScore(point.value);
    const baselineMean = stats.mean;
    const baselineStdDev = stats.stdDev;

    stats.update(point.value);

    if (!hasEnoughHistory) return null;

    const absZ = Math.abs(z);
    if (absZ < this.config.warningThreshold) return null;

    const anomaly: AnomalyRecord = {
      id: randomUUID(),
      service: point.service,
      metric: point.metric,
      value: point.value,
      timestamp: point.timestamp,
      zScore: z,
      baselineMean,
      baselineStdDev,
      severity: absZ >= this.config.criticalThreshold ? "critical" : "warning",
    };
    return anomaly;
  }

  getSeriesStats(): SeriesStats[] {
    const result: SeriesStats[] = [];
    for (const [key, stats] of this.series.entries()) {
      const [service, metric] = key.split("::");
      result.push({
        service,
        metric,
        count: stats.count,
        mean: stats.mean,
        stdDev: stats.stdDev,
        lastValue: stats.exponentialMovingAverage ?? 0,
        lastTimestamp: Date.now(),
      });
    }
    return result;
  }
}
