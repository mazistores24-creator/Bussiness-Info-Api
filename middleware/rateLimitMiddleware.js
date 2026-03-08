const rateLimit = require("express-rate-limit");
const { ipKeyGenerator } = require("express-rate-limit");

// ── Strict limiter for contact inquiry form ──────────────────
// Prevents spam: max 5 submissions per IP per hour
const inquiryLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req),
  handler: (req, res) => {
    return res.status(429).json({
      success: false,
      message:
        "Too many inquiries submitted from this IP. Please try again after 1 hour.",
    });
  },
});

// ── Auth limiter — prevent brute-force login attacks ─────────
// Max 10 login attempts per IP per 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req),
  handler: (req, res) => {
    return res.status(429).json({
      success: false,
      message: "Too many login attempts. Please try again after 15 minutes.",
    });
  },
});

// ── General API limiter ───────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req),
  message: {
    success: false,
    message: "Too many requests. Please try again after 15 minutes.",
  },
});

module.exports = { inquiryLimiter, authLimiter, apiLimiter };
