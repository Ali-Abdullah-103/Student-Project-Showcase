# Student Project Showcase – CS344 Group Project (React + Express + MongoDB)

- **Course:** CS344 Web Engineering
- **Idea:** #31 Student Project Showcase, extended from Assignment 3 (by Ali Abdullah Abbasi)
- **Live website:** https://student-project-showcase-cs344.netlify.app
- **Repository:** https://github.com/Ali-Abdullah-103/Student-Project-Showcase (branch `group-project`)
- **Branches:** `main` = A1 · `assignment-2` = A2 · `assignment-3` = A3 · **`group-project` = this project**

### Team

| Member | CMS ID |
|---|---|
| Ali Abdullah Abbasi | 515940 |
| Wasi Ullah | 517525 |
| Muhammad Ahmad | 509824 |

Students publish their semester projects; visitors browse, search and shortlist them; faculty reviewers and recruiters rate and comment on them. The group project turns the Assignment 3 app into a moderated showcase with **real team membership, per-member contribution evidence, moderation and searchable public profiles**.

## Users and rules

| Role | Can do |
|---|---|
| Visitor | Browse and search **published** projects and **public** profiles; shortlist in this browser (moved onto the account at login) |
| `student` | Submit projects (they start as *pending*); edit projects they own or are a **confirmed member** of; delete projects they own; accept/decline team invitations; write their own contribution statement; edit their profile; like; report |
| `reviewer` | Rate (1–5) and comment on published projects they are not on the team of; review queue; like; report |
| `moderator` | Approve / request changes / hide / restore projects; resolve or dismiss reports; delete reviews |
| `admin` | Everything, including editing/deleting any project and changing user roles |

New accounts are always `student`; only an admin can grant other roles. Every logged-in account has its own private **shortlist**, stored on the account so it follows the user to any device.

Rules carried over from A1–A3: a team has **1–4 members**; a title appears **once per semester** (case-insensitive, 409); a project is **Featured** only with both a GitHub repo and a live demo (computed, never stored).

## What the group project adds

