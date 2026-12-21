const express = require("express");
const Project = require("../models/Project");
const Review = require("../models/Review");
const { validateProject, validateReview, escapeRegex, normalise } = require("../lib/validate");
const { CATEGORIES, SEMESTERS } = require("../lib/constants");
const { projectToClient, reviewToClient } = require("../lib/serialize");
const { requireAuth, requireRole, canModify } = require("../middleware/auth");
const { HttpError, asyncHandler, assertObjectId } = require("../middleware/errors");

const router = express.Router();

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  likes: { likes: -1, createdAt: -1 },
  rating: { ratingAvg: -1, ratingCount: -1, createdAt: -1 },
  title: { titleKey: 1 }
};

/** Builds a MongoDB filter from query-string parameters. */
function buildFilter(query, user) {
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
  if (query.mine === "true") {
    if (!user) throw new HttpError(401, "Please log in to see your projects.");
    filter.owner = user._id;
  }
  return filter;
}

async function findProjectOr404(id) {
  assertObjectId(id, "project id");
  const project = await Project.findById(id).select("+likedBy").populate("owner", "name");
  if (!project) throw new HttpError(404, "Project not found.");
  return project;
}

// GET /api/projects?q=&category=&semester=&tag=&featured=true&mine=true&sort=newest|likes|rating|title
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const filter = buildFilter(req.query, req.user);
    const sort = SORTS[req.query.sort] || SORTS.newest;
    const [docs, total] = await Promise.all([
      Project.find(filter).select("+likedBy").sort(sort).collation({ locale: "en" }).populate("owner", "name").limit(200),
      Project.estimatedDocumentCount()
    ]);
    res.json({ data: docs.map((p) => projectToClient(p, req.user)), count: docs.length, total });
  })
);

// GET /api/projects/:id  (includes reviews)
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const project = await findProjectOr404(req.params.id);
    const reviews = await Review.find({ project: project._id }).sort({ createdAt: -1 }).populate("reviewer", "name");
    res.json({ data: { ...projectToClient(project, req.user), reviews: reviews.map((r) => reviewToClient(r, req.user)) } });
  })
);

// POST /api/projects – students and admins submit projects
router.post(
  "/",
  requireRole("student", "admin"),
  asyncHandler(async (req, res) => {
    const { clean, errors } = validateProject(req.body);
    if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);
    const project = await Project.create({ ...clean, owner: req.user._id });
    await project.populate("owner", "name");
    res.status(201).location(`/api/projects/${project._id}`).json({ data: projectToClient(project, req.user) });
  })
);

// PUT /api/projects/:id – owner or admin
router.put(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await findProjectOr404(req.params.id);
    if (!canModify(req.user, project.owner._id)) throw new HttpError(403, "You can only edit your own projects.");
    const { clean, errors } = validateProject(req.body);
    if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);
    project.set(clean);
    await project.save(); // unique index still enforces one title per semester (409 on conflict)
    res.json({ data: projectToClient(project, req.user) });
  })
);

// DELETE /api/projects/:id – owner or admin; also removes its reviews
router.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await findProjectOr404(req.params.id);
    if (!canModify(req.user, project.owner._id)) throw new HttpError(403, "You can only delete your own projects.");
    await Review.deleteMany({ project: project._id });
    await project.deleteOne();
    res.status(204).end();
  })
);

// POST /api/projects/:id/like – toggles the current user's like (one like per account)
router.post(
  "/:id/like",
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await findProjectOr404(req.params.id);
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
    const project = await findProjectOr404(req.params.id);
    const reviews = await Review.find({ project: project._id }).sort({ createdAt: -1 }).populate("reviewer", "name");
    res.json({ data: reviews.map((r) => reviewToClient(r, req.user)) });
  })
);

// POST /api/projects/:id/reviews – reviewers and admins; not on their own project
router.post(
  "/:id/reviews",
  requireRole("reviewer", "admin"),
  asyncHandler(async (req, res) => {
    const project = await findProjectOr404(req.params.id);
    if (String(project.owner._id) === String(req.user._id)) throw new HttpError(403, "You cannot review your own project.");
    const { clean, errors } = validateReview(req.body);
    if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);
    const review = await Review.create({ ...clean, project: project._id, reviewer: req.user._id });
    await Review.refreshProjectRating(project._id);
    await review.populate("reviewer", "name");
    res.status(201).json({ data: reviewToClient(review, req.user) });
  })
);

module.exports = router;
