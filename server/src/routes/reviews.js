const express = require("express");
const Review = require("../models/Review");
const Project = require("../models/Project");
const { projectToClient } = require("../lib/serialize");
const { requireAuth, requireRole, canModify } = require("../middleware/auth");
const { isModerator } = require("../lib/access");
const { HttpError, asyncHandler, assertObjectId } = require("../middleware/errors");

const router = express.Router();

// GET /api/reviews/queue – reviewer's to-do list: projects they have not reviewed yet (not their own)
router.get(
  "/queue",
  requireRole("reviewer", "admin"),
  asyncHandler(async (req, res) => {
    const reviewed = await Review.find({ reviewer: req.user._id }).distinct("project");
    const projects = await Project.find({
      _id: { $nin: reviewed },
      status: "approved", // only published projects are reviewed
      owner: { $ne: req.user._id },
      members: { $not: { $elemMatch: { user: req.user._id, status: "accepted" } } } // not their own team's work
    })
      .select("+likedBy")
      .sort({ ratingCount: 1, createdAt: 1 }) // least-reviewed first
      .populate("owner", "name");
    res.json({ data: projects.map((p) => projectToClient(p, req.user)), reviewedCount: reviewed.length });
  })
);

// DELETE /api/reviews/:id – the reviewer who wrote it, or a moderator/admin (moderation)
router.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, "review id");
    const review = await Review.findById(req.params.id);
    if (!review) throw new HttpError(404, "Review not found.");
    if (!canModify(req.user, review.reviewer) && !isModerator(req.user)) throw new HttpError(403, "You can only delete your own reviews.");
    await review.deleteOne();
    await Review.refreshProjectRating(review.project);
    res.status(204).end();
  })
);

module.exports = router;
