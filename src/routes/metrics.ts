import { Router } from "express";
import { z } from "zod";
import type { AnomalyDetector } from "../anomalyDetector.js";
import type { AlertNotifier } from "../alerts.js";
import type { Store } from "../store.js";
import type { MetricPoint } from "../types.js";

const ingestSchema = z.object({
  service: z.string().min(1).max(128),
  metric: z.string().min(1).max(128),
  value: z.number().finite(),
  timestamp: z.number().int().positive().optional(),
});

export function createMetricsRouter(store: Store, detector: AnomalyDetector, notifier: AlertNotifier): Router {
  const router = Router();

  // Ingest a single metric sample, also accepts an array for batch ingest.
  router.post("/ingest", async (req, res) => {
    const bodyIsArray = Array.isArray(req.body);
    const parseResult = bodyIsArray ? z.array(ingestSchema).safeParse(req.body) : ingestSchema.safeParse(req.body);

    if (!parseResult.success) {
      res.status(400).json({ error: "invalid payload", details: parseResult.error.flatten() });
      return;
    }

    const inputs = bodyIsArray ? (parseResult.data as z.infer<typeof ingestSchema>[]) : [parseResult.data as z.infer<typeof ingestSchema>];

    const anomaliesFound = [];
    for (const input of inputs) {
      const point: MetricPoint = { ...input, timestamp: input.timestamp ?? Date.now() };
      await store.appendPoint(point);

      const anomaly = detector.process(point);
      if (anomaly) {
        await store.appendAnomaly(anomaly);
        anomaliesFound.push(anomaly);
        // Fire-and-forget: don't let a slow webhook hold up ingestion.
        void notifier.notify(anomaly);
      }
    }

    res.status(202).json({ accepted: inputs.length, anomalies: anomaliesFound });
  });

  // Recent raw points for a series
  router.get("/:service/:metric", async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 100, 1000);
    const points = await store.recentPoints(req.params.service, req.params.metric, limit);
    res.json({ service: req.params.service, metric: req.params.metric, points });
  });

  // Current baseline stats for every series seen
  router.get("/", async (_req, res) => {
    res.json({ series: detector.getSeriesStats() });
  });

  return router;
}
