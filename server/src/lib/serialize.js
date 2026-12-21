// Shapes database documents into the JSON the React client receives.
// Internal fields (titleKey, likedBy, passwordHash, __v) are never sent.
const { canModify } = require("../middleware/auth");

function projectToClient(p, user) {
  const ownerId = p.owner && p.owner._id ? p.owner._id : p.owner;
  const likedBy = Array.isArray(p.likedBy) ? p.likedBy : [];
  return {
    id: p._id.toString(),
    title: p.title,
    category: p.category,
    semester: p.semester,
    course: p.course,
    summary: p.summary,
    tags: p.tags,
    members: p.members,
    email: p.email,
    repo: p.repo,
    demo: p.demo,
    featured: Boolean(p.repo) && Boolean(p.demo),
    likes: p.likes,
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    owner: p.owner && p.owner.name ? { id: ownerId.toString(), name: p.owner.name } : { id: String(ownerId) },
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    // permission hints for the UI (the API still enforces them on every request)
    mine: Boolean(user) && String(ownerId) === String(user._id),
    canEdit: canModify(user, ownerId),
    likedByMe: Boolean(user) && likedBy.some((id) => String(id) === String(user._id))
  };
}

function reviewToClient(r, user) {
  const reviewerId = r.reviewer && r.reviewer._id ? r.reviewer._id : r.reviewer;
  return {
    id: r._id.toString(),
    project: String(r.project && r.project._id ? r.project._id : r.project),
    reviewer: r.reviewer && r.reviewer.name ? { id: reviewerId.toString(), name: r.reviewer.name } : { id: String(reviewerId) },
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt,
    canDelete: canModify(user, reviewerId)
  };
}

module.exports = { projectToClient, reviewToClient };
