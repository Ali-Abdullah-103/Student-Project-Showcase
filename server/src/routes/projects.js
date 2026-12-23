const express = require("express");
const Project = require("../models/Project");
const Review = require("../models/Review");
const Report = require("../models/Report");
const { validateProject, validateReview, validateStatusChange, validateReport, escapeRegex, normalise } = require("../lib/validate");
const { CATEGORIES, SEMESTERS, PROJECT_STATUSES, MODERATOR_ROLES } = require("../lib/constants");
const { projectToClient, reviewToClient } = require("../lib/serialize");
const { isModerator, isOwner, isTeamMember, canEditProject, canDeleteProject, canViewProject } = require("../lib/access");
const { requireAuth, requireRole } = require("../middleware/auth");
const { HttpError, asyncHandler, assertObjectId } = require("../middleware/errors");

const router = express.Router();

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  likes: { likes: -1, createdAt: -1 },
  rating: { ratingAvg: -1, ratingCount: -1, createdAt: -1 },
  title: { titleKey: 1 }
};

/**
 * Which projects this request may list at all (before search filters):
 *  - mine=true  -> projects the user owns, in any status
 *  - status=... -> moderators may list any status ("any" = all)
 *  - otherwise  -> only approved (public) projects
 */
function visibilityFilter(query, user) {
  if (query.mine === "true") {
    if (!user) throw new HttpError(401, "Please log in to see your projects.");
    return { owner: user._id };
  }
  if (typeof query.status === "string" && query.status !== "approved") {
    if (!isModerator(user)) throw new HttpError(403, "Only moderators can list unpublished projects.");
    if (query.status === "any") return {};
    if (!PROJECT_STATUSES.includes(query.status)) throw new HttpError(400, `status must be one of: any, ${PROJECT_STATUSES.join(", ")}.`);
    return { status: query.status };
  }
  return { status: "approved" };
}

/** Builds a MongoDB filter from query-string parameters. */
function buildFilter(query) {
  const filter = {};
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  if (q) {
    // Every word must appear in at least one searchable field (same behaviour as A1/A2).
    filter.$and = normalise(q)
      .split(" ")
      .map((word) => {
        const re = new RegExp(escapeRegex(word), "i");
        return { $or: [{ title: re }, { summary: re }, { course: re }, { tags: re }, { members: re }] };
      });
  }
  if (typeof query.category === "string" && CATEGORIES.includes(query.category)) filter.category = query.category;
  if (typeof query.semester === "string" && SEMESTERS.includes(query.semester)) filter.semester = query.semester;
  if (typeof query.tag === "string" && query.tag.trim()) {
    filter.tags = new RegExp(`^${escapeRegex(query.tag.trim().slice(0, 20))}$`, "i");
  }
  if (query.featured === "true") {
    filter.repo = { $ne: "" };
    filter.demo = { $ne: "" };
  }
  return filter;
}

/** Loads a project the current user may see. Hidden/pending projects look like 404 to everyone else. */
async function findVisibleProject(id, user, { withHistory = false } = {}) {
  assertObjectId(id, "project id");
  let query = Project.findById(id).select("+likedBy").populate("owner", "name");
  if (withHistory) query = query.populate("history.by", "name");
  const project = await query;
  if (!project || !canViewProject(user, project)) throw new HttpError(404, "Project not found.");
  return project;
}

function requireApproved(project, action) {
  if (project.status !== "approved") throw new HttpError(409, `Only published (approved) projects can be ${action}.`);
}

// GET /api/projects?q=&category=&semester=&tag=&featured=true&mine=true&status=&sort=newest|likes|rating|title
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const visible = visibilityFilter(req.query, req.user);
    const filter = { ...visible, ...buildFilter(req.query) };
    const sort = SORTS[req.query.sort] || SORTS.newest;
    const [docs, total] = await Promise.all([
      Project.find(filter).select("+likedBy").sort(sort).collation({ locale: "en" }).populate("owner", "name").limit(200),
      Project.countDocuments(visible)
    ]);
    res.json({ data: docs.map((p) => projectToClient(p, req.user)), count: docs.length, total });
  })
);

// GET /api/projects/:id  (includes reviews; the team and moderators also get the audit history)
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const project = await findVisibleProject(req.params.id, req.user, { withHistory: true });
    const reviews = await Review.find({ project: project._id }).sort({ createdAt: -1 }).populate("reviewer", "name");
    res.json({
      data: { ...projectToClient(project, req.user, { withHistory: true }), reviews: reviews.map((r) => reviewToClient(r, req.user)) }
    });
  })
);

// POST /api/projects – students and admins submit projects. Student submissions wait for moderation.
router.post(
  "/",
  requireRole("student", "admin"),
  asyncHandler(async (req, res) => {
    const { clean, errors } = validateProject(req.body);
    if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);
    const project = new Project({ ...clean, owner: req.user._id });
    const autoApprove = MODERATOR_ROLES.includes(req.user.role);
    project.status = autoApprove ? "approved" : "pending";
    project.log("submitted", req.user._id, { to: project.status, note: autoApprove ? "Added by an admin (published directly)." : "" });
    await project.save();
    await project.populate("owner", "name");
    res.status(201).location(`/api/projects/${project._id}`).json({ data: projectToClient(project, req.user) });
  })
);

