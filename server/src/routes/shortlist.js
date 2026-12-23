// Group project: each account's private shortlist of saved projects, stored on the user record.
const express = require("express");
const mongoose = require("mongoose");
const Project = require("../models/Project");
const User = require("../models/User");
const { SHORTLIST_MAX } = require("../lib/constants");
const { canViewProject } = require("../lib/access");
const { projectToClient } = require("../lib/serialize");
const { requireAuth } = require("../middleware/auth");
const { HttpError, asyncHandler, assertObjectId } = require("../middleware/errors");

const router = express.Router();
router.use(requireAuth);

const MEMBERS = { path: "members.user", select: "name email profilePublic" };

async function savedIds(userId) {
  const u = await User.findById(userId).select("+shortlist");
  return (u?.shortlist || []).map(String);
}

/** Saves the given project ids that this user may see, up to the limit. Returns the new id list. */
async function addProjects(user, ids) {
  const current = await savedIds(user._id);
  const wanted = [...new Set(ids.map(String))].filter((id) => !current.includes(id));
  if (wanted.length === 0) return current;
  const found = await Project.find({ _id: { $in: wanted } }).select("owner members status");
  const allowed = found.filter((p) => canViewProject(user, p)).map((p) => String(p._id));
  const room = SHORTLIST_MAX - current.length;
  const toAdd = wanted.filter((id) => allowed.includes(id)).slice(0, Math.max(room, 0));
  if (toAdd.length) await User.updateOne({ _id: user._id }, { $addToSet: { shortlist: { $each: toAdd } } });
  return [...current, ...toAdd];
}

// GET /api/shortlist – saved ids plus the projects this user can still see (deleted ones are dropped)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const ids = await savedIds(req.user._id);
    const docs = await Project.find({ _id: { $in: ids } })
      .select("+likedBy")
      .collation({ locale: "en" })
      .sort({ titleKey: 1 })
      .populate("owner", "name")
      .populate(MEMBERS);
    const visible = docs.filter((p) => canViewProject(req.user, p));
    const existing = new Set(docs.map((p) => String(p._id)));
    const stale = ids.filter((id) => !existing.has(id));
    if (stale.length) await User.updateOne({ _id: req.user._id }, { $pull: { shortlist: { $in: stale } } });
    res.json({ ids: ids.filter((id) => existing.has(id)), data: visible.map((p) => projectToClient(p, req.user)) });
  })
);

// PUT /api/shortlist/:projectId – save a project (idempotent)
router.put(
  "/:projectId",
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.projectId, "project id");
    const project = await Project.findById(req.params.projectId).select("owner members status");
    if (!project || !canViewProject(req.user, project)) throw new HttpError(404, "Project not found.");
    const current = await savedIds(req.user._id);
    if (!current.includes(req.params.projectId) && current.length >= SHORTLIST_MAX) {
      throw new HttpError(409, `Your shortlist is full (${SHORTLIST_MAX} projects). Remove some first.`);
    }
    res.json({ ids: await addProjects(req.user, [req.params.projectId]) });
  })
);

// DELETE /api/shortlist/:projectId – remove a saved project (idempotent)
router.delete(
  "/:projectId",
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.projectId, "project id");
    await User.updateOne({ _id: req.user._id }, { $pull: { shortlist: req.params.projectId } });
    res.json({ ids: await savedIds(req.user._id) });
  })
);

// POST /api/shortlist/merge { ids: [...] } – add projects saved in the browser before logging in
router.post(
  "/merge",
  asyncHandler(async (req, res) => {
    const { ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length > SHORTLIST_MAX || !ids.every((id) => typeof id === "string")) {
      throw new HttpError(400, `ids must be a list of at most ${SHORTLIST_MAX} project ids.`, { ids: "Invalid list of project ids." });
    }
    const valid = ids.filter((id) => mongoose.isValidObjectId(id) && /^[a-f0-9]{24}$/i.test(id));
    res.json({ ids: await addProjects(req.user, valid) });
  })
);

module.exports = router;
