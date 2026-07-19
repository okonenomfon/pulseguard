export interface AppConfig {
  port: number;
  dataFilePath: string;
  webhookUrl: string | null;
  warningThreshold: number;
  criticalThreshold: number;
  minSamplesForDetection: number;
  ingestRateLimitPerMinute: number;
}

function numberFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function loadConfig(): AppConfig {
  return {
    port: numberFromEnv("PORT", 3000),
    dataFilePath: process.env.DATA_FILE_PATH ?? "./data/pulseguard.json",
    webhookUrl: process.env.ALERT_WEBHOOK_URL || null,
    warningThreshold: numberFromEnv("WARNING_Z_THRESHOLD", 2.5),
    criticalThreshold: numberFromEnv("CRITICAL_Z_THRESHOLD", 4),
    minSamplesForDetection: numberFromEnv("MIN_SAMPLES_FOR_DETECTION", 10),
    ingestRateLimitPerMinute: numberFromEnv("INGEST_RATE_LIMIT_PER_MIN", 6000),
  };
}