// PUT /api/projects/:id – owner, accepted team members or admin. Editing a rejected project resubmits it.
router.put(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await findVisibleProject(req.params.id, req.user);
    if (!canEditProject(req.user, project)) throw new HttpError(403, "You can only edit your own projects.");
    const { clean, errors } = validateProject(req.body);
    if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);
    project.set(clean);
    if (project.status === "rejected" && req.user.role !== "admin") {
      project.log("resubmitted", req.user._id, { from: "rejected", to: "pending" });
      project.status = "pending";
    } else {
      project.log("edited", req.user._id);
    }
    await project.save(); // unique index still enforces one title per semester (409 on conflict)
    res.json({ data: projectToClient(project, req.user) });
  })
);

// DELETE /api/projects/:id – owner or admin; also removes its reviews and reports
router.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await findVisibleProject(req.params.id, req.user);
    if (!canDeleteProject(req.user, project)) throw new HttpError(403, "Only the project owner or an admin can delete it.");
    await Promise.all([Review.deleteMany({ project: project._id }), Report.deleteMany({ project: project._id })]);
    await project.deleteOne();
    res.status(204).end();
  })
);

// PATCH /api/projects/:id/status – moderators approve, reject, hide or restore a project
router.patch(
  "/:id/status",
  requireRole(...MODERATOR_ROLES),
  asyncHandler(async (req, res) => {
    const project = await findVisibleProject(req.params.id, req.user);
    const { clean, errors } = validateStatusChange(req.body, project.status);
    if (errors.status) throw new HttpError(409, errors.status, errors);
    if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);
    const from = project.status;
    project.status = clean.status;
    project.moderationNote = clean.status === "approved" ? "" : clean.note;
    project.log(clean.status, req.user._id, { from, to: clean.status, note: clean.note });
    await project.save();
    await project.populate("history.by", "name");
    res.json({ data: projectToClient(project, req.user, { withHistory: true }) });
  })
);

// POST /api/projects/:id/like – toggles the current user's like (one like per account)
router.post(
  "/:id/like",
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await findVisibleProject(req.params.id, req.user);
    requireApproved(project, "liked");
    const uid = req.user._id;
    const already = project.likedBy.some((id) => String(id) === String(uid));
    // Conditional atomic updates so two quick clicks cannot double-count.
    const update = already
      ? Project.findOneAndUpdate({ _id: project._id, likedBy: uid }, { $pull: { likedBy: uid }, $inc: { likes: -1 } }, { new: true })
      : Project.findOneAndUpdate({ _id: project._id, likedBy: { $ne: uid } }, { $addToSet: { likedBy: uid }, $inc: { likes: 1 } }, { new: true });
    const updated = (await update.select("+likedBy").populate("owner", "name")) || project;
    res.json({ data: projectToClient(updated, req.user) });
  })
);

// GET /api/projects/:id/reviews
router.get(
  "/:id/reviews",
  asyncHandler(async (req, res) => {
    const project = await findVisibleProject(req.params.id, req.user);
    const reviews = await Review.find({ project: project._id }).sort({ createdAt: -1 }).populate("reviewer", "name");
    res.json({ data: reviews.map((r) => reviewToClient(r, req.user)) });
  })
);

// POST /api/projects/:id/reviews – reviewers and admins; not on their own or their team's project
router.post(
  "/:id/reviews",
  requireRole("reviewer", "admin"),
  asyncHandler(async (req, res) => {
    const project = await findVisibleProject(req.params.id, req.user);
    if (isOwner(req.user, project) || isTeamMember(req.user, project)) throw new HttpError(403, "You cannot review your own project.");
    requireApproved(project, "reviewed");
    const { clean, errors } = validateReview(req.body);
    if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);
    const review = await Review.create({ ...clean, project: project._id, reviewer: req.user._id });
    await Review.refreshProjectRating(project._id);
    await review.populate("reviewer", "name");
    res.status(201).json({ data: reviewToClient(review, req.user) });
  })
);

// POST /api/projects/:id/reports – any logged-in user flags a published project for moderators
router.post(
  "/:id/reports",
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await findVisibleProject(req.params.id, req.user);
    requireApproved(project, "reported");
    if (isOwner(req.user, project) || isTeamMember(req.user, project)) throw new HttpError(403, "You cannot report your own project.");
    const { clean, errors } = validateReport(req.body);
    if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);
    const report = await Report.create({ ...clean, project: project._id, reporter: req.user._id });
    res.status(201).json({ data: { id: report._id.toString(), status: report.status, reason: report.reason } });
  })
);

module.exports = router;