| Added feature (idea #31) | What it does | Main code |
|---|---|---|
| **Project submissions + moderation** | New student projects are `pending` and invisible to the public. Moderators move them through a fixed set of allowed transitions (`pending → approved/rejected`, `approved → hidden/rejected`, `rejected/hidden → approved`); requesting changes or hiding needs a reason for the team. Editing a rejected project resubmits it. | `lib/constants.js` (`STATUS_TRANSITIONS`), `routes/projects.js` (`PATCH /:id/status`), `routes/moderation.js`, `ModerationPage.jsx` |
| **Content reports** | Logged-in users report a published project (one open report each). Moderators resolve (optionally hiding the project) or dismiss it. | `models/Report.js`, `routes/moderation.js`, `Moderation.jsx` |
| **Audit history** | Every submission, edit, resubmission, moderation decision, join and contribution update is recorded with who/when, visible only to the team and moderators. | `Project.history`, `project.log()` |
| **Team membership** | Members are entries with a name, role and status (`listed`, `invited`, `accepted`). Adding an email invites that account (or the future account registering with it). Confirmed members can edit the project and see it under *My projects*. | `lib/team.js`, `routes/projects.js` (`/team/respond`), `routes/invitations.js`, `TeamSection.jsx` |
| **Contribution evidence** | Each member has a contribution statement and an evidence link (commits, PRs…). Once a member confirms, **only they** can change their own statement. | `PATCH /projects/:id/team/me`, `buildTeam()` |
| **Searchable public profiles** | Opt-in profiles (private by default) with headline, bio, skills and links; search by keyword, skill and role; each profile lists the person's published projects and their own contributions. | `routes/profiles.js`, `PeoplePage.jsx`, `ProfilePage.jsx`, `MyProfilePage.jsx` |
| Reviewer feedback (from A3) | Now limited to published projects and blocked for the project's own team members. | `routes/projects.js`, `routes/reviews.js` |

## Course concepts in the app

| Concept | Where to see it |
|---|---|
| Client–server & REST | React (Vite) client calls the Express JSON API under `/api`; resources: projects, reviews, reports, invitations, profiles, users |
| HTTP methods & status codes | GET/POST/PUT/PATCH/DELETE; 200, 201 (+`Location`), 204, 400, 401, 403, 404, 409 (duplicates, impossible status changes, closed reports), 413, 422, 429, 500 |
| Async calls & UI states | `api.js` fetch wrapper, `useApi` (abort stale requests), loading / error / empty states, debounced search |
| Authentication & roles | bcrypt passwords, JWT in an HttpOnly SameSite=Strict cookie, `requireRole`, role re-read from DB on every request |
| Authorization & ownership | One place for the rules: `server/src/lib/access.js` (`canViewProject`, `canEditProject`, `canDeleteProject`, `isModerator`) |
| Validation | Every input validated on the server (`lib/validate.js`) and Mongoose schemas; the React forms repeat the checks for instant feedback |
| Data modelling | Embedded member sub-documents and history; references to users; unique and partial indexes; aggregation pipelines for stats, profile counts and moderation counts |
| Search | Escaped regular-expression search over projects (title, summary, course, tags, member names) and profiles (name, headline, bio, skills) |
| Safe output & privacy | React escapes text; only http(s) links; member/invite emails only sent to people who can edit the team; profiles never contain email; private profiles and unpublished projects return 404 |
| Accessibility | Labels, `aria-invalid`/`aria-describedby` errors, live regions, skip link, keyboard-usable controls, visible focus, reduced-motion support |

## Run locally

Requirements: **Node.js 20+**. MongoDB is only needed for Option B.

```bash
git clone -b group-project https://github.com/Ali-Abdullah-103/Student-Project-Showcase.git
cd Student-Project-Showcase
```

### Option A – quick demo (no MongoDB install)

Terminal 1 – API on http://localhost:4000 with a temporary in-memory MongoDB and demo data:
```bash
cd server
npm install
npm run dev:memory
```

Terminal 2 – React app on http://localhost:5173:
```bash
cd client
npm install
npm run dev
```

Open **http://localhost:5173**. Data resets whenever the API stops.

### Option B – persistent MongoDB (local or Atlas)

```bash
cd server
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
# edit .env: set MONGODB_URI and a long random JWT_SECRET
npm install
npm run seed -- --reset     # demo users, 10 projects (2 awaiting moderation), reviews, a report
npm run dev                 # API on :4000
```

Then start the client as in Option A.

### Demo accounts (seed data only – fictional)

| Role | Email | Password |
|---|---|---|
| Student | hamza@example.edu (also usman@, zainab@, ahmed@, bilal@, maryam@, rida@, areeba@, sana@, mahnoor@) | `Student#2026` |
| Reviewer | reviewer@example.edu, recruiter@example.edu | `Review#2026` |
| Moderator | moderator@example.edu | `Moderate#2026` |
| Admin | admin@example.edu | `Admin#2026` |

Things to try: log in as **moderator** → *Moderation* (approve *Hostel Laundry Booker*, resolve the report on *Shuttle Tracker*); as **bilal** → *Invitations* (accept or decline); as **sana** → *CampusEats* → *Edit my contribution*; as **zainab** → edit the rejected *Quiz Blitz* to resubmit it; anyone → *People*.

### Tests

```bash
cd server
npm test
```

57 Jest + Supertest tests run against a temporary in-memory MongoDB:
- **A3 behaviour:** register/login, project CRUD, filters, likes, stats, reviews, validation, injection attempts, 401/403/404/409/422 cases.
- **Moderation:** pending projects hidden from the public and other students; approve/reject with audit entries; reason required (422); impossible transitions (409); only moderators can moderate or list unpublished projects; resubmission after rejection; no likes/reviews on unpublished projects.
- **Reports:** one open report per user (409), own project (403), queue contents, resolving hides the project, closed reports cannot be closed again.
- **Teams:** owner auto-confirmed, invitations (existing and future accounts), accept/decline, confirmed members can edit but not delete, contribution statements protected from other editors, emails never public, team members cannot review their own project.
- **Profiles:** only public profiles listed, no emails, keyword/skill/role search, private profiles 404 except to the owner, unsafe links rejected, new accounts private by default.
- **Shortlist:** private per account, login required, only visible projects can be saved (404 otherwise), merging browser saves skips invalid/hidden ids, deleted projects are removed from every shortlist.

## Deployment

| Part | Host | Details |
|---|---|---|
| React app | **Netlify** | Base directory `client`; `client/netlify.toml` builds with `npm run build` and publishes `dist`. Security headers (CSP etc.) are set there. |
| Express API | **alwaysdata** (Node.js site) | Command `node src/server.js` in the `server` folder; listens on alwaysdata's `ALWAYSDATA_HTTPD_IP`/`ALWAYSDATA_HTTPD_PORT`. Health check: `/api/health`. |
| Database | **MongoDB Atlas** | Connection string in `MONGODB_URI`. |

Netlify **proxies** `/api/*` to the alwaysdata API (`client/scripts/netlify-redirects.mjs` writes the rule from the `API_URL` build variable). The browser only talks to the Netlify domain, so the HttpOnly `SameSite=Strict` login cookie works and no CORS is needed. Secrets (`MONGODB_URI`, `JWT_SECRET`) live only in `server/.env` on alwaysdata, never in git. On the API set `CLIENT_ORIGIN` to the Netlify URL (used by the origin check) and `TRUST_PROXY=2` (Netlify → alwaysdata → Node) so rate limits see the real client IP. Seed once with `npm run seed -- --reset` in `server`.

For a single-server setup (API serving the built app itself) `npm run build && npm start` from the root still works.

## REST API

Base URL `/api`. JSON in and out. Errors: `{ "message": "...", "errors": { "field": "..." } }`.

| Method & path | Who | Success | Main errors |
|---|---|---|---|
| `POST /auth/register` · `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` | anyone / logged in | 201 / 200 / 204 / 200 | 401, 409, 422, 429 |
| `GET /meta` | anyone | 200 | – |
| `GET /projects?q&category&semester&tag&featured&mine&status&sort` | anyone (`mine` needs login, `status` needs moderator) | 200 | 400, 401, 403 |
| `GET /projects/:id` (reviews; history for team/moderators) | anyone who may see it | 200 | 400, 404 |
| `POST /projects` | student, admin | 201 | 401, 403, 409, 422 |
| `PUT /projects/:id` | owner, confirmed member, admin | 200 | 401, 403, 404, 409, 422 |
| `DELETE /projects/:id` | owner, admin | 204 | 401, 403, 404 |
| `PATCH /projects/:id/status` `{status, note}` | moderator, admin | 200 | 401, 403, 404, 409, 422 |
| `POST /projects/:id/team/respond` `{accept}` | invited account | 200 | 401, 404, 409, 422 |
| `PATCH /projects/:id/team/me` `{role, contribution, evidence}` | confirmed member | 200 | 401, 403, 404, 422 |
| `POST /projects/:id/like` (toggle) | logged in | 200 | 401, 404, 409 |
| `GET /projects/:id/reviews` · `POST /projects/:id/reviews` | anyone · reviewer, admin (not own team) | 200 · 201 | 403, 404, 409, 422 |
| `POST /projects/:id/reports` `{reason, details}` | logged in (not own team) | 201 | 401, 403, 404, 409, 422 |
| `DELETE /reviews/:id` | author, moderator, admin | 204 | 401, 403, 404 |
| `GET /reviews/queue` | reviewer, admin | 200 | 401, 403 |
| `GET /moderation/queue` · `GET /moderation/reports?status` | moderator, admin | 200 | 400, 401, 403 |
| `PATCH /moderation/reports/:id` `{status, resolution, hideProject}` | moderator, admin | 200 | 401, 403, 404, 409, 422 |
| `GET /invitations` | logged in | 200 | 401 |
| `GET /profiles?q&skill&role` · `GET /profiles/:id` | anyone (public profiles) | 200 | 400, 404 |
| `GET /profiles/me` · `PUT /profiles/me` | logged in | 200 | 401, 422 |
| `GET /shortlist` · `PUT /shortlist/:projectId` · `DELETE /shortlist/:projectId` · `POST /shortlist/merge` | logged in (own shortlist only) | 200 | 400, 401, 404, 409 |
| `GET /stats` | anyone (published projects only) | 200 | – |
| `GET /users` · `PATCH /users/:id/role` | admin | 200 | 401, 403, 404, 409, 422 |

## Data model (MongoDB)

| Collection | Key fields | Constraints |
|---|---|---|
| `users` | `name`, `email`, `passwordHash`, `role`, `profilePublic`, `headline`, `bio`, `skills[]`, `links{github,linkedin,website}` | unique `email`; `passwordHash` never selected by default |
| `projects` | A3 fields + `status`, `moderationNote`, `members[{name, user, inviteEmail, status, role, contribution, evidence}]`, `history[{action, from, to, note, by, at}]`, `owner`, `likes`, `likedBy` (hidden), `ratingAvg`, `ratingCount` | unique `{titleKey, semester}`; 1–4 members; indexes on `status`, `members.user`, `tags` |
| `reviews` | `project`, `reviewer`, `rating 1–5`, `comment` | unique `{project, reviewer}` |
| `reports` | `project`, `reporter`, `reason`, `details`, `status`, `resolution`, `resolvedBy`, `resolvedAt` | partial unique `{project, reporter}` while `status = open` |

## Security and privacy notes

- **Passwords** hashed with bcrypt and never returned; the same login error for unknown email and wrong password; login/register rate-limited.
- **Secrets** only from environment variables (`.env` is git-ignored; `.env.example` is committed). Production refuses to start without `JWT_SECRET`.
- **Authorization** is enforced on the server for every request; the React route guards and buttons are only hints. Unpublished projects and private profiles return **404** (not 403) so their existence is not revealed.
- **Privacy by default:** profiles start private; emails of members and invitations are only sent to people who can edit that team; the audit history and moderator notes are only shown to the team and moderators.
- **CSRF:** SameSite=Strict cookie plus an `Origin` check on state-changing requests.
- **Injection / XSS:** inputs must be strings (objects like `{ "$ne": "" }` are rejected); search text is regex-escaped; React escapes output; only `http(s)` links are accepted and external links use `rel="noopener noreferrer nofollow"`; Helmet sets CSP and other headers.
- **Limits:** 20 KB request bodies, list results capped (200 projects, 100 profiles), history capped at 50 entries per project.

## Project structure

```
server/
  src/app.js, server.js, config.js
  src/models/           User (with profile), Project (members, status, history), Review, Report
  src/routes/           auth, projects, reviews, moderation, invitations, profiles, stats, users
  src/lib/              access (who may do what), team (invitations/merging), validate, serialize, constants
  src/middleware/       auth (JWT, roles, origin check), errors
  scripts/              seed.js, seed-data.js, seed-projects.json, dev-memory.js
  tests/api.test.js     57 Jest + Supertest tests
client/
  src/components/       ProjectCard, ProjectForm (team editor), TeamSection, Moderation, ReviewSection, …
  src/pages/            Browse, Project, Submit, Edit, Moderation, Invitations, People, Profile, MyProfile, Stats, Shortlist, ReviewQueue, AdminUsers, Login/Register
docs/screenshots/       screenshots (from Assignment 3 – to be updated for the group project)
client/netlify.toml     Netlify build, headers; scripts/netlify-redirects.mjs writes the /api proxy rule
```

## Attribution

- **Libraries:** React, React Router, Vite, Express, Mongoose, bcryptjs, jsonwebtoken, cookie-parser, helmet, express-rate-limit, Jest, Supertest and mongodb-memory-server (MIT); dotenv (BSD-2).
- **Fonts:** Bodoni Moda and Inter from Google Fonts (SIL Open Font License).
- No templates or images were copied; the logo is an original SVG. Icons are Unicode characters.
- All sample records, names and links are fictional and use `example.edu` / `example.app` / demo GitHub URLs.
