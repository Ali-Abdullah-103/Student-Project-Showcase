const mongoose = require("mongoose");

// New in Assignment 3: reviewer feedback and 1–5 ratings on projects.
const reviewSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    comment: { type: String, required: true, trim: true, minlength: 10, maxlength: 500 }
  },
  { timestamps: true }
);

// One review per reviewer per project.
reviewSchema.index({ project: 1, reviewer: 1 }, { unique: true });

/** Recompute the denormalised average/count stored on the project. */
reviewSchema.statics.refreshProjectRating = async function refreshProjectRating(projectId) {
  const Project = mongoose.model("Project");
  const [agg] = await this.aggregate([
    { $match: { project: new mongoose.Types.ObjectId(String(projectId)) } },
    { $group: { _id: "$project", avg: { $avg: "$rating" }, count: { $sum: 1 } } }
  ]);
  await Project.updateOne(
    { _id: projectId },
    { $set: { ratingAvg: agg ? Math.round(agg.avg * 10) / 10 : 0, ratingCount: agg ? agg.count : 0 } }
  );
};

module.exports = mongoose.model("Review", reviewSchema);
