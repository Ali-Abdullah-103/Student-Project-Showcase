// Group project: team invitations waiting for the logged-in user.
const express = require("express");
const Project = require("../models/Project");
const { requireAuth } = require("../middleware/auth");
const { asyncHandler } = require("../middleware/errors");

const router = express.Router();

// GET /api/invitations – projects whose team lists the current account as "invited"
router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const projects = await Project.find({ members: { $elemMatch: { user: req.user._id, status: "invited" } } })
      .sort({ updatedAt: -1 })
      .populate("owner", "name")
      .limit(50);
    res.json({
      data: projects.map((p) => {
        const me = p.members.find((m) => m.status === "invited" && String(m.user) === String(req.user._id));
        return {
          project: { id: p._id.toString(), title: p.title, semester: p.semester, course: p.course, status: p.status },
          invitedBy: p.owner?.name || "",
          name: me.name,
          role: me.role
        };
      })
    });
  })
);

module.exports = router;
