// Shapes database documents into the JSON the React client receives.
// Internal fields (titleKey, likedBy, passwordHash, __v) are never sent.
const { canModify } = require("../middleware/auth");
const { idOf, isOwner, isModerator, canEditProject, canDeleteProject, canSeeModeration } = require("./access");

const nameOf = (ref) => (ref && ref.name ? ref.name : null);

/**
 * Team member as the client sees it. Emails (account or invitation) only go to people who can
 * edit the team; the public sees names, roles, contribution statements and confirmed links.
 */
function memberToClient(m, user, canEdit) {
  const linked = m.user ? idOf(m.user) : null;
  const confirmed = m.status === "accepted" && linked;
  return {
    name: m.name,
    role: m.role || "",
    contribution: m.contribution || "",
    evidence: m.evidence || "",
    status: m.status || "listed",
    // public profile link only for confirmed members who chose a public profile (stage 3 adds the flag)
    userId: confirmed ? linked : null,
    profilePublic: Boolean(confirmed && m.user && m.user.profilePublic),
    isMe: Boolean(user) && linked === String(user._id),
    ...(canEdit ? { email: (m.user && m.user.email) || m.inviteEmail || "" } : {})
  };
}

function historyToClient(h) {
  return { action: h.action, from: h.from, to: h.to, note: h.note, by: nameOf(h.by), at: h.at };
}

/**
 * @param {object} p  Project document
 * @param {object} user  current user or null
 * @param {{ withHistory?: boolean }} opts  include the audit trail (detail view only)
 */
function projectToClient(p, user, { withHistory = false } = {}) {
  const ownerId = idOf(p.owner);
  const likedBy = Array.isArray(p.likedBy) ? p.likedBy : [];
  const moderation = canSeeModeration(user, p);
  const canEdit = canEditProject(user, p);
  return {
    id: p._id.toString(),
    title: p.title,
    category: p.category,
    semester: p.semester,
    course: p.course,
    summary: p.summary,
    tags: p.tags,
    members: (p.members || []).map((m) => memberToClient(m, user, canEdit)),
    email: p.email,
    repo: p.repo,
    demo: p.demo,
    featured: Boolean(p.repo) && Boolean(p.demo),
    likes: p.likes,
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    status: p.status,
    owner: nameOf(p.owner) ? { id: ownerId, name: p.owner.name } : { id: ownerId },
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    // moderation details only for the team and moderators
    ...(moderation ? { moderationNote: p.moderationNote || "" } : {}),
    ...(moderation && withHistory ? { history: (p.history || []).map(historyToClient).reverse() } : {}),
    // permission hints for the UI (the API still enforces them on every request)
    mine: isOwner(user, p),
    canEdit,
    invitedMe: Boolean(user) && (p.members || []).some((m) => m.status === "invited" && m.user && idOf(m.user) === String(user._id)),
    canDelete: canDeleteProject(user, p),
    canModerate: isModerator(user),
    likedByMe: Boolean(user) && likedBy.some((id) => String(id) === String(user._id))
  };
}

function reviewToClient(r, user) {
  const reviewerId = idOf(r.reviewer);
  return {
    id: r._id.toString(),
    project: idOf(r.project),
    reviewer: nameOf(r.reviewer) ? { id: reviewerId, name: r.reviewer.name } : { id: reviewerId },
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt,
    canDelete: canModify(user, reviewerId) || isModerator(user)
  };
}

function reportToClient(r) {
  return {
    id: r._id.toString(),
    project: r.project && r.project.title
      ? { id: idOf(r.project), title: r.project.title, status: r.project.status }
      : { id: idOf(r.project) },
    reporter: nameOf(r.reporter) ? { id: idOf(r.reporter), name: r.reporter.name } : { id: idOf(r.reporter) },
    reason: r.reason,
    details: r.details,
    status: r.status,
    resolution: r.resolution,
    resolvedBy: nameOf(r.resolvedBy),
    resolvedAt: r.resolvedAt,
    createdAt: r.createdAt
  };
}

module.exports = { projectToClient, reviewToClient, reportToClient, historyToClient, memberToClient };
