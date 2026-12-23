const express = require("express");
const rateLimit = require("express-rate-limit");
const User = require("../models/User");
const Project = require("../models/Project");
const { validateRegister } = require("../lib/validate");
const { issueToken, clearToken, requireAuth } = require("../middleware/auth");
const { HttpError, asyncHandler } = require("../middleware/errors");
const config = require("../config");

const router = express.Router();

// Slow down password guessing: 20 attempts per 15 minutes per IP (disabled in tests).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.isTest ? 10000 : 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again in a few minutes." }
});

// POST /api/auth/register – new accounts are always students; only an admin can grant other roles.
router.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    const { clean, errors } = validateRegister(req.body);
    if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);
    if (await User.exists({ email: clean.email })) {
      throw new HttpError(409, "An account with that email already exists.", { email: "An account with that email already exists." });
    }
    const user = new User({ name: clean.name, email: clean.email, role: "student" });
    await user.setPassword(clean.password);
    await user.save();
    // Group project: invitations sent to this email before the account existed now belong to it.
    await Project.updateMany(
      { members: { $elemMatch: { inviteEmail: user.email, user: null } } },
      { $set: { "members.$[m].user": user._id } },
      { arrayFilters: [{ "m.inviteEmail": user.email, "m.user": null }] }
    );
    issueToken(res, user);
    res.status(201).json({ user: user.toPublic() });
  })
);

// POST /api/auth/login
router.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || !password) {
      throw new HttpError(422, "Email and password are required.", {
        ...(email ? {} : { email: "Email is required." }),
        ...(password ? {} : { password: "Password is required." })
      });
    }
    const user = await User.findOne({ email }).select("+passwordHash");
    // Same message for unknown email and wrong password (no account enumeration).
    if (!user || !(await user.checkPassword(password))) throw new HttpError(401, "Incorrect email or password.");
    issueToken(res, user);
    res.json({ user: user.toPublic() });
  })
);

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  clearToken(res);
  res.status(204).end();
});

// GET /api/auth/me
router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user.toPublic() });
});

module.exports = router;
