// Server-side validation (ported from Assignment 2's validate_project()).
// Every function returns { clean, errors } where errors maps field -> message.
const {
  CATEGORIES, SEMESTERS, ROLES, TEAM_MIN, TEAM_MAX, TAGS_MAX,
  STATUS_TRANSITIONS, STATUS_NEEDS_REASON, REPORT_REASONS
} = require("./constants");

const str = (v) => (typeof v === "string" ? v.trim() : "");

function normalise(s) {
  return String(s).trim().toLowerCase().replace(/\s+/g, " ");
}

/** Accepts an array or a comma-separated string; returns trimmed non-empty strings. */
function splitList(v) {
  const items = Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [];
  return items.filter((i) => typeof i === "string").map((i) => i.trim()).filter(Boolean);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_RE = /^[\p{L}][\p{L} .'-]*$/u; // letters in any language (fixes A2's ASCII-only rule)
const COURSE_RE = /^[A-Z]{2,4}-?[0-9]{3}$/;
const REPO_RE = /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/?$/;

function isHttpUrl(v) {
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function validateProject(body) {
  const errors = {};
  const b = body && typeof body === "object" ? body : {};

  const title = str(b.title).replace(/\s+/g, " ");
  if (!title) errors.title = "Title is required.";
  else if (title.length < 4 || title.length > 60) errors.title = "Title must be 4–60 characters.";

  const category = str(b.category);
  if (!CATEGORIES.includes(category)) errors.category = "Choose a valid category.";

  const semester = str(b.semester);
  if (!SEMESTERS.includes(semester)) errors.semester = "Choose a valid semester.";

  const course = str(b.course).toUpperCase();
  if (!COURSE_RE.test(course)) errors.course = "Course code must look like CS344 or SE-312.";

  const summary = str(b.summary);
  if (summary.length < 20 || summary.length > 240) errors.summary = "Summary must be 20–240 characters.";

  const tags = [...new Map(splitList(b.tags).map((t) => [t.toLowerCase(), t])).values()];
  if (tags.length < 1 || tags.length > TAGS_MAX) errors.tags = `Provide 1–${TAGS_MAX} technologies.`;
  else if (tags.some((t) => t.length > 20)) errors.tags = "Each tag must be 20 characters or fewer.";

  const members = splitList(b.members);
  if (members.length < TEAM_MIN || members.length > TEAM_MAX) {
    errors.members = `Teams must have ${TEAM_MIN}–${TEAM_MAX} members (you entered ${members.length}).`;
  } else if (members.some((n) => n.length < 3 || n.length > 60 || !NAME_RE.test(n))) {
    errors.members = "Use full names with letters only, separated by commas.";
  } else if (new Set(members.map(normalise)).size !== members.length) {
    errors.members = "The same member is listed twice.";
  }

  const email = str(b.email).toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 120) errors.email = "Enter a valid email address.";

  const repo = str(b.repo);
  if (repo && (!REPO_RE.test(repo) || repo.length > 200)) errors.repo = "Use a GitHub link like https://github.com/user/repo";

  const demo = str(b.demo);
  if (demo && (!isHttpUrl(demo) || demo.length > 200)) errors.demo = "Enter a full http(s) URL.";

  return {
    clean: { title, category, semester, course, summary, tags, members, email, repo, demo },
    errors
  };
}

function validateRegister(body) {
  const b = body && typeof body === "object" ? body : {};
  const errors = {};
  const name = str(b.name).replace(/\s+/g, " ");
  if (name.length < 3 || name.length > 60 || !NAME_RE.test(name)) errors.name = "Enter your full name (letters only, 3–60 characters).";
  const email = str(b.email).toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 120) errors.email = "Enter a valid email address.";
  const password = typeof b.password === "string" ? b.password : "";
  if (password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    errors.password = "Password must be 8–72 characters and include a letter and a number.";
  }
  return { clean: { name, email, password }, errors };
}

function validateReview(body) {
  const b = body && typeof body === "object" ? body : {};
  const errors = {};
  const rating = Number(b.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = "Rating must be a whole number from 1 to 5.";
  const comment = str(b.comment);
  if (comment.length < 10 || comment.length > 500) errors.comment = "Feedback must be 10–500 characters.";
  return { clean: { rating, comment }, errors };
}

function validateRole(body) {
  const role = str(body && body.role);
  return ROLES.includes(role) ? { clean: { role }, errors: {} } : { clean: {}, errors: { role: `Role must be one of: ${ROLES.join(", ")}.` } };
}

/** Moderator decision: { status, note }. `current` is the project's status now. */
function validateStatusChange(body, current) {
  const b = body && typeof body === "object" ? body : {};
  const status = str(b.status);
  const note = str(b.note);
  const errors = {};
  const allowed = STATUS_TRANSITIONS[current] || [];
  if (!allowed.includes(status)) {
    errors.status = allowed.length
      ? `A ${current} project can only be moved to: ${allowed.join(", ")}.`
      : `A ${current} project cannot be changed by a moderator.`;
  }
  if (STATUS_NEEDS_REASON.includes(status) && note.length < 10) errors.note = "Give the team a reason (at least 10 characters).";
  if (note.length > 300) errors.note = "Keep the note under 300 characters.";
  return { clean: { status, note }, errors };
}

function validateReport(body) {
  const b = body && typeof body === "object" ? body : {};
  const errors = {};
  const reason = str(b.reason);
  if (!REPORT_REASONS.includes(reason)) errors.reason = "Choose a reason for the report.";
  const details = str(b.details);
  if (details.length > 500) errors.details = "Details must be 500 characters or fewer.";
  if (reason === "Other" && details.length < 10) errors.details = "Describe the problem (at least 10 characters).";
  return { clean: { reason, details }, errors };
}

function validateReportDecision(body) {
  const b = body && typeof body === "object" ? body : {};
  const errors = {};
  const status = str(b.status);
  if (!["resolved", "dismissed"].includes(status)) errors.status = "Status must be resolved or dismissed.";
  const resolution = str(b.resolution);
  if (resolution.length < 5 || resolution.length > 300) errors.resolution = "Add a short note (5–300 characters).";
  const hideProject = b.hideProject === true;
  if (hideProject && status !== "resolved") errors.hideProject = "Only a resolved report can hide the project.";
  return { clean: { status, resolution, hideProject }, errors };
}

/** Escape user text before using it inside a RegExp (prevents ReDoS/regex injection). */
function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = {
  validateProject,
  validateRegister,
  validateReview,
  validateRole,
  validateStatusChange,
  validateReport,
  validateReportDecision,
  normalise,
  splitList,
  escapeRegex,
  isHttpUrl,
  NAME_RE,
  EMAIL_RE
};
