const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { ROLES, SKILLS_MAX } = require("../lib/constants");

const BCRYPT_ROUNDS = process.env.NODE_ENV === "test" ? 4 : 12;

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 60 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120, unique: true },
    passwordHash: { type: String, required: true, select: false }, // never returned by default
    role: { type: String, enum: ROLES, default: "student", index: true },
    // Group project: searchable public profile. Opt-in (privacy by default); email is never shown on it.
    profilePublic: { type: Boolean, default: false, index: true },
    headline: { type: String, default: "", trim: true, maxlength: 80 },
    bio: { type: String, default: "", trim: true, maxlength: 500 },
    skills: {
      type: [{ type: String, trim: true, maxlength: 25 }],
      default: [],
      validate: { validator: (a) => a.length <= SKILLS_MAX, message: `At most ${SKILLS_MAX} skills.` }
    },
    links: {
      github: { type: String, default: "", maxlength: 200 },
      linkedin: { type: String, default: "", maxlength: 200 },
      website: { type: String, default: "", maxlength: 200 }
    },
    // Saved projects ("shortlist"), private to this account; never included in public output.
    shortlist: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Project" }], default: [], select: false }
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function setPassword(plain) {
  this.passwordHash = await bcrypt.hash(plain, BCRYPT_ROUNDS);
};

userSchema.methods.checkPassword = function checkPassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.methods.toPublic = function toPublic() {
  return { id: this._id.toString(), name: this.name, email: this.email, role: this.role, profilePublic: this.profilePublic, createdAt: this.createdAt };
};

/** Profile fields safe to show to anyone (no email, no password hash). */
userSchema.methods.toProfile = function toProfile() {
  return {
    id: this._id.toString(),
    name: this.name,
    role: this.role,
    headline: this.headline || "",
    bio: this.bio || "",
    skills: this.skills || [],
    links: { github: this.links?.github || "", linkedin: this.links?.linkedin || "", website: this.links?.website || "" },
    profilePublic: this.profilePublic,
    memberSince: this.createdAt
  };
};

userSchema.index({ name: 1 });
userSchema.index({ skills: 1 });

module.exports = mongoose.model("User", userSchema);
