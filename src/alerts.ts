import type { AnomalyRecord } from "./types.js";

export class AlertNotifier {
  constructor(private readonly webhookUrl: string | null) {}

  async notify(anomaly: AnomalyRecord): Promise<void> {
    if (!this.webhookUrl) return;

    const payload = {
      text: `[${anomaly.severity.toUpperCase()}] ${anomaly.service}/${anomaly.metric} = ${anomaly.value} ` +
        `(z=${anomaly.zScore.toFixed(2)}, baseline=${anomaly.baselineMean.toFixed(2)} ± ${anomaly.baselineStdDev.toFixed(2)})`,
      anomaly,
    };

    try {
      const res = await fetch(this.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        console.error(`[alerts] webhook responded with ${res.status}`);
      }
    } catch (err) {
      console.error("[alerts] failed to deliver webhook:", (err as Error).message);
    }
  }
}
