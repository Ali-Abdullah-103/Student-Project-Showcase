// API tests: normal operations and unauthorized/invalid operations.
// Runs against a throw-away in-memory MongoDB, seeded with the demo data.
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-only-used-in-automated-tests";

const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { createApp } = require("../src/app");
const User = require("../src/models/User");
const Project = require("../src/models/Project");
const { seedDatabase, DEMO_PASSWORDS } = require("../scripts/seed-data");

let mongod;
let app;
let seeded;

const validProject = {
  title: "Test Garden",
  category: "Web App",
  semester: "Fall 2026",
  course: "cs344",
  summary: "A small project used by the automated tests to exercise the API.",
  tags: ["React", "Express", "MongoDB"],
  members: ["Hamza Tariq", "Zoë Ahmed"],
  email: "test@example.edu",
  repo: "https://github.com/demo/test",
  demo: "https://test.example.app"
};

async function loginAs(email, role) {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/login").send({ email, password: DEMO_PASSWORDS[role] });
  expect(res.status).toBe(200);
  return agent;
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri("sps_test"));
  app = createApp();
});

beforeEach(async () => {
  seeded = await seedDatabase({ log: () => {} });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("Authentication", () => {
  test("register creates a student account, stores a bcrypt hash and sets an HttpOnly cookie", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "New Student", email: "New@Example.edu", password: "abc12345" });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: "new@example.edu", role: "student" });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.headers["set-cookie"][0]).toMatch(/sps_token=.*HttpOnly.*SameSite=Strict/i);
    const stored = await User.findOne({ email: "new@example.edu" }).select("+passwordHash");
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(stored.passwordHash).not.toContain("abc12345");
  });

  test("register ignores a requested admin role (no privilege escalation)", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "Sneaky User", email: "sneaky@example.edu", password: "abc12345", role: "admin" });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("student");
  });

  test("register rejects a weak password and a duplicate email", async () => {
    const weak = await request(app).post("/api/auth/register").send({ name: "Weak Pass", email: "weak@example.edu", password: "short" });
    expect(weak.status).toBe(422);
    expect(weak.body.errors.password).toBeDefined();
    const dup = await request(app).post("/api/auth/register").send({ name: "Copy Cat", email: "hamza@example.edu", password: "abc12345" });
    expect(dup.status).toBe(409);
  });

  test("login with a wrong password returns 401 with a generic message", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "hamza@example.edu", password: "wrong-pass1" });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Incorrect email or password.");
  });

  test("/me returns 401 without a cookie and the user with one; a tampered token is rejected", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    const agent = await loginAs("hamza@example.edu", "student");
    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.name).toBe("Hamza Tariq");
    const forged = await request(app).get("/api/auth/me").set("Cookie", "sps_token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.bad");
    expect(forged.status).toBe(401);
  });
});

describe("Projects – normal operations", () => {
  test("GET /api/projects lists the 8 seeded projects with the Featured rule computed", async () => {
    const res = await request(app).get("/api/projects");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(8);
    const leaf = res.body.data.find((p) => p.title === "LeafScan");
    expect(leaf.featured).toBe(false); // repo but no demo
    expect(res.body.data[0]).not.toHaveProperty("likedBy");
    expect(res.body.data[0]).not.toHaveProperty("titleKey");
  });

  test("search and filters: keyword, category, featured, tag and sort", async () => {
    const q = await request(app).get("/api/projects").query({ q: "urdu sentiment" });
    expect(q.body.data.map((p) => p.title)).toEqual(["Urdu Sentiment Analyzer"]);
    const ml = await request(app).get("/api/projects").query({ category: "Machine Learning" });
    expect(ml.body.data.every((p) => p.category === "Machine Learning")).toBe(true);
    const featured = await request(app).get("/api/projects").query({ featured: "true" });
    expect(featured.body.data.every((p) => p.featured)).toBe(true);
    const tag = await request(app).get("/api/projects").query({ tag: "javascript" });
    expect(tag.body.data.length).toBeGreaterThan(0);
    const liked = await request(app).get("/api/projects").query({ sort: "likes" });
    expect(liked.body.data[0].title).toBe("Pixel Quest");
  });

  test("regex characters in search are treated as plain text", async () => {
    const res = await request(app).get("/api/projects").query({ q: ".*(" });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });

  test("a student creates (201), updates (200) and deletes (204) their own project", async () => {
    const agent = await loginAs("hamza@example.edu", "student");
    const created = await agent.post("/api/projects").send(validProject);
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ course: "CS344", featured: true, mine: true, canEdit: true });
    const id = created.body.data.id;

    const updated = await agent.put(`/api/projects/${id}`).send({ ...validProject, title: "Test Garden v2", demo: "" });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ title: "Test Garden v2", featured: false });

    expect((await agent.delete(`/api/projects/${id}`)).status).toBe(204);
    expect((await request(app).get(`/api/projects/${id}`)).status).toBe(404);
  });

  test("likes toggle once per account", async () => {
    const agent = await loginAs("zainab@example.edu", "student");
    const id = seeded.byTitle.get("LeafScan").toString();
    const first = await agent.post(`/api/projects/${id}/like`);
    expect(first.body.data).toMatchObject({ likes: 58, likedByMe: true });
    const second = await agent.post(`/api/projects/${id}/like`);
    expect(second.body.data).toMatchObject({ likes: 57, likedByMe: false });
  });

  test("stats summary aggregates categories, tags and totals", async () => {
    const res = await request(app).get("/api/stats");
    expect(res.status).toBe(200);
    expect(res.body.data.totals).toMatchObject({ projects: 8, featured: 5, reviews: 5 });
    expect(res.body.data.byCategory).toHaveLength(6);
    expect(res.body.data.mostLiked.title).toBe("Pixel Quest");
  });
});

