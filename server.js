const dotenv = require("dotenv");
dotenv.config(); // ✅ MUST be first — before any other imports

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const { ipKeyGenerator } = require("express-rate-limit");
const mongoSanitize = require("express-mongo-sanitize");
const xss = require("xss-clean");
const compression = require("compression");
const path = require("path");

const connectDB = require("./config/db");
const logger = require("./config/logger");
const morganMiddleware = require("./middleware/morganLogger");
const { errorHandler, notFound } = require("./middleware/errorMiddleware");

// ── Route Imports ─────────────────────────────────────────────
const authRoutes = require("./routes/authRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const companyProfileRoutes = require("./routes/companyProfileRoutes");
const contactInquiryRoutes = require("./routes/contactInquiryRoutes");

// ── Connect DB ────────────────────────────────────────────────
connectDB();

const app = express();

// ─────────────────────────────────────────────────────────────
// 1. HELMET — Security headers (first, always)
// ─────────────────────────────────────────────────────────────
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: [],
      },
    },
    crossOriginEmbedderPolicy: false,
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
  }),
);

// ─────────────────────────────────────────────────────────────
// 2. CORS
// ─────────────────────────────────────────────────────────────
const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(",").map((o) => o.trim())
  : ["http://localhost:3000"];

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (Postman, mobile apps, curl)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn(`🚫 CORS blocked origin: ${origin}`);
      callback(new Error(`CORS policy: Origin ${origin} is not allowed`));
    }
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  exposedHeaders: ["X-Total-Count"],
  credentials: true,
  optionsSuccessStatus: 200,
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

// ─────────────────────────────────────────────────────────────
// 3. RATE LIMITING
// ─────────────────────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "production" ? 100 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req),
  message: {
    success: false,
    message:
      "Too many requests from this IP. Please try again after 15 minutes.",
  },
});

app.use("/api", globalLimiter);

// ─────────────────────────────────────────────────────────────
// 4. BODY PARSING ← MUST come before mongoSanitize and xss
// ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));

// ─────────────────────────────────────────────────────────────
// 5. SANITIZATION ← AFTER body parsing so req.body exists
// ─────────────────────────────────────────────────────────────

// NoSQL injection prevention
app.use(
  mongoSanitize({
    replaceWith: "_",
    onSanitize: ({ req, key }) => {
      logger.warn(
        `⚠️  NoSQL injection attempt blocked. Key: ${key} | IP: ${req.ip}`,
      );
    },
  }),
);

// XSS — strip malicious HTML/JS from request body
app.use(xss());

// ─────────────────────────────────────────────────────────────
// 6. COMPRESSION
// ─────────────────────────────────────────────────────────────
app.use(compression());

// ─────────────────────────────────────────────────────────────
// 7. LOGGING
// ─────────────────────────────────────────────────────────────
app.use(morganMiddleware);

// ─────────────────────────────────────────────────────────────
// 8. STATIC FILES
// ─────────────────────────────────────────────────────────────
app.use("/uploads", express.static(path.join(__dirname, "public/uploads")));

// ─────────────────────────────────────────────────────────────
// 9. HEALTH CHECK
// ─────────────────────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Business Info API is running",
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptime: `${Math.floor(process.uptime())} seconds`,
    memory: process.memoryUsage(),
  });
});

// ─────────────────────────────────────────────────────────────
// 10. API ROUTES
// ─────────────────────────────────────────────────────────────
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/services", serviceRoutes);
app.use("/api/v1/company-profile", companyProfileRoutes);
app.use("/api/v1/inquiries", contactInquiryRoutes);

// ─────────────────────────────────────────────────────────────
// 11. ERROR HANDLING ← Always last
// ─────────────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ─────────────────────────────────────────────────────────────
// 12. START SERVER
// ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  logger.info(
    `🚀 Server running in ${process.env.NODE_ENV} mode on port ${PORT}`,
  );
});

process.on("unhandledRejection", (err) => {
  logger.error(`❌ Unhandled Rejection: ${err.message}`);
  server.close(() => process.exit(1));
});

process.on("uncaughtException", (err) => {
  logger.error(`❌ Uncaught Exception: ${err.message}`);
  process.exit(1);
});

process.on("SIGTERM", () => {
  logger.info("👋 SIGTERM received. Shutting down gracefully...");
  server.close(() => {
    logger.info("✅ Process terminated.");
  });
});

module.exports = app;
