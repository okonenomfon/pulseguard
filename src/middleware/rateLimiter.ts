import type { NextFunction, Request, Response } from "express";

export function rateLimiter(maxRequestsPerWindow: number, windowMs = 60_000) {
  const hits = new Map<string, { count: number; windowStart: number }>();

  return function limit(req: Request, res: Response, next: NextFunction): void {
    const key = req.ip ?? "unknown";
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || now - entry.windowStart >= windowMs) {
      hits.set(key, { count: 1, windowStart: now });
      next();
      return;
    }

    if (entry.count >= maxRequestsPerWindow) {
      res.status(429).json({ error: "rate limit exceeded, slow down" });
      return;
    }

    entry.count += 1;
    next();
  };
}
