// Same categories and semesters as Assignments 1 and 2.
const CATEGORIES = ["Web App", "Mobile App", "Machine Learning", "Game", "IoT / Embedded", "Data Visualization"];
const SEMESTERS = ["Fall 2025", "Spring 2026", "Fall 2026"];

// Roles (new in Assignment 3)
//   student  – submits projects; edits/deletes only their own
//   reviewer – faculty/recruiter; writes feedback and ratings on other people's projects
//   admin    – moderates: edits/deletes any project or review, changes user roles
const ROLES = ["student", "reviewer", "admin"];

const TEAM_MIN = 1;
const TEAM_MAX = 4;
const TAGS_MAX = 6;

module.exports = { CATEGORIES, SEMESTERS, ROLES, TEAM_MIN, TEAM_MAX, TAGS_MAX };
