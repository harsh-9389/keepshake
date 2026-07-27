/**
 * Minimal in-memory per-IP rate limiter.
 *
 * No external dependency, no distributed store — this app runs as a single
 * Node process, so an in-memory map is enough. It resets on redeploy/restart,
 * which is a fine trade-off at this scale (it exists to stop casual abuse
 * and runaway quota usage, not to be bulletproof).
 *
 * Requires `app.set('trust proxy', 1)` on hosts behind a reverse proxy
 * (Render, etc.) so req.ip reflects the real client IP.
 */
function rateLimit({ windowMs, max, message }) {
  const hits = new Map(); // ip -> { count, resetAt }

  // Periodically sweep stale entries so this doesn't grow unbounded.
  const sweepInterval = setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(ip);
    }
  }, Math.max(windowMs, 60_000));
  sweepInterval.unref(); // don't keep the process alive just for this

  return function rateLimitMiddleware(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();

    let entry = hits.get(ip);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(ip, entry);
    }
    entry.count += 1;

    if (entry.count > max) {
      const retryAfterSeconds = Math.ceil((entry.resetAt - now) / 1000);
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: message || 'Too many requests — please slow down and try again shortly.',
        retryAfterSeconds
      });
    }

    next();
  };
}

module.exports = { rateLimit };
