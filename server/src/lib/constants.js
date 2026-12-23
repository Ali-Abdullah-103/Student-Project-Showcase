// Same categories and semesters as Assignments 1 and 2.
const CATEGORIES = ["Web App", "Mobile App", "Machine Learning", "Game", "IoT / Embedded", "Data Visualization"];
const SEMESTERS = ["Fall 2025", "Spring 2026", "Fall 2026"];

// Roles
//   student   – submits projects; edits/deletes only their own (team members may edit too)
//   reviewer  – faculty/recruiter; writes feedback and ratings on other people's projects
//   moderator – (group project) approves/rejects submissions and handles content reports
//   admin     – everything: edits/deletes any project or review, changes user roles, moderates
const ROLES = ["student", "reviewer", "moderator", "admin"];
const MODERATOR_ROLES = ["moderator", "admin"];

const TEAM_MIN = 1;
const TEAM_MAX = 4;
const TAGS_MAX = 6;
const SKILLS_MAX = 10;
// Saved projects per account (the shortlist).
const SHORTLIST_MAX = 100;

// Group project: team membership. "listed" = name only, "invited" = waiting for that account to accept,
// "accepted" = a confirmed account that may edit the project and write its own contribution statement.
const MEMBER_STATUSES = ["listed", "invited", "accepted"];

// Group project: moderation workflow. Only "approved" projects are public.
const PROJECT_STATUSES = ["pending", "approved", "rejected", "hidden"];

// Allowed moderator decisions: current status -> statuses a moderator may move it to.
// (rejected -> pending happens when the team edits and resubmits, not by a moderator.)
const STATUS_TRANSITIONS = {
  pending: ["approved", "rejected"],
  approved: ["hidden", "rejected"],
  rejected: ["approved"],
  hidden: ["approved"]
};
// Decisions that remove a project from public view must carry a reason for the team.
const STATUS_NEEDS_REASON = ["rejected", "hidden"];

const REPORT_REASONS = ["Spam or advertising", "Inappropriate content", "Plagiarism or wrong credit", "Broken or unsafe links", "Other"];
const REPORT_STATUSES = ["open", "resolved", "dismissed"];

module.exports = {
  CATEGORIES,
  SEMESTERS,
  ROLES,
  MODERATOR_ROLES,
  TEAM_MIN,
  TEAM_MAX,
  TAGS_MAX,
  SKILLS_MAX,
  SHORTLIST_MAX,
  MEMBER_STATUSES,
  PROJECT_STATUSES,
  STATUS_TRANSITIONS,
  STATUS_NEEDS_REASON,
  REPORT_REASONS,
  REPORT_STATUSES
};
