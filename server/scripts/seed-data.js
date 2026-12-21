// Demo data for Assignment 3. Projects are the same 8 fictional records used in Assignments 1 and 2.
// Demo passwords are for local demonstration only – they are not real credentials.
const mongoose = require("mongoose");
const User = require("../src/models/User");
const Project = require("../src/models/Project");
const Review = require("../src/models/Review");
const projects = require("./seed-projects.json");

const DEMO_PASSWORDS = { admin: "Admin#2026", reviewer: "Review#2026", student: "Student#2026" };

const STAFF = [
  { name: "Imran Haider", email: "admin@example.edu", role: "admin" },
  { name: "Sana Mir", email: "reviewer@example.edu", role: "reviewer" },
  { name: "Kamran Javed", email: "recruiter@example.edu", role: "reviewer" }
];

// Each project is owned by its first team member, who gets a student account.
const emailFor = (name) => `${name.split(" ")[0].toLowerCase()}@example.edu`;

const REVIEWS = [
  ["reviewer@example.edu", "CampusEats", 5, "Clear problem statement and a polished ordering flow. The pickup slots solve a real queue issue."],
  ["recruiter@example.edu", "CampusEats", 4, "Good full-stack fundamentals. Would like to see load testing for lunch-hour traffic."],
  ["reviewer@example.edu", "Pixel Quest", 4, "Solid collision handling and a fun level editor. Add an accessibility mode for keyboard-only play."],
  ["recruiter@example.edu", "Urdu Sentiment Analyzer", 5, "Strong dataset work and honest evaluation of errors. Exactly the kind of project we look for."],
  ["reviewer@example.edu", "Shuttle Tracker", 3, "Useful idea; offline caching works. Arrival estimates need validation against real timings."]
];

async function seedDatabase({ reset = true, log = console.log } = {}) {
  if (reset) {
    await Promise.all([User.deleteMany({}), Project.deleteMany({}), Review.deleteMany({})]);
  } else if (await Project.estimatedDocumentCount()) {
    log("Database already has data – run with --reset to reload.");
    return null;
  }
  await Promise.all([User.init(), Project.init(), Review.init()]);

  const users = new Map();
  const addUser = async ({ name, email, role }) => {
    const u = new User({ name, email, role });
    await u.setPassword(DEMO_PASSWORDS[role]);
    await u.save();
    users.set(email, u);
    return u;
  };
  for (const s of STAFF) await addUser(s);
  for (const p of projects) {
    const email = emailFor(p.members[0]);
    if (!users.has(email)) await addUser({ name: p.members[0], email, role: "student" });
  }

  const byTitle = new Map();
  for (const p of projects) {
    const doc = new Project({
      title: p.title, category: p.category, semester: p.semester, course: p.course, summary: p.summary,
      tags: p.tags, members: p.members, email: p.email, repo: p.repo, demo: p.demo, likes: p.likes,
      owner: users.get(emailFor(p.members[0]))._id
    });
    await doc.validate(); // same schema rules as the API
    const created = new Date(`${p.added}T09:00:00Z`);
    await Project.collection.insertOne({ ...doc.toObject({ virtuals: false }), createdAt: created, updatedAt: created });
    byTitle.set(p.title, doc._id);
  }

  for (const [email, title, rating, comment] of REVIEWS) {
    await Review.create({ project: byTitle.get(title), reviewer: users.get(email)._id, rating, comment });
  }
  for (const id of new Set(REVIEWS.map(([, t]) => byTitle.get(t)))) await Review.refreshProjectRating(id);

  log(`Seeded ${users.size} users, ${projects.length} projects and ${REVIEWS.length} reviews.`);
  return { users, byTitle };
}

module.exports = { seedDatabase, DEMO_PASSWORDS, STAFF, emailFor, mongoose };
