// Who may see or change a project. Used by the routes (enforcement) and the serialisers (UI hints),
// so the rules live in one place.
const { MODERATOR_ROLES } = require("./constants");

const idOf = (v) => String(v && v._id ? v._id : v);

function isModerator(user) {
  return Boolean(user) && MODERATOR_ROLES.includes(user.role);
}

function isOwner(user, project) {
  return Boolean(user) && idOf(project.owner) === String(user._id);
}

/** An account linked to the team that has accepted its invitation. */
function isTeamMember(user, project) {
  if (!user || !Array.isArray(project.members)) return false;
  return project.members.some((m) => m && m.user && m.status === "accepted" && idOf(m.user) === String(user._id));
}

/** An account that has been invited to the team but has not answered yet. */
function isInvited(user, project) {
  if (!user || !Array.isArray(project.members)) return false;
  return project.members.some((m) => m && m.user && m.status === "invited" && idOf(m.user) === String(user._id));
}

/** Owner, accepted team members and admins can edit the project's content. */
function canEditProject(user, project) {
  return Boolean(user) && (user.role === "admin" || isOwner(user, project) || isTeamMember(user, project));
}

/** Only the owner (who submitted it) or an admin can delete it. */
function canDeleteProject(user, project) {
  return Boolean(user) && (user.role === "admin" || isOwner(user, project));
}

/** The team and moderators see a project in every status; everyone else only once it is approved. */
function canViewProject(user, project) {
  return project.status === "approved" || canEditProject(user, project) || isInvited(user, project) || isModerator(user);
}

/** Sees moderation details (status note and audit history). */
function canSeeModeration(user, project) {
  return canEditProject(user, project) || isModerator(user);
}

module.exports = { idOf, isModerator, isOwner, isTeamMember, isInvited, canEditProject, canDeleteProject, canViewProject, canSeeModeration };
