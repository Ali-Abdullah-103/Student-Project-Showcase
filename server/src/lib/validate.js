// Server-side validation (ported from Assignment 2's validate_project()).
// Every function returns { clean, errors } where errors maps field -> message.
const {
  CATEGORIES, SEMESTERS, ROLES, TEAM_MIN, TEAM_MAX, TAGS_MAX, SKILLS_MAX,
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

  const { members, error: memberError } = validateMembers(b.members);
  if (memberError) errors.members = memberError;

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

/**
 * Team members may be sent as names ("A, B" or ["A", "B"]) or as objects
 * { name, email?, role?, contribution?, evidence? }. Returns normalised objects.
 */
function validateMembers(input) {
  const raw = Array.isArray(input) ? input : splitList(input);
  const members = raw
    .map((m) => (typeof m === "string" ? { name: m } : m && typeof m === "object" ? m : null))
    .filter(Boolean)
    .map((m) => ({
      name: str(m.name).replace(/\s+/g, " "),
      email: str(m.email).toLowerCase(),
      role: str(m.role),
      contribution: str(m.contribution),
      evidence: str(m.evidence)
    }))
    .filter((m) => m.name || m.email);
  let error = "";
  if (members.length < TEAM_MIN || members.length > TEAM_MAX) {
    error = `Teams must have ${TEAM_MIN}–${TEAM_MAX} members (you entered ${members.length}).`;
  } else if (members.some((m) => m.name.length < 3 || m.name.length > 60 || !NAME_RE.test(m.name))) {
    error = "Use full names with letters only.";
  } else if (new Set(members.map((m) => normalise(m.name))).size !== members.length) {
    error = "The same member is listed twice.";
  } else if (members.some((m) => m.email && (!EMAIL_RE.test(m.email) || m.email.length > 120))) {
    error = "A member's invite email is not valid.";
  } else if (new Set(members.filter((m) => m.email).map((m) => m.email)).size !== members.filter((m) => m.email).length) {
    error = "The same invite email is used twice.";
  } else if (members.some((m) => m.role.length > 40)) {
    error = "Each member's role must be 40 characters or fewer.";
  } else {
    error = members.map(contributionError).find(Boolean) || "";
  }
  return { members, error };
}

function contributionError({ contribution = "", evidence = "" }) {
  if (contribution.length > 300) return "A contribution statement must be 300 characters or fewer.";
  if (evidence && (!isHttpUrl(evidence) || evidence.length > 200)) return "Contribution evidence must be a full http(s) link.";
  return "";
}

/** A member editing their own entry: { role, contribution, evidence }. */
function validateContribution(body) {
  const b = body && typeof body === "object" ? body : {};
  const clean = { role: str(b.role), contribution: str(b.contribution), evidence: str(b.evidence) };
  const errors = {};
  if (clean.role.length > 40) errors.role = "Role must be 40 characters or fewer.";
  if (clean.contribution.length < 10 || clean.contribution.length > 300) errors.contribution = "Describe your contribution in 10–300 characters.";
  if (clean.evidence && (!isHttpUrl(clean.evidence) || clean.evidence.length > 200)) errors.evidence = "Use a full http(s) link (e.g. your commits or pull requests).";
  return { clean, errors };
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

/** Public profile fields. Links must be http(s); the GitHub link must point at github.com. */
function validateProfile(body) {
  const b = body && typeof body === "object" ? body : {};
  const errors = {};
  const headline = str(b.headline).replace(/\s+/g, " ");
  if (headline.length > 80) errors.headline = "Headline must be 80 characters or fewer.";
  const bio = str(b.bio);
  if (bio.length > 500) errors.bio = "Bio must be 500 characters or fewer.";
  const skills = [...new Map(splitList(b.skills).map((s) => [s.toLowerCase(), s])).values()];
  if (skills.length > SKILLS_MAX) errors.skills = `List at most ${SKILLS_MAX} skills.`;
  else if (skills.some((s) => s.length > 25)) errors.skills = "Each skill must be 25 characters or fewer.";
  const l = b.links && typeof b.links === "object" ? b.links : {};
  const links = { github: str(l.github), linkedin: str(l.linkedin), website: str(l.website) };
  if (links.github && (!/^https:\/\/github\.com\/[A-Za-z0-9-]+\/?$/.test(links.github) || links.github.length > 200)) {
    errors.github = "Use your GitHub profile link, e.g. https://github.com/username";
  }
  if (links.linkedin && (!isHttpUrl(links.linkedin) || !/linkedin\.com\//i.test(links.linkedin) || links.linkedin.length > 200)) {
    errors.linkedin = "Use a full LinkedIn link, e.g. https://www.linkedin.com/in/name";
  }
  if (links.website && (!isHttpUrl(links.website) || links.website.length > 200)) errors.website = "Enter a full http(s) URL.";
  if (b.profilePublic !== undefined && typeof b.profilePublic !== "boolean") errors.profilePublic = "profilePublic must be true or false.";
  const profilePublic = b.profilePublic === true;
  if (profilePublic && headline.length < 3) errors.headline = "Add a short headline before making your profile public.";
  return { clean: { headline, bio, skills, links, profilePublic }, errors };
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
  validateProfile,
  validateMembers,
  validateContribution,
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
