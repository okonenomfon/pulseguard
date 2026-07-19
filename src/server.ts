import express, { type Express } from "express";
import { AlertNotifier } from "./alerts.js";
import { AnomalyDetector } from "./anomalyDetector.js";
import type { AppConfig } from "./config.js";
import { rateLimiter } from "./middleware/rateLimiter.js";
import { createAnomaliesRouter } from "./routes/anomalies.js";
import { createHealthRouter } from "./routes/health.js";
import { createMetricsRouter } from "./routes/metrics.js";
import type { Store } from "./store.js";

export function createApp(config: AppConfig, store: Store): Express {
  const detector = new AnomalyDetector({
    warningThreshold: config.warningThreshold,
    criticalThreshold: config.criticalThreshold,
    minSamplesForDetection: config.minSamplesForDetection,
  });
  const notifier = new AlertNotifier(config.webhookUrl);

  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.use(rateLimiter(config.ingestRateLimitPerMinute));

  app.use("/health", createHealthRouter());
  app.use("/metrics", createMetricsRouter(store, detector, notifier));
  app.use("/anomalies", createAnomaliesRouter(store));

  app.use((_req, res) => {
    res.status(404).json({ error: "not found" });
  });

  return app;
}
