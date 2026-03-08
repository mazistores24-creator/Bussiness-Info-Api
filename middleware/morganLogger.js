const morgan = require("morgan");
const logger = require("../config/logger");

// Pipe morgan HTTP logs into winston
const stream = {
  write: (message) => logger.http(message.trim()),
};

// Dev: colorized short output
// Production: combined Apache-style log
const morganMiddleware = morgan(
  process.env.NODE_ENV === "production" ? "combined" : "dev",
  { stream },
);

module.exports = morganMiddleware;
