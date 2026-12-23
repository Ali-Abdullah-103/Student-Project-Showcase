// Consistent JSON errors: { message, errors? } with the right HTTP status.
const mongoose = require("mongoose");

class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

/** Wraps async route handlers so rejected promises reach the error handler. */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Throws 400 unless the id is a valid MongoDB ObjectId. */
function assertObjectId(id, label = "id") {
  if (!mongoose.isValidObjectId(id) || String(new mongoose.Types.ObjectId(id)) !== String(id)) {
    throw new HttpError(400, `Invalid ${label}.`);
  }
}

function notFound(req, res) {
  res.status(404).json({ message: `No API route for ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, ...(err.errors ? { errors: err.errors } : {}) });
  }
  if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Request body must be valid JSON." });
  if (err.type === "entity.too.large") return res.status(413).json({ message: "Request body is too large." });
  if (err instanceof mongoose.Error.CastError) return res.status(400).json({ message: `Invalid ${err.path}.` });
  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    return res.status(422).json({ message: "Please fix the highlighted fields.", errors });
  }
  if (err && err.code === 11000) {
    // Duplicate key: unique title per semester, duplicate review, or duplicate email.
    const key = Object.keys(err.keyPattern || {});
    if (key.includes("titleKey")) {
      return res.status(409).json({ message: "That title already exists in this semester.", errors: { title: "That title already exists in this semester. Choose another title." } });
    }
    if (key.includes("email")) return res.status(409).json({ message: "An account with that email already exists.", errors: { email: "An account with that email already exists." } });
    if (key.includes("reporter")) return res.status(409).json({ message: "You already have an open report on this project." });
    if (key.includes("reviewer")) return res.status(409).json({ message: "You have already reviewed this project." });
    return res.status(409).json({ message: "Duplicate record." });
  }
  if (process.env.NODE_ENV !== "test") console.error(err); // details stay in the server log
  res.status(500).json({ message: "Unexpected server error." });
}

module.exports = { HttpError, asyncHandler, assertObjectId, notFound, errorHandler };
