export interface MetricPoint {
  service: string;
  metric: string;
  value: number;
  timestamp: number;
}

export interface SeriesKey {
  service: string;
  metric: string;
}

export interface AnomalyRecord {
  id: string;
  service: string;
  metric: string;
  value: number;
  timestamp: number;
  zScore: number;
  baselineMean: number;
  baselineStdDev: number;
  severity: "warning" | "critical";
}

export interface SeriesStats {
  service: string;
  metric: string;
  count: number;
  mean: number;
  stdDev: number;
  lastValue: number;
  lastTimestamp: number;
}

export function seriesKeyToString(key: SeriesKey): string {
  return `${key.service}::${key.metric}`;
}
