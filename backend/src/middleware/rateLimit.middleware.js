import rateLimit from 'express-rate-limit';

function buildLimiter({ windowMs, max, detail }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        detail,
        error_code: 'RATE_LIMITED',
        status: 429,
      });
    },
  });
}

export const apiRateLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  detail: 'Too many requests from this IP. Please try again later.',
});

export const authRateLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  detail: 'Too many authentication attempts. Please wait before retrying.',
});
