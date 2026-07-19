import { Router } from "express";
import type { Store } from "../store.js";

export function createAnomaliesRouter(store: Store): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 500);
    const service = typeof req.query.service === "string" ? req.query.service : undefined;
    const severity = typeof req.query.severity === "string" ? req.query.severity : undefined;

    const anomalies = await store.listAnomalies({ service, severity, limit });
    res.json({ anomalies });
  });

  return router;
}
