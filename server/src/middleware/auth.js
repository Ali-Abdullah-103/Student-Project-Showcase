// Authentication (JWT in an HttpOnly cookie) and role/ownership checks.
const jwt = require("jsonwebtoken");
const config = require("../config");
const User = require("../models/User");
const { HttpError } = require("./errors");

const COOKIE = "sps_token";

function cookieOptions() {
  return {
    httpOnly: true, // not readable from JavaScript (limits XSS token theft)
    sameSite: "strict", // not sent on cross-site requests (CSRF defence)
    secure: config.isProd,
    path: "/",
    maxAge: config.tokenTtlSeconds * 1000
  };
}

function issueToken(res, user) {
  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, config.jwtSecret, {
    expiresIn: config.tokenTtlSeconds,
    algorithm: "HS256"
  });
  res.cookie(COOKIE, token, cookieOptions());
}

function clearToken(res) {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE, opts);
}

/** Attaches req.user when a valid token is present; never fails the request by itself. */
async function loadUser(req, res, next) {
  req.user = null;
  const token = req.cookies && req.cookies[COOKIE];
  if (!token) return next();
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
    // Role is read from the database, not the token, so role changes apply immediately.
    req.user = await User.findById(payload.sub);
  } catch {
    clearToken(res); // expired or tampered token
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return next(new HttpError(401, "Please log in to continue."));
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new HttpError(401, "Please log in to continue."));
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, `This action needs one of these roles: ${roles.join(", ")}.`));
    }
    next();
  };
}

/** Owner or admin may change a document. */
function canModify(user, ownerId) {
  return Boolean(user) && (user.role === "admin" || String(ownerId) === String(user._id));
}

/**
 * Extra CSRF defence on top of SameSite=Strict: state-changing requests that carry an
 * Origin header must come from this site or a configured client origin.
 */
function checkOrigin(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("origin");
  if (!origin) return next(); // same-origin form posts from older browsers / API tools
  let host;
  try {
    host = new URL(origin).host;
  } catch {
    return next(new HttpError(403, "Request origin not allowed."));
  }
  const allowed = host === req.get("host") || config.clientOrigins.some((o) => o === origin);
  if (!allowed) return next(new HttpError(403, "Request origin not allowed."));
  next();
}

module.exports = { COOKIE, issueToken, clearToken, loadUser, requireAuth, requireRole, canModify, checkOrigin };
