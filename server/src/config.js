// Central configuration. Secrets come only from environment variables (.env is git-ignored).
const crypto = require("crypto");
require("dotenv").config();

const env = process.env.NODE_ENV || "development";

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret === "replace-with-a-long-random-string") {
  if (env === "production") {
    throw new Error("JWT_SECRET must be set in production.");
  }
  // Development/test fallback: a random secret per process (logins reset on restart).
  jwtSecret = crypto.randomBytes(48).toString("hex");
  if (env !== "test") console.warn("[config] JWT_SECRET not set – using a temporary random secret.");
}

module.exports = {
  env,
  isProd: env === "production",
  isTest: env === "test",
  // alwaysdata gives each Node.js site its own address and port in these variables.
  port: Number(process.env.ALWAYSDATA_HTTPD_PORT || process.env.PORT) || 4000,
  host: process.env.ALWAYSDATA_HTTPD_IP || process.env.IP || undefined,
  // Number of reverse proxies in front of the API, so rate limits see the real client IP.
  // Netlify -> alwaysdata -> Node is 2; a single host proxy is 1.
  trustProxy: Number.isInteger(Number(process.env.TRUST_PROXY)) && process.env.TRUST_PROXY !== "" ? Number(process.env.TRUST_PROXY) : 1,
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/student_showcase",
  jwtSecret,
  tokenTtlSeconds: 60 * 60 * 2, // 2 hours
  clientOrigins: (process.env.CLIENT_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
};
