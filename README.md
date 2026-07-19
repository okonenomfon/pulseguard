# PulseGuard

A lightweight metrics ingestion and anomaly-detection service, written in TypeScript.

Point it at any numeric time series (error rates, latency, CPU %, queue depth,
whatever) and it learns each series' normal behavior on the fly, flags points
that deviate significantly, and fires a webhook when something looks wrong —
without needing to stand up Prometheus, Grafana, or a full observability stack
for a small project.

## Why

Most "add monitoring to my side project" advice is either "just use Datadog"
(overkill, costs money) or "eyeball a dashboard" (nobody actually does this).
PulseGuard is the middle ground: a single small service you can deploy
anywhere that watches your metrics and pings you when they misbehave.

## How detection works

Each `(service, metric)` pair gets its own running baseline, computed with
[Welford's online algorithm](https://en.wikipedia.org/wiki/Algorithms_for_calculating_variance#Welford's_online_algorithm)
so it updates in O(1) time/memory per point instead of storing the whole
history to recompute mean/variance. A new point is scored by how many
standard deviations it is from that baseline (z-score) *before* the point
itself is folded into the baseline — otherwise a single spike could drag the
baseline toward itself and mask its own anomaly.

- `|z| ≥ WARNING_Z_THRESHOLD` → warning
- `|z| ≥ CRITICAL_Z_THRESHOLD` → critical
- A series needs `MIN_SAMPLES_FOR_DETECTION` points before it's trusted
  enough to flag anything, so a service's first few startup metrics don't
  trigger false alarms.

This is intentionally simple statistics rather than a heavier ML model —
for operational alerting, an approach you can explain in one sentence and
debug at 3am beats a black box.

## API

| Method | Route                       | Description                              |
|--------|------------------------------|-------------------------------------------|
| POST   | `/metrics/ingest`             | Ingest one point or an array of points    |
| GET    | `/metrics/:service/:metric`   | Recent raw points for a series            |
| GET    | `/metrics`                    | Current baseline stats for every series   |
| GET    | `/anomalies?service=&severity=&limit=` | Recent detected anomalies        |
| GET    | `/health`                     | Liveness check                            |


Batch ingest is also supported — POST an array instead of a single object.

## Running it

```bash
npm install
cp .env.example .env
npm run dev  
```

Or with Docker:

```bash
docker compose up --build
```

Data persists to a JSON file (path configurable via `DATA_FILE_PATH`), so a
restart doesn't lose your history. Writes are debounced in memory so a burst
of ingests doesn't turn into a burst of disk I/O.

## Testing

```bash
npm test
```

Unit tests cover the statistics engine (verified against a naive batch
mean/variance calculation) and the detector's decision logic (baseline
warm-up, per-series isolation, severity thresholds).

## Project layout

```
src/
  stats.ts             Welford's algorithm + EWMA — the statistical core
  anomalyDetector.ts   Per-series baselines, decides warning/critical
  alerts.ts            Webhook delivery, fire-and-forget so it never blocks ingestion
  store.ts             Storage abstraction (Store interface + a file-backed impl)
  config.ts            Env-based configuration
  server.ts            Express app wiring
  routes/              HTTP route handlers
  middleware/          Rate limiting
tests/                 Vitest unit tests
```

## Design notes / things I'd change for production

- **Storage**: ships with a JSON-file store so it runs anywhere with zero
  external dependencies. The `Store` interface is the seam for swapping in
  Postgres or TimescaleDB for real production volume — nothing above that
  layer would need to change.
- **Rate limiting**: in-memory, per-instance. Fine for a single node; would
  move to a Redis-backed limiter before running this horizontally scaled.
- **Alerting**: currently a single webhook URL. Real usage would want
  per-service routing, alert deduplication/suppression windows, and
  escalation policies.
