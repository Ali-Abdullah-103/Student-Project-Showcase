const mongoose = require("mongoose");
const { REPORT_REASONS, REPORT_STATUSES } = require("../lib/constants");

// Group project: a logged-in user flags a public project for moderators to check.
const reportSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, required: true, enum: REPORT_REASONS },
    details: { type: String, default: "", trim: true, maxlength: 500 },
    status: { type: String, enum: REPORT_STATUSES, default: "open", index: true },
    resolution: { type: String, default: "", trim: true, maxlength: 300 },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    resolvedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

// At most one OPEN report per user per project (a closed one may be followed by a new report).
reportSchema.index({ project: 1, reporter: 1 }, { unique: true, partialFilterExpression: { status: "open" } });

module.exports = mongoose.model("Report", reportSchema);
