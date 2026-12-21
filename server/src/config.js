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
  port: Number(process.env.PORT) || 4000,
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/student_showcase",
  jwtSecret,
  tokenTtlSeconds: 60 * 60 * 2, // 2 hours
  clientOrigins: (process.env.CLIENT_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
};
