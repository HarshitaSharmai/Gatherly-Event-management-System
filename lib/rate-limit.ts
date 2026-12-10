import { HttpError } from "./http";

// Tiny in-memory fixed-window limiter. Good enough for a single instance / demo;
// swap for Redis (e.g. Upstash) when running several instances.
const hits = new Map<string, { count: number; reset: number }>();

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

export function rateLimit(key: string, limit: number, windowMs = 60_000) {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  entry.count += 1;
  if (entry.count > limit) throw new HttpError(429, "Too many requests. Please wait a minute and try again.");
}
