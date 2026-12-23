const mongoose = require("mongoose");
const { CATEGORIES, SEMESTERS, TEAM_MIN, TEAM_MAX, TAGS_MAX, PROJECT_STATUSES, MEMBER_STATUSES } = require("../lib/constants");
const { normalise } = require("../lib/validate");

// Group project: audit trail of what happened to a submission and who did it.
const historySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, maxlength: 40 }, // submitted, edited, resubmitted, approved, rejected, hidden, ...
    from: { type: String, enum: [...PROJECT_STATUSES, null], default: null },
    to: { type: String, enum: [...PROJECT_STATUSES, null], default: null },
    note: { type: String, default: "", maxlength: 300 },
    by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

// Group project: a team member is a name, optionally linked to an account, with a role and a
// contribution statement (+ evidence link) that only that member can change once they accept.
const memberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 60 },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    inviteEmail: { type: String, default: "", lowercase: true, trim: true, maxlength: 120 }, // never sent to the public
    status: { type: String, enum: MEMBER_STATUSES, default: "listed" },
    role: { type: String, default: "", trim: true, maxlength: 40 },
    contribution: { type: String, default: "", trim: true, maxlength: 300 },
    evidence: { type: String, default: "", maxlength: 200 } // link to commits, PRs, designs...
  },
  { _id: false }
);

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
      type: [memberSchema],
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
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // Group project: moderation workflow. New submissions wait for a moderator.
    status: { type: String, enum: PROJECT_STATUSES, default: "pending", index: true },
    moderationNote: { type: String, default: "", maxlength: 300 }, // reason shown to the team
    history: { type: [historySchema], default: [] }
  },
  { timestamps: true }
);

// Assigned rule: a title may appear only once per semester (case-insensitive).
projectSchema.index({ titleKey: 1, semester: 1 }, { unique: true });
projectSchema.index({ semester: 1, category: 1 });
projectSchema.index({ tags: 1 });
projectSchema.index({ "members.user": 1 });
projectSchema.index({ "members.inviteEmail": 1 }, { sparse: true });

const HISTORY_MAX = 50;
/** Adds an audit entry (keeps the newest 50). */
projectSchema.methods.log = function log(action, by, { from = null, to = null, note = "" } = {}) {
  this.history.push({ action, by, from, to, note, at: new Date() });
  if (this.history.length > HISTORY_MAX) this.history.splice(0, this.history.length - HISTORY_MAX);
};

projectSchema.pre("validate", function setTitleKey() {
  if (this.title) this.titleKey = normalise(this.title);
});

// Assigned rule: Featured only with BOTH a GitHub repo and a live demo (computed, never stored).
projectSchema.virtual("featured").get(function featured() {
  return Boolean(this.repo) && Boolean(this.demo);
});

module.exports = mongoose.model("Project", projectSchema);
