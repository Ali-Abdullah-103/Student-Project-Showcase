// Group project: moderation queue and content reports (moderators and admins only).
const express = require("express");
const Project = require("../models/Project");
const Report = require("../models/Report");
const { validateReportDecision } = require("../lib/validate");
const { MODERATOR_ROLES, REPORT_STATUSES } = require("../lib/constants");
const { projectToClient, reportToClient } = require("../lib/serialize");
const { requireRole } = require("../middleware/auth");
const { HttpError, asyncHandler, assertObjectId } = require("../middleware/errors");

const router = express.Router();
router.use(requireRole(...MODERATOR_ROLES));

// Works for both a query and a loaded document.
const REPORT_REFS = [
  { path: "project", select: "title status" },
  { path: "reporter", select: "name" },
  { path: "resolvedBy", select: "name" }
];
const populateReport = (q) => q.populate(REPORT_REFS);

// GET /api/moderation/queue – submissions waiting for a decision (oldest first) + open reports + counts
router.get(
  "/queue",
  asyncHandler(async (req, res) => {
    const [pending, reports, byStatus] = await Promise.all([
      Project.find({ status: "pending" }).sort({ createdAt: 1 }).populate("owner", "name").populate("members.user", "name").limit(200),
      populateReport(Report.find({ status: "open" }).sort({ createdAt: 1 }).limit(200)),
      Project.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }])
    ]);
    const counts = Object.fromEntries(["pending", "approved", "rejected", "hidden"].map((s) => [s, 0]));
    byStatus.forEach((r) => { counts[r._id] = r.n; });
    res.json({
      data: {
        pending: pending.map((p) => projectToClient(p, req.user)),
        reports: reports.map(reportToClient),
        counts: { ...counts, openReports: reports.length }
      }
    });
  })
);

// GET /api/moderation/reports?status=open|resolved|dismissed|all
router.get(
  "/reports",
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : "open";
    if (status !== "all" && !REPORT_STATUSES.includes(status)) {
      throw new HttpError(400, `status must be one of: all, ${REPORT_STATUSES.join(", ")}.`);
    }
    const reports = await populateReport(Report.find(status === "all" ? {} : { status }).sort({ createdAt: -1 }).limit(200));
    res.json({ data: reports.map(reportToClient) });
  })
);

// PATCH /api/moderation/reports/:id – resolve (optionally hiding the project) or dismiss an open report
router.patch(
  "/reports/:id",
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, "report id");
    const { clean, errors } = validateReportDecision(req.body);
    if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);
    const report = await Report.findById(req.params.id);
    if (!report) throw new HttpError(404, "Report not found.");
    if (report.status !== "open") throw new HttpError(409, "This report has already been closed.");

    let projectHidden = false;
    if (clean.hideProject) {
      const project = await Project.findById(report.project);
      if (project && project.status === "approved") {
        project.status = "hidden";
        project.moderationNote = clean.resolution;
        project.log("hidden", req.user._id, { from: "approved", to: "hidden", note: `Report (${report.reason}): ${clean.resolution}` });
        await project.save();
        projectHidden = true;
      }
    }
    report.set({ status: clean.status, resolution: clean.resolution, resolvedBy: req.user._id, resolvedAt: new Date() });
    await report.save();
    await populateReport(report);
    res.json({ data: reportToClient(report), projectHidden });
  })
);

module.exports = router;
