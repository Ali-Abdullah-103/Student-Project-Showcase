const mongoose = require("mongoose");
const { CATEGORIES, SEMESTERS, TEAM_MIN, TEAM_MAX, TAGS_MAX } = require("../lib/constants");
const { normalise } = require("../lib/validate");

// PHP tables project_members and project_tags become embedded arrays here.
const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 4, maxlength: 60 },
    titleKey: { type: String, required: true }, // lower-cased, whitespace-normalised title
    category: { type: String, required: true, enum: CATEGORIES },
    semester: { type: String, required: true, enum: SEMESTERS },
    course: { type: String, required: true, match: /^[A-Z]{2,4}-?[0-9]{3}$/ },
    summary: { type: String, required: true, trim: true, minlength: 20, maxlength: 240 },
    tags: {
      type: [{ type: String, trim: true, maxlength: 20 }],
      validate: { validator: (a) => a.length >= 1 && a.length <= TAGS_MAX, message: `1–${TAGS_MAX} tags required.` }
    },
    members: {
      type: [{ type: String, trim: true, maxlength: 60 }],
      validate: {
        validator: (a) => a.length >= TEAM_MIN && a.length <= TEAM_MAX, // assigned rule: team of 1–4
        message: `Teams must have ${TEAM_MIN}–${TEAM_MAX} members.`
      }
    },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 120 },
    repo: { type: String, default: "", maxlength: 200 },
    demo: { type: String, default: "", maxlength: 200 },
    likes: { type: Number, default: 0, min: 0 },
    likedBy: { type: [mongoose.Schema.Types.ObjectId], ref: "User", default: [], select: false },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true }
  },
  { timestamps: true }
);

// Assigned rule: a title may appear only once per semester (case-insensitive).
projectSchema.index({ titleKey: 1, semester: 1 }, { unique: true });
projectSchema.index({ semester: 1, category: 1 });
projectSchema.index({ tags: 1 });

projectSchema.pre("validate", function setTitleKey() {
  if (this.title) this.titleKey = normalise(this.title);
});

// Assigned rule: Featured only with BOTH a GitHub repo and a live demo (computed, never stored).
projectSchema.virtual("featured").get(function featured() {
  return Boolean(this.repo) && Boolean(this.demo);
});

module.exports = mongoose.model("Project", projectSchema);
