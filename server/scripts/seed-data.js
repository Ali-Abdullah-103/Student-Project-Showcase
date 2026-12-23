// Demo data for the group project. The 8 published projects are the fictional records from Assignments 1–3.
// Demo passwords are for local demonstration only – they are not real credentials.
const mongoose = require("mongoose");
const User = require("../src/models/User");
const Project = require("../src/models/Project");
const Review = require("../src/models/Review");
const Report = require("../src/models/Report");
const projects = require("./seed-projects.json");

const DEMO_PASSWORDS = { admin: "Admin#2026", moderator: "Moderate#2026", reviewer: "Review#2026", student: "Student#2026" };

const STAFF = [
  { name: "Imran Haider", email: "admin@example.edu", role: "admin" },
  { name: "Nadia Qureshi", email: "moderator@example.edu", role: "moderator" },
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

// Group project: two submissions still in the moderation workflow (not public).
const UNPUBLISHED = [
  {
    title: "Hostel Laundry Booker", category: "Web App", semester: "Fall 2026", course: "CS344",
    summary: "Book a washing machine slot in the hostel laundry room and get told when your cycle is done.",
    tags: ["React", "Express", "MongoDB"], members: ["Hamza Tariq", "Bilal Ahmed"], email: "laundry@example.edu",
    repo: "https://github.com/demo-student/laundry-booker", demo: "", status: "pending", owner: "hamza@example.edu"
  },
  {
    title: "Quiz Blitz", category: "Game", semester: "Fall 2026", course: "SE312",
    summary: "Multiplayer trivia game for revision sessions. Teachers upload question packs and students compete live.",
    tags: ["Unity", "C#"], members: ["Zainab Noor"], email: "quizblitz@example.edu",
    repo: "", demo: "", status: "rejected", owner: "zainab@example.edu",
    note: "Please add a repository link and a longer description of what you built yourself."
  }
];

// Group project: extra student accounts that are team members (not owners).
const MEMBER_ACCOUNTS = ["Sana Iqbal", "Mahnoor Ali"];

// Group project: team roles, contribution statements and invitations.
// status "accepted" needs an account; "invited" links the account but waits for it to accept.
const TEAM = {
  CampusEats: {
    "Hamza Tariq": { role: "Backend and team lead", contribution: "Designed the order API and pickup-slot rules; set up CI and deployment.", evidence: "https://github.com/demo-student/campuseats/pulls?q=author%3Ahamza" },
    "Sana Iqbal": { role: "Frontend", contribution: "Built the menu and checkout screens and ran the usability tests with ten students.", evidence: "https://github.com/demo-student/campuseats/pulls?q=author%3Asana", status: "accepted" }
  },
  LeafScan: {
    "Usman Raza": { role: "ML lead", contribution: "Collected and labelled the leaf dataset and fine-tuned the CNN." },
    "Mahnoor Ali": { role: "Mobile app", status: "invited" }
  },
  "Hostel Laundry Booker": {
    "Hamza Tariq": { role: "Full stack" },
    "Bilal Ahmed": { role: "UI design", status: "invited" }
  }
};

/** Member entries for a project: owner confirmed, others as given in TEAM (default: name only). */
function membersFor(title, names, users, ownerEmail) {
  return names.map((name) => {
    const extra = TEAM[title]?.[name] || {};
    const email = emailFor(name);
    const account = users.get(email);
    const isOwner = email === ownerEmail;
    const status = isOwner ? "accepted" : account && extra.status ? extra.status : "listed";
    return {
      name,
      role: extra.role || "",
      contribution: extra.contribution || "",
      evidence: extra.evidence || "",
      status,
      user: status === "listed" ? null : account._id,
      inviteEmail: status === "invited" ? email : ""
    };
  });
}

// Group project: public profiles (opt-in). Areeba and Kamran keep theirs private to show the default.
const gh = (u) => `https://github.com/${u}`;
const PROFILES = {
  "hamza@example.edu": { headline: "Full-stack student developer", bio: "Final-year CS student. I like turning campus annoyances into small web apps.", skills: ["Node.js", "Express", "MongoDB", "React"], links: { github: gh("hamza-demo") } },
  "sana@example.edu": { headline: "Frontend and accessibility", bio: "I build interfaces that work with a keyboard and a screen reader first.", skills: ["React", "CSS", "Accessibility", "Figma"], links: { github: gh("sana-demo"), website: "https://sana.example.app" } },
  "usman@example.edu": { headline: "Machine learning for agriculture", bio: "Working on computer vision for crop disease detection.", skills: ["Python", "TensorFlow", "Computer Vision"], links: { github: gh("usman-demo") } },
  "zainab@example.edu": { headline: "Mobile developer (Android)", bio: "Kotlin, offline-first apps and maps.", skills: ["Kotlin", "Android", "Firebase"] },
  "ahmed@example.edu": { headline: "Game developer", bio: "Pixel art, level editors and a lot of collision bugs.", skills: ["JavaScript", "Canvas", "Game Design"], links: { github: gh("ahmed-demo") } },
  "bilal@example.edu": { headline: "IoT and embedded systems", bio: "Sensors, microcontrollers and dashboards.", skills: ["Arduino", "C++", "MQTT"] },
  "maryam@example.edu": { headline: "Data visualisation", bio: "Charts that explain load-shedding schedules to everyone.", skills: ["D3.js", "Python", "Data Visualization"] },
  "rida@example.edu": { headline: "Product-minded web developer", bio: "Matching students with study partners.", skills: ["React", "Node.js", "UX Research"] },
  "mahnoor@example.edu": { headline: "Mobile and ML", bio: "Building the LeafScan phone app.", skills: ["Flutter", "Python"] },
  "reviewer@example.edu": { headline: "Faculty reviewer – Web Engineering", bio: "I review projects for usability, security and code quality.", skills: ["Web Engineering", "Security", "Usability"] },
  "areeba@example.edu": { headline: "NLP for Urdu", skills: ["Python", "NLP"], public: false },
  "recruiter@example.edu": { headline: "Industry recruiter", public: false }
};

// An open content report for the moderation queue demo.
const REPORTS = [["recruiter@example.edu", "Shuttle Tracker", "Broken or unsafe links", "The demo link opens an unrelated page."]];

async function seedDatabase({ reset = true, log = console.log } = {}) {
  if (reset) {
    await Promise.all([User.deleteMany({}), Project.deleteMany({}), Review.deleteMany({}), Report.deleteMany({})]);
  } else if (await Project.estimatedDocumentCount()) {
    log("Database already has data – run with --reset to reload.");
    return null;
  }
  await Promise.all([User.init(), Project.init(), Review.init(), Report.init()]);

  const users = new Map();
  const addUser = async ({ name, email, role }) => {
    const { public: isPublic = true, ...profile } = PROFILES[email] || { public: false };
    const u = new User({ name, email, role, ...profile, profilePublic: isPublic });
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
  for (const name of MEMBER_ACCOUNTS) await addUser({ name, email: emailFor(name), role: "student" });

  const byTitle = new Map();
  for (const p of projects) {
    const doc = new Project({
      title: p.title, category: p.category, semester: p.semester, course: p.course, summary: p.summary,
      tags: p.tags, members: membersFor(p.title, p.members, users, emailFor(p.members[0])), email: p.email, repo: p.repo, demo: p.demo, likes: p.likes,
      owner: users.get(emailFor(p.members[0]))._id, status: "approved"
    });
    doc.log("submitted", doc.owner, { to: "pending" });
    doc.log("approved", users.get("moderator@example.edu")._id, { from: "pending", to: "approved" });
    await doc.validate(); // same schema rules as the API
    const created = new Date(`${p.added}T09:00:00Z`);
    doc.history.forEach((h, i) => { h.at = new Date(created.getTime() + i * 86400000); }); // approved a day later
    await Project.collection.insertOne({ ...doc.toObject({ virtuals: false }), createdAt: created, updatedAt: created });
    byTitle.set(p.title, doc._id);
  }

  const moderator = users.get("moderator@example.edu")._id;
  for (const u of UNPUBLISHED) {
    const { owner, note, ...fields } = u;
    const doc = new Project({
      ...fields, members: membersFor(u.title, u.members, users, owner), owner: users.get(owner)._id, moderationNote: note || ""
    });
    doc.log("submitted", doc.owner, { to: "pending" });
    if (u.status === "rejected") doc.log("rejected", moderator, { from: "pending", to: "rejected", note });
    await doc.save();
    byTitle.set(u.title, doc._id);
  }

  for (const [email, title, reason, details] of REPORTS) {
    await Report.create({ project: byTitle.get(title), reporter: users.get(email)._id, reason, details });
  }

  for (const [email, title, rating, comment] of REVIEWS) {
    await Review.create({ project: byTitle.get(title), reviewer: users.get(email)._id, rating, comment });
  }
  for (const id of new Set(REVIEWS.map(([, t]) => byTitle.get(t)))) await Review.refreshProjectRating(id);

  log(`Seeded ${users.size} users, ${projects.length + UNPUBLISHED.length} projects (${UNPUBLISHED.length} awaiting moderation), ${REVIEWS.length} reviews and ${REPORTS.length} report.`);
  return { users, byTitle };
}

module.exports = { seedDatabase, DEMO_PASSWORDS, STAFF, emailFor, mongoose };
