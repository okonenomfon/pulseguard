import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { AnomalyRecord, MetricPoint } from "./types.js";

export interface Store {
  appendPoint(point: MetricPoint): Promise<void>;
  recentPoints(service: string, metric: string, limit: number): Promise<MetricPoint[]>;
  appendAnomaly(anomaly: AnomalyRecord): Promise<void>;
  listAnomalies(filter: { service?: string; severity?: string; limit: number }): Promise<AnomalyRecord[]>;
}

interface FileStoreShape {
  points: MetricPoint[];
  anomalies: AnomalyRecord[];
}

const MAX_POINTS_PER_SERIES_KEPT = 500;

export class FileStore implements Store {
  private data: FileStoreShape = { points: [], anomalies: [] };
  private loaded = false;
  private dirty = false;
  private flushTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly filePath: string,
    private readonly flushIntervalMs = 250,
  ) {}

  async init(): Promise<void> {
    if (this.loaded) return;
    try {
      const raw = await readFile(this.filePath, "utf-8");
      this.data = JSON.parse(raw) as FileStoreShape;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
      this.data = { points: [], anomalies: [] };
    }
    this.loaded = true;
  }

  private scheduleFlush(): void {
    this.dirty = true;
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.flush();
    }, this.flushIntervalMs);
  }

  private async flush(): Promise<void> {
    if (!this.dirty) return;
    this.dirty = false;
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, JSON.stringify(this.data), "utf-8");
  }

  /* Force a synchronous flush and used on graceful shutdown. */
  async flushNow(): Promise<void> {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.dirty = true;
    await this.flush();
  }

  async appendPoint(point: MetricPoint): Promise<void> {
    this.data.points.push(point);
    // Cap unbounded growth, keep only the most recent N points per series
    const sameSeries = this.data.points.filter((p) => p.service === point.service && p.metric === point.metric);
    if (sameSeries.length > MAX_POINTS_PER_SERIES_KEPT) {
      const toDrop = sameSeries.length - MAX_POINTS_PER_SERIES_KEPT;
      let dropped = 0;
      this.data.points = this.data.points.filter((p) => {
        if (dropped < toDrop && p.service === point.service && p.metric === point.metric) {
          dropped += 1;
          return false;
        }
        return true;
      });
    }
    this.scheduleFlush();
  }

  async recentPoints(service: string, metric: string, limit: number): Promise<MetricPoint[]> {
    return this.data.points
      .filter((p) => p.service === service && p.metric === metric)
      .slice(-limit);
  }

  async appendAnomaly(anomaly: AnomalyRecord): Promise<void> {
    this.data.anomalies.push(anomaly);
    this.scheduleFlush();
  }

  async listAnomalies(filter: { service?: string; severity?: string; limit: number }): Promise<AnomalyRecord[]> {
    let results = this.data.anomalies;
    if (filter.service) results = results.filter((a) => a.service === filter.service);
    if (filter.severity) results = results.filter((a) => a.severity === filter.severity);
    return results.slice(-filter.limit).reverse();
  }
}
