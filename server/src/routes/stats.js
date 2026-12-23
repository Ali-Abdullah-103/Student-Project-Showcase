const express = require("express");
const Project = require("../models/Project");
const Review = require("../models/Review");
const User = require("../models/User");
const { CATEGORIES, SEMESTERS } = require("../lib/constants");
const { asyncHandler } = require("../middleware/errors");

const router = express.Router();

// GET /api/stats – summary view computed with MongoDB aggregation pipelines.
// Only approved (published) projects are counted, so unmoderated submissions never leak.
const PUBLIC = { $match: { status: "approved" } };

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const [byCategory, bySemester, topTags, totals, mostLiked, topRated, reviewCount, studentCount] = await Promise.all([
      Project.aggregate([PUBLIC, { $group: { _id: "$category", count: { $sum: 1 } } }]),
      Project.aggregate([PUBLIC, { $group: { _id: "$semester", count: { $sum: 1 } } }]),
      Project.aggregate([
        PUBLIC,
        { $unwind: "$tags" },
        { $group: { _id: { $toLower: "$tags" }, label: { $first: "$tags" }, count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 8 }
      ]),
      Project.aggregate([
        PUBLIC,
        {
          $group: {
            _id: null,
            projects: { $sum: 1 },
            likes: { $sum: "$likes" },
            avgTeam: { $avg: { $size: "$members" } },
            featured: { $sum: { $cond: [{ $and: [{ $ne: ["$repo", ""] }, { $ne: ["$demo", ""] }] }, 1, 0] } }
          }
        }
      ]),
      Project.findOne({ status: "approved" }).sort({ likes: -1 }).select("title likes"),
      Project.findOne({ status: "approved", ratingCount: { $gt: 0 } }).sort({ ratingAvg: -1, ratingCount: -1 }).select("title ratingAvg ratingCount"),
      Review.estimatedDocumentCount(),
      User.countDocuments({ role: "student" })
    ]);

    const count = (rows, key) => (rows.find((r) => r._id === key) || { count: 0 }).count;
    const t = totals[0] || { projects: 0, likes: 0, avgTeam: 0, featured: 0 };
    res.json({
      data: {
        byCategory: CATEGORIES.map((c) => ({ label: c, count: count(byCategory, c) })),
        bySemester: SEMESTERS.map((s) => ({ label: s, count: count(bySemester, s) })),
        topTags: topTags.map((r) => ({ label: r.label, count: r.count })),
        totals: {
          projects: t.projects,
          featured: t.featured,
          likes: t.likes,
          avgTeamSize: Math.round((t.avgTeam || 0) * 10) / 10,
          reviews: reviewCount,
          students: studentCount
        },
        mostLiked: mostLiked ? { id: mostLiked._id.toString(), title: mostLiked.title, likes: mostLiked.likes } : null,
        topRated: topRated
          ? { id: topRated._id.toString(), title: topRated.title, ratingAvg: topRated.ratingAvg, ratingCount: topRated.ratingCount }
          : null
      }
    });
  })
);

module.exports = router;