describe("Projects – validation and assigned rules", () => {
  test("invalid or missing input -> 422 with field errors", async () => {
    const agent = await loginAs("hamza@example.edu", "student");
    const res = await agent.post("/api/projects").send({ title: "ab", category: "Nope", members: "A1,B,C,D,E" });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.errors)).toEqual(expect.arrayContaining(["title", "category", "semester", "course", "summary", "tags", "members", "email"]));
  });

  test("rule: a team of 5 is rejected", async () => {
    const agent = await loginAs("hamza@example.edu", "student");
    const res = await agent.post("/api/projects").send({ ...validProject, members: ["Ali One", "Ali Two", "Ali Three", "Ali Four", "Ali Five"] });
    expect(res.status).toBe(422);
    expect(res.body.errors.members).toMatch(/1–4/);
  });

  test("rule: duplicate title in the same semester -> 409 (case-insensitive); other semester is fine", async () => {
    const agent = await loginAs("hamza@example.edu", "student");
    const dup = await agent.post("/api/projects").send({ ...validProject, title: "  campuseats " });
    expect(dup.status).toBe(409);
    expect(dup.body.errors.title).toBeDefined();
    const other = await agent.post("/api/projects").send({ ...validProject, title: "CampusEats", semester: "Spring 2026" });
    expect(other.status).toBe(201);
  });

  test("javascript: URLs and non-GitHub repos are rejected", async () => {
    const agent = await loginAs("hamza@example.edu", "student");
    const res = await agent.post("/api/projects").send({ ...validProject, demo: "javascript:alert(1)", repo: "https://evil.example/x/y" });
    expect(res.status).toBe(422);
    expect(res.body.errors).toHaveProperty("demo");
    expect(res.body.errors).toHaveProperty("repo");
  });

  test("malformed JSON -> 400, invalid id -> 400, unknown id -> 404", async () => {
    const agent = await loginAs("hamza@example.edu", "student");
    const bad = await agent.post("/api/projects").set("Content-Type", "application/json").send("{bad json");
    expect(bad.status).toBe(400);
    expect((await request(app).get("/api/projects/abc")).status).toBe(400);
    expect((await request(app).get(`/api/projects/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
  });

  test("NoSQL-injection style values are rejected, not executed", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: { $ne: "" }, password: { $ne: "" } });
    expect(res.status).toBe(422);
  });
});

describe("Authorization – unauthorized operations", () => {
  const someId = () => seeded.byTitle.get("CampusEats").toString(); // owned by Hamza

  test("anonymous users cannot create, edit, delete or like -> 401", async () => {
    expect((await request(app).post("/api/projects").send(validProject)).status).toBe(401);
    expect((await request(app).put(`/api/projects/${someId()}`).send(validProject)).status).toBe(401);
    expect((await request(app).delete(`/api/projects/${someId()}`)).status).toBe(401);
    expect((await request(app).post(`/api/projects/${someId()}/like`)).status).toBe(401);
  });

  test("a student cannot edit or delete another student's project -> 403", async () => {
    const agent = await loginAs("zainab@example.edu", "student");
    expect((await agent.put(`/api/projects/${someId()}`).send(validProject)).status).toBe(403);
    expect((await agent.delete(`/api/projects/${someId()}`)).status).toBe(403);
    expect(await Project.exists({ _id: someId() })).toBeTruthy();
  });

  test("an admin can moderate (edit and delete) any project", async () => {
    const admin = await loginAs("admin@example.edu", "admin");
    const res = await admin.put(`/api/projects/${someId()}`).send({ ...validProject, title: "CampusEats (moderated)" });
    expect(res.status).toBe(200);
    expect(res.body.data.canEdit).toBe(true);
    expect((await admin.delete(`/api/projects/${someId()}`)).status).toBe(204);
  });

  test("reviewers cannot submit projects -> 403", async () => {
    const reviewer = await loginAs("reviewer@example.edu", "reviewer");
    expect((await reviewer.post("/api/projects").send(validProject)).status).toBe(403);
  });

  test("a state-changing request from a foreign Origin is blocked -> 403", async () => {
    const agent = await loginAs("hamza@example.edu", "student");
    const res = await agent.post("/api/projects").set("Origin", "https://evil.example").send(validProject);
    expect(res.status).toBe(403);
  });

  test("non-admins cannot list users or change roles -> 403", async () => {
    const student = await loginAs("hamza@example.edu", "student");
    expect((await student.get("/api/users")).status).toBe(403);
    const target = await User.findOne({ email: "zainab@example.edu" });
    expect((await student.patch(`/api/users/${target._id}/role`).send({ role: "admin" })).status).toBe(403);
  });

  test("an admin can promote a student to reviewer; the new role applies immediately", async () => {
    const admin = await loginAs("admin@example.edu", "admin");
    const target = await User.findOne({ email: "zainab@example.edu" });
    const res = await admin.patch(`/api/users/${target._id}/role`).send({ role: "reviewer" });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe("reviewer");
  });
});

describe("Reviews (new feature)", () => {
  const leafId = () => seeded.byTitle.get("LeafScan").toString();

  test("a reviewer posts feedback (201) and the project's average rating updates", async () => {
    const reviewer = await loginAs("reviewer@example.edu", "reviewer");
    const res = await reviewer.post(`/api/projects/${leafId()}/reviews`).send({ rating: 4, comment: "Good model accuracy; add a demo link." });
    expect(res.status).toBe(201);
    const project = await request(app).get(`/api/projects/${leafId()}`);
    expect(project.body.data).toMatchObject({ ratingAvg: 4, ratingCount: 1 });
    expect(project.body.data.reviews).toHaveLength(1);
  });

  test("the same reviewer cannot review twice -> 409; bad rating -> 422", async () => {
    const reviewer = await loginAs("reviewer@example.edu", "reviewer");
    const campus = seeded.byTitle.get("CampusEats").toString(); // already reviewed in seed data
    expect((await reviewer.post(`/api/projects/${campus}/reviews`).send({ rating: 5, comment: "Second review attempt here." })).status).toBe(409);
    expect((await reviewer.post(`/api/projects/${leafId()}/reviews`).send({ rating: 9, comment: "x" })).status).toBe(422);
  });

  test("students cannot write reviews -> 403", async () => {
    const student = await loginAs("zainab@example.edu", "student");
    expect((await student.post(`/api/projects/${leafId()}/reviews`).send({ rating: 5, comment: "Rating my friend's project." })).status).toBe(403);
  });

  test("review queue lists only projects the reviewer has not reviewed", async () => {
    const reviewer = await loginAs("reviewer@example.edu", "reviewer");
    const res = await reviewer.get("/api/reviews/queue");
    expect(res.status).toBe(200);
    expect(res.body.reviewedCount).toBe(3);
    expect(res.body.data).toHaveLength(5);
  });

  test("only the author or an admin can delete a review", async () => {
    const recruiter = await loginAs("recruiter@example.edu", "reviewer");
    const reviewer = await loginAs("reviewer@example.edu", "reviewer");
    const campus = seeded.byTitle.get("CampusEats").toString();
    const { body } = await request(app).get(`/api/projects/${campus}`);
    const sanaReview = body.data.reviews.find((r) => r.reviewer.name === "Sana Mir");
    expect((await recruiter.delete(`/api/reviews/${sanaReview.id}`)).status).toBe(403);
    expect((await reviewer.delete(`/api/reviews/${sanaReview.id}`)).status).toBe(204);
    const after = await request(app).get(`/api/projects/${campus}`);
    expect(after.body.data).toMatchObject({ ratingAvg: 4, ratingCount: 1 });
  });
});

describe("Moderation workflow (group project)", () => {
  test("a student's new submission is pending: hidden from the public, visible to its owner", async () => {
    const student = await loginAs("hamza@example.edu", "student");
    const created = await student.post("/api/projects").send(validProject);
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe("pending");
    const id = created.body.data.id;

    const list = await request(app).get("/api/projects");
    expect(list.body.data.map((p) => p.id)).not.toContain(id);
    expect((await request(app).get(`/api/projects/${id}`)).status).toBe(404);
    const other = await loginAs("zainab@example.edu", "student");
    expect((await other.get(`/api/projects/${id}`)).status).toBe(404);

    const own = await student.get(`/api/projects/${id}`);
    expect(own.status).toBe(200);
    expect(own.body.data.history[0]).toMatchObject({ action: "submitted", to: "pending", by: "Hamza Tariq" });
    const mine = await student.get("/api/projects").query({ mine: "true" });
    expect(mine.body.data.map((p) => p.id)).toContain(id);
  });

  test("seeded unpublished projects are not counted in public stats", async () => {
    const res = await request(app).get("/api/stats");
    expect(res.body.data.totals.projects).toBe(8);
  });

  test("a moderator approves a pending project; it becomes public and the decision is audited", async () => {
    const mod = await loginAs("moderator@example.edu", "moderator");
    const id = seeded.byTitle.get("Hostel Laundry Booker").toString();
    const res = await mod.patch(`/api/projects/${id}/status`).send({ status: "approved" });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("approved");
    expect(res.body.data.history[0]).toMatchObject({ action: "approved", from: "pending", to: "approved", by: "Nadia Qureshi" });
    const pub = await request(app).get(`/api/projects/${id}`);
    expect(pub.status).toBe(200);
    expect(pub.body.data).not.toHaveProperty("history"); // audit trail is not public
    expect(pub.body.data).not.toHaveProperty("moderationNote");
  });

  test("rejecting needs a reason (422) and impossible transitions are refused (409)", async () => {
    const mod = await loginAs("moderator@example.edu", "moderator");
    const pending = seeded.byTitle.get("Hostel Laundry Booker").toString();
    const noReason = await mod.patch(`/api/projects/${pending}/status`).send({ status: "rejected" });
    expect(noReason.status).toBe(422);
    expect(noReason.body.errors.note).toBeDefined();
    const approved = seeded.byTitle.get("CampusEats").toString();
    expect((await mod.patch(`/api/projects/${approved}/status`).send({ status: "pending" })).status).toBe(409);
    expect((await mod.patch(`/api/projects/${approved}/status`).send({ status: "approved" })).status).toBe(409);
  });

  test("students and reviewers cannot moderate or list unpublished projects -> 403; anonymous -> 401", async () => {
    const id = seeded.byTitle.get("Hostel Laundry Booker").toString();
    expect((await request(app).patch(`/api/projects/${id}/status`).send({ status: "approved" })).status).toBe(401);
    const owner = await loginAs("hamza@example.edu", "student");
    expect((await owner.patch(`/api/projects/${id}/status`).send({ status: "approved" })).status).toBe(403);
    expect((await owner.get("/api/projects").query({ status: "pending" })).status).toBe(403);
    const reviewer = await loginAs("reviewer@example.edu", "reviewer");
    expect((await reviewer.get("/api/moderation/queue")).status).toBe(403);
  });

  test("editing a rejected project resubmits it for moderation", async () => {
    const owner = await loginAs("zainab@example.edu", "student");
    const id = seeded.byTitle.get("Quiz Blitz").toString();
    const before = await owner.get(`/api/projects/${id}`);
    expect(before.body.data).toMatchObject({ status: "rejected", moderationNote: expect.stringMatching(/repository/) });
    const body = { ...validProject, title: "Quiz Blitz", members: ["Zainab Noor"], repo: "https://github.com/demo/quiz-blitz" };
    const res = await owner.put(`/api/projects/${id}`).send(body);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("pending");
    const after = await owner.get(`/api/projects/${id}`);
    expect(after.body.data.history[0]).toMatchObject({ action: "resubmitted", from: "rejected", to: "pending" });
  });

  test("unpublished projects cannot be liked or reviewed -> 409 / 404", async () => {
    const owner = await loginAs("hamza@example.edu", "student");
    const id = seeded.byTitle.get("Hostel Laundry Booker").toString();
    expect((await owner.post(`/api/projects/${id}/like`)).status).toBe(409);
    const reviewer = await loginAs("reviewer@example.edu", "reviewer");
    expect((await reviewer.post(`/api/projects/${id}/reviews`).send({ rating: 4, comment: "Looks promising so far." })).status).toBe(404);
  });
});

describe("Content reports (group project)", () => {
  const campus = () => seeded.byTitle.get("CampusEats").toString(); // owned by Hamza

  test("a user reports a project once (201, then 409); invalid reason -> 422; own project -> 403", async () => {
    const zainab = await loginAs("zainab@example.edu", "student");
    const ok = await zainab.post(`/api/projects/${campus()}/reports`).send({ reason: "Spam or advertising", details: "Links to a food delivery advert." });
    expect(ok.status).toBe(201);
    expect((await zainab.post(`/api/projects/${campus()}/reports`).send({ reason: "Spam or advertising" })).status).toBe(409);
    expect((await zainab.post(`/api/projects/${campus()}/reports`).send({ reason: "Because" })).status).toBe(422);
    const hamza = await loginAs("hamza@example.edu", "student");
    expect((await hamza.post(`/api/projects/${campus()}/reports`).send({ reason: "Other", details: "Reporting my own project." })).status).toBe(403);
    expect((await request(app).post(`/api/projects/${campus()}/reports`).send({ reason: "Other" })).status).toBe(401);
  });

  test("the moderation queue lists pending submissions and open reports", async () => {
    const mod = await loginAs("moderator@example.edu", "moderator");
    const res = await mod.get("/api/moderation/queue");
    expect(res.status).toBe(200);
    expect(res.body.data.pending.map((p) => p.title)).toEqual(["Hostel Laundry Booker"]);
    expect(res.body.data.reports).toHaveLength(1);
    expect(res.body.data.reports[0]).toMatchObject({ reason: "Broken or unsafe links", project: { title: "Shuttle Tracker" } });
    expect(res.body.data.counts).toMatchObject({ pending: 1, approved: 8, rejected: 1, hidden: 0, openReports: 1 });
  });

  test("resolving a report can hide the project; a closed report cannot be closed again (409)", async () => {
    const mod = await loginAs("moderator@example.edu", "moderator");
    const queue = await mod.get("/api/moderation/queue");
    const report = queue.body.data.reports[0];
    const res = await mod.patch(`/api/moderation/reports/${report.id}`).send({ status: "resolved", resolution: "Demo link is unrelated; hidden until fixed.", hideProject: true });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ projectHidden: true, data: { status: "resolved", resolvedBy: "Nadia Qureshi" } });
    expect((await request(app).get(`/api/projects/${report.project.id}`)).status).toBe(404);
    const again = await mod.patch(`/api/moderation/reports/${report.id}`).send({ status: "dismissed", resolution: "Second try." });
    expect(again.status).toBe(409);
    // the team sees why it was hidden
    const owner = await loginAs("zainab@example.edu", "student");
    const own = await owner.get(`/api/projects/${report.project.id}`);
    expect(own.body.data).toMatchObject({ status: "hidden", moderationNote: expect.stringMatching(/unrelated/) });
  });

  test("moderators may delete any review (moderation) but cannot delete projects", async () => {
    const mod = await loginAs("moderator@example.edu", "moderator");
    const { body } = await request(app).get(`/api/projects/${campus()}`);
    expect((await mod.delete(`/api/reviews/${body.data.reviews[0].id}`)).status).toBe(204);
    expect((await mod.delete(`/api/projects/${campus()}`)).status).toBe(403);
  });
});

describe("Team membership and contribution evidence (group project)", () => {
  const campus = () => seeded.byTitle.get("CampusEats").toString(); // Hamza (owner) + Sana (confirmed)
  const teamProject = (members) => ({ ...validProject, members });

  test("the owner listed by name is confirmed automatically; other names stay unlinked", async () => {
    const hamza = await loginAs("hamza@example.edu", "student");
    const res = await hamza.post("/api/projects").send(validProject); // members: Hamza Tariq, Zoë Ahmed
    expect(res.status).toBe(201);
    expect(res.body.data.members).toEqual([
      expect.objectContaining({ name: "Hamza Tariq", status: "accepted", isMe: true }),
      expect.objectContaining({ name: "Zoë Ahmed", status: "listed", userId: null })
    ]);
  });

  test("an invited account sees the invitation, can open the pending project and accept it", async () => {
    const hamza = await loginAs("hamza@example.edu", "student");
    const created = await hamza.post("/api/projects").send(teamProject([
      { name: "Hamza Tariq", role: "Lead" },
      { name: "Zainab Noor", email: "zainab@example.edu", role: "Testing" }
    ]));
    expect(created.status).toBe(201);
    const id = created.body.data.id;
    expect(created.body.data.members[1]).toMatchObject({ status: "invited", email: "zainab@example.edu" });

    const zainab = await loginAs("zainab@example.edu", "student");
    const inv = await zainab.get("/api/invitations");
    expect(inv.body.data).toEqual([expect.objectContaining({ project: expect.objectContaining({ id }), invitedBy: "Hamza Tariq", role: "Testing" })]);
    expect((await zainab.get(`/api/projects/${id}`)).status).toBe(200); // invitee may look before deciding
    expect((await zainab.put(`/api/projects/${id}`).send(validProject)).status).toBe(403); // not a member yet

    const accepted = await zainab.post(`/api/projects/${id}/team/respond`).send({ accept: true });
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.members[1]).toMatchObject({ status: "accepted", isMe: true });
    expect(accepted.body.data.history[0].action).toBe("member-joined");

    // a confirmed member can edit the project but not delete it, and sees it under "My projects"
    const edit = await zainab.put(`/api/projects/${id}`).send(teamProject([
      { name: "Hamza Tariq", role: "Lead" },
      { name: "Zainab Noor", email: "zainab@example.edu", role: "Testing and docs" }
    ]));
    expect(edit.status).toBe(200);
    expect(edit.body.data.members[1]).toMatchObject({ status: "accepted", role: "Testing and docs" });
    expect((await zainab.delete(`/api/projects/${id}`)).status).toBe(403);
    const mine = await zainab.get("/api/projects").query({ mine: "true" });
    expect(mine.body.data.map((p) => p.id)).toContain(id);
  });

  test("declining removes the member; answering twice -> 404", async () => {
    const bilal = await loginAs("bilal@example.edu", "student");
    const id = seeded.byTitle.get("Hostel Laundry Booker").toString(); // Bilal is invited in the seed data
    const res = await bilal.post(`/api/projects/${id}/team/respond`).send({ accept: false });
    expect(res.status).toBe(200);
    expect(res.body.data.members.map((m) => m.name)).toEqual(["Hamza Tariq"]);
    expect((await bilal.post(`/api/projects/${id}/team/respond`).send({ accept: true })).status).toBe(404);
    expect((await bilal.get(`/api/projects/${id}`)).status).toBe(404); // pending project is private again
  });

  test("an invitation to an email without an account is claimed when that person registers", async () => {
    const hamza = await loginAs("hamza@example.edu", "student");
    const created = await hamza.post("/api/projects").send(teamProject([
      { name: "Hamza Tariq" },
      { name: "Newcomer Student", email: "newcomer@example.edu" }
    ]));
    expect(created.body.data.members[1]).toMatchObject({ status: "invited" });
    const agent = request.agent(app);
    expect((await agent.post("/api/auth/register").send({ name: "Newcomer Student", email: "newcomer@example.edu", password: "abc12345" })).status).toBe(201);
    const inv = await agent.get("/api/invitations");
    expect(inv.body.data.map((i) => i.project.id)).toEqual([created.body.data.id]);
  });

  test("confirmed members write their own contribution; others cannot overwrite it", async () => {
    const sana = await loginAs("sana@example.edu", "student");
    const res = await sana.patch(`/api/projects/${campus()}/team/me`).send({
      role: "Frontend", contribution: "Built every checkout screen and the accessibility fixes.", evidence: "https://github.com/demo-student/campuseats/commits?author=sana"
    });
    expect(res.status).toBe(200);
    expect((await sana.patch(`/api/projects/${campus()}/team/me`).send({ contribution: "Too short", evidence: "javascript:alert(1)" })).status).toBe(422);
    const zainab = await loginAs("zainab@example.edu", "student");
    expect((await zainab.patch(`/api/projects/${campus()}/team/me`).send({ contribution: "I was never on this team." })).status).toBe(403);

    // the owner re-saves the team with a different statement for Sana: it is ignored
    const hamza = await loginAs("hamza@example.edu", "student");
    const current = (await hamza.get(`/api/projects/${campus()}`)).body.data;
    const body = { ...current, members: current.members.map((m) => (m.name === "Sana Iqbal" ? { ...m, contribution: "Did nothing." } : m)) };
    const saved = await hamza.put(`/api/projects/${campus()}`).send(body);
    expect(saved.status).toBe(200);
    expect(saved.body.data.members.find((m) => m.name === "Sana Iqbal")).toMatchObject({ status: "accepted", contribution: expect.stringMatching(/checkout screen/) });
  });

  test("the public sees roles and contributions but never member emails", async () => {
    const res = await request(app).get(`/api/projects/${campus()}`);
    const sana = res.body.data.members.find((m) => m.name === "Sana Iqbal");
    expect(sana).toMatchObject({ status: "accepted", role: "Frontend", userId: expect.any(String) });
    res.body.data.members.forEach((m) => expect(m).not.toHaveProperty("email"));
    expect(JSON.stringify(res.body)).not.toContain("inviteEmail");
    const search = await request(app).get("/api/projects").query({ q: "sana iqbal" });
    expect(search.body.data.map((p) => p.title)).toEqual(["CampusEats"]);
  });

  test("a reviewer who is a confirmed team member cannot review that project", async () => {
    const admin = await loginAs("admin@example.edu", "admin");
    const sanaUser = await User.findOne({ email: "sana@example.edu" });
    await admin.patch(`/api/users/${sanaUser._id}/role`).send({ role: "reviewer" });
    const sana = await loginAs("sana@example.edu", "student");
    const res = await sana.post(`/api/projects/${campus()}/reviews`).send({ rating: 5, comment: "Rating my own team's work." });
    expect(res.status).toBe(403);
    const queue = await sana.get("/api/reviews/queue");
    expect(queue.body.data.map((p) => p.title)).not.toContain("CampusEats");
  });
});

describe("Public profiles (group project)", () => {
  test("search lists only public profiles, never emails, with published project counts", async () => {
    const res = await request(app).get("/api/profiles");
    expect(res.status).toBe(200);
    const names = res.body.data.map((p) => p.name);
    expect(names).toEqual(expect.arrayContaining(["Hamza Tariq", "Sana Iqbal", "Sana Mir"]));
    expect(names).not.toContain("Areeba Hassan"); // private profile
    expect(names).not.toContain("Imran Haider"); // admins are not listed
    expect(JSON.stringify(res.body)).not.toMatch(/@example\.edu/);
    const hamza = res.body.data.find((p) => p.name === "Hamza Tariq");
    expect(hamza.projects).toBe(1); // CampusEats; the pending laundry project is not counted
    const sana = res.body.data.find((p) => p.name === "Sana Iqbal");
    expect(sana.projects).toBe(1); // confirmed member of CampusEats
  });

  test("search by keyword and skill filter", async () => {
    const q = await request(app).get("/api/profiles").query({ q: "accessibility" });
    expect(q.body.data.map((p) => p.name)).toEqual(["Sana Iqbal"]);
    const skill = await request(app).get("/api/profiles").query({ skill: "react" });
    expect(skill.body.data.map((p) => p.name).sort()).toEqual(["Hamza Tariq", "Rida Fatima", "Sana Iqbal"]);
    const reviewers = await request(app).get("/api/profiles").query({ role: "reviewer" });
    expect(reviewers.body.data.map((p) => p.name)).toEqual(["Sana Mir"]);
    expect((await request(app).get("/api/profiles").query({ q: ".*" })).body.data).toHaveLength(0);
  });

  test("a profile page shows published projects with the person's own contribution", async () => {
    const sana = await User.findOne({ email: "sana@example.edu" });
    const res = await request(app).get(`/api/profiles/${sana._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).not.toHaveProperty("email");
    expect(res.body.data.projects).toEqual([
      expect.objectContaining({ title: "CampusEats", isOwner: false, role: "Frontend", contribution: expect.stringMatching(/checkout/) })
    ]);
    // the project page links confirmed members with public profiles
    const project = await request(app).get(`/api/projects/${seeded.byTitle.get("CampusEats")}`);
    expect(project.body.data.members.find((m) => m.name === "Sana Iqbal")).toMatchObject({ userId: String(sana._id), profilePublic: true });
  });

  test("private profiles are 404 to others but visible to their owner", async () => {
    const areeba = await User.findOne({ email: "areeba@example.edu" });
    expect((await request(app).get(`/api/profiles/${areeba._id}`)).status).toBe(404);
    const own = await loginAs("areeba@example.edu", "student");
    const res = await own.get(`/api/profiles/${areeba._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ isMe: true, profilePublic: false });
  });

  test("users edit their own profile; unsafe links and missing headline are rejected (422)", async () => {
    const agent = await loginAs("areeba@example.edu", "student");
    const bad = await agent.put("/api/profiles/me").send({
      profilePublic: true, headline: "", links: { github: "javascript:alert(1)", website: "ftp://x.example" }, skills: "a,b,c,d,e,f,g,h,i,j,k"
    });
    expect(bad.status).toBe(422);
    expect(Object.keys(bad.body.errors)).toEqual(expect.arrayContaining(["headline", "github", "website", "skills"]));
    const ok = await agent.put("/api/profiles/me").send({
      profilePublic: true, headline: "NLP for Urdu", bio: "Sentiment analysis.", skills: ["Python", "NLP"], links: { github: "https://github.com/areeba-demo" }
    });
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ profilePublic: true, skills: ["Python", "NLP"] });
    expect((await request(app).get("/api/profiles").query({ q: "urdu" })).body.data.map((p) => p.name)).toEqual(["Areeba Hassan"]);
    expect((await request(app).put("/api/profiles/me").send({ headline: "x" })).status).toBe(401);
  });

  test("new accounts start with a private profile", async () => {
    const agent = request.agent(app);
    const reg = await agent.post("/api/auth/register").send({ name: "Fresh Student", email: "fresh@example.edu", password: "abc12345" });
    expect(reg.body.user.profilePublic).toBe(false);
    expect((await request(app).get(`/api/profiles/${reg.body.user.id}`)).status).toBe(404);
  });
});

describe("Shortlist saved per account (group project)", () => {
  const idOf = (title) => seeded.byTitle.get(title).toString();

  test("each account has its own private shortlist; visitors must log in", async () => {
    expect((await request(app).get("/api/shortlist")).status).toBe(401);
    expect((await request(app).put(`/api/shortlist/${idOf("LeafScan")}`)).status).toBe(401);

    const hamza = await loginAs("hamza@example.edu", "student");
    const reviewer = await loginAs("reviewer@example.edu", "reviewer");
    const add = await hamza.put(`/api/shortlist/${idOf("LeafScan")}`);
    expect(add.status).toBe(200);
    expect(add.body.ids).toEqual([idOf("LeafScan")]);
    expect((await hamza.put(`/api/shortlist/${idOf("LeafScan")}`)).body.ids).toHaveLength(1); // saving twice is harmless

    const mine = await hamza.get("/api/shortlist");
    expect(mine.body.data.map((p) => p.title)).toEqual(["LeafScan"]);
    expect((await reviewer.get("/api/shortlist")).body).toEqual({ ids: [], data: [] });

    // the shortlist never leaks through account or profile output
    const me = await hamza.get("/api/auth/me");
    expect(me.body.user.shortlist).toBeUndefined();

    const del = await hamza.delete(`/api/shortlist/${idOf("LeafScan")}`);
    expect(del.status).toBe(200);
    expect(del.body.ids).toEqual([]);
    expect((await hamza.delete(`/api/shortlist/${idOf("LeafScan")}`)).status).toBe(200);
  });

  test("only projects the user can see may be saved", async () => {
    const reviewer = await loginAs("reviewer@example.edu", "reviewer");
    const hamza = await loginAs("hamza@example.edu", "student");
    const pending = idOf("Hostel Laundry Booker"); // Hamza's unpublished project
    expect((await reviewer.put(`/api/shortlist/${pending}`)).status).toBe(404);
    expect((await hamza.put(`/api/shortlist/${pending}`)).status).toBe(200); // the owner can
    expect((await reviewer.put("/api/shortlist/not-an-id")).status).toBe(400);
    expect((await reviewer.put("/api/shortlist/0123456789abcdef01234567")).status).toBe(404);
  });

  test("merge adds projects saved before login and skips invalid or hidden ones", async () => {
    const reviewer = await loginAs("reviewer@example.edu", "reviewer");
    const res = await reviewer.post("/api/shortlist/merge").send({
      ids: [idOf("LeafScan"), idOf("CampusEats"), idOf("LeafScan"), idOf("Hostel Laundry Booker"), "junk", "0123456789abcdef01234567"]
    });
    expect(res.status).toBe(200);
    expect(res.body.ids.sort()).toEqual([idOf("CampusEats"), idOf("LeafScan")].sort());
    expect((await reviewer.post("/api/shortlist/merge").send({ ids: "LeafScan" })).status).toBe(400);
    expect((await reviewer.post("/api/shortlist/merge").send({ ids: [1, 2] })).status).toBe(400);
  });

  test("deleted projects leave every shortlist; hidden ones stop showing", async () => {
    const reviewer = await loginAs("reviewer@example.edu", "reviewer");
    const admin = await loginAs("admin@example.edu", "admin");
    await reviewer.post("/api/shortlist/merge").send({ ids: [idOf("LeafScan"), idOf("CampusEats")] });

    expect((await admin.delete(`/api/projects/${idOf("LeafScan")}`)).status).toBe(204);
    expect((await User.findOne({ email: "reviewer@example.edu" }).select("+shortlist")).shortlist.map(String)).toEqual([idOf("CampusEats")]);

    const hide = await admin.patch(`/api/projects/${idOf("CampusEats")}/status`).send({ status: "hidden", note: "Copied code was reported." });
    expect(hide.status).toBe(200);
    const list = await reviewer.get("/api/shortlist");
    expect(list.body.data).toEqual([]); // still saved, but no longer visible to this reviewer
  });
});
