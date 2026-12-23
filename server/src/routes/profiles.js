// Group project: searchable public profiles. Only profiles their owners made public are listed,
// and only published (approved) projects appear on them. Emails are never part of a profile.
const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Project = require("../models/Project");
const Review = require("../models/Review");
const { validateProfile, escapeRegex, normalise } = require("../lib/validate");
const { requireAuth } = require("../middleware/auth");
const { HttpError, asyncHandler, assertObjectId } = require("../middleware/errors");

const router = express.Router();
const PROFILE_ROLES = ["student", "reviewer"];

/** Approved projects a person owns or is a confirmed member of, counted per person. */
async function projectCounts(ids) {
  if (!ids.length) return new Map();
  const rows = await Project.aggregate([
    { $match: { status: "approved" } },
    {
      $project: {
        people: {
          $setUnion: [
            ["$owner"],
            { $map: { input: { $filter: { input: "$members", cond: { $eq: ["$$this.status", "accepted"] } } }, in: "$$this.user" } }
          ]
        }
      }
    },
    { $unwind: "$people" },
    { $match: { people: { $in: ids } } },
    { $group: { _id: "$people", n: { $sum: 1 } } }
  ]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
}

// GET /api/profiles?q=&skill=&role=student|reviewer – search public profiles
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const filter = { profilePublic: true, role: { $in: PROFILE_ROLES } };
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
    if (q) {
      filter.$and = normalise(q)
        .split(" ")
        .map((word) => {
          const re = new RegExp(escapeRegex(word), "i");
          return { $or: [{ name: re }, { headline: re }, { bio: re }, { skills: re }] };
        });
    }
    if (typeof req.query.skill === "string" && req.query.skill.trim()) {
      filter.skills = new RegExp(`^${escapeRegex(req.query.skill.trim().slice(0, 25))}$`, "i");
    }
    if (typeof req.query.role === "string" && PROFILE_ROLES.includes(req.query.role)) filter.role = req.query.role;

    const [users, topSkills] = await Promise.all([
      User.find(filter).sort({ name: 1 }).collation({ locale: "en" }).limit(100),
      User.aggregate([
        { $match: { profilePublic: true, role: { $in: PROFILE_ROLES } } },
        { $unwind: "$skills" },
        { $group: { _id: { $toLower: "$skills" }, label: { $first: "$skills" }, count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 10 }
      ])
    ]);
    const counts = await projectCounts(users.map((u) => u._id));
    res.json({
      data: users.map((u) => ({ ...u.toProfile(), projects: counts.get(String(u._id)) || 0 })),
      count: users.length,
      topSkills: topSkills.map((s) => ({ label: s.label, count: s.count }))
    });
  })
);

// GET /api/profiles/me – the logged-in user's own profile (public or not)
router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ data: req.user.toProfile() });
  })
);

// PUT /api/profiles/me – edit your own profile and choose whether it is public
router.put(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { clean, errors } = validateProfile(req.body);
    if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);
    req.user.set(clean);
    await req.user.save();
    res.json({ data: req.user.toProfile() });
  })
);

// GET /api/profiles/:id – a public profile with the person's published projects and contributions
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, "profile id");
    const person = await User.findById(req.params.id);
    const self = req.user && String(req.user._id) === String(req.params.id);
    // Private profiles look like missing ones, except to their owner and admins.
    if (!person || (!person.profilePublic && !self && req.user?.role !== "admin")) throw new HttpError(404, "Profile not found.");

    const uid = new mongoose.Types.ObjectId(String(person._id));
    const [projects, reviewCount] = await Promise.all([
      Project.find({ status: "approved", $or: [{ owner: uid }, { members: { $elemMatch: { user: uid, status: "accepted" } } }] })
        .sort({ createdAt: -1 })
        .limit(50),
      person.role === "student" ? 0 : Review.countDocuments({ reviewer: uid })
    ]);
    res.json({
      data: {
        ...person.toProfile(),
        isMe: Boolean(self),
        reviewCount,
        projects: projects.map((p) => {
          const entry = p.members.find((m) => m.user && String(m.user) === String(uid) && m.status === "accepted");
          return {
            id: p._id.toString(),
            title: p.title,
            category: p.category,
            semester: p.semester,
            course: p.course,
            tags: p.tags,
            featured: Boolean(p.repo) && Boolean(p.demo),
            ratingAvg: p.ratingAvg,
            ratingCount: p.ratingCount,
            isOwner: String(p.owner) === String(uid),
            role: entry ? entry.role : "",
            contribution: entry ? entry.contribution : "",
            evidence: entry ? entry.evidence : ""
          };
        })
      }
    });
  })
);

module.exports = router;
