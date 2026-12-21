const express = require("express");
const User = require("../models/User");
const Project = require("../models/Project");
const { validateRole } = require("../lib/validate");
const { requireRole } = require("../middleware/auth");
const { HttpError, asyncHandler, assertObjectId } = require("../middleware/errors");

const router = express.Router();
router.use(requireRole("admin")); // every route here is admin-only

// GET /api/users – list accounts with their project counts
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const [users, counts] = await Promise.all([
      User.find().sort({ role: 1, name: 1 }),
      Project.aggregate([{ $group: { _id: "$owner", n: { $sum: 1 } } }])
    ]);
    const byOwner = new Map(counts.map((c) => [String(c._id), c.n]));
    res.json({ data: users.map((u) => ({ ...u.toPublic(), projects: byOwner.get(String(u._id)) || 0 })) });
  })
);

// PATCH /api/users/:id/role – change a user's role
router.patch(
  "/:id/role",
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, "user id");
    const { clean, errors } = validateRole(req.body);
    if (Object.keys(errors).length) throw new HttpError(422, "Please choose a valid role.", errors);
    if (String(req.params.id) === String(req.user._id) && clean.role !== "admin") {
      throw new HttpError(409, "You cannot remove your own admin role.");
    }
    const user = await User.findByIdAndUpdate(req.params.id, { role: clean.role }, { new: true, runValidators: true });
    if (!user) throw new HttpError(404, "User not found.");
    res.json({ data: user.toPublic() });
  })
);

module.exports = router;
