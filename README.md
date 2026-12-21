# Student Project Showcase – Assignment 3 (React + Express + MongoDB)

**Course:** CS344 Web Engineering
**Student:** Ali Abdullah Abbasi (SE-15-B)
**Assigned idea:** #31 Student Project Showcase
**Live app:** https://student-project-showcase-8eih.onrender.com (free Render plan)
**Branches:** `main` = Assignment 1 · `assignment-2` = Assignment 2 · `assignment-3` = Assignment 3 (tags `a1`, `a2`, `a3`)

Students publish their semester projects. Visitors browse, search and shortlist them. In this stage, faculty reviewers and recruiters log in to rate projects and give feedback, and an admin moderates.

![Browse page](docs/screenshots/browse.png)

## Assigned rules (carried forward from A1 and A2)

| Rule | Where it is enforced |
|---|---|
| A team has 1 to 4 members | `validateProject()` in the API + Mongoose array validator + React form |
| A title appears only once per semester (case-insensitive) | Unique MongoDB index on `{ titleKey, semester }` → **409 Conflict** |
| A project is **Featured** only with both a GitHub repo and a live demo URL | Computed by the API on every response (never stored) |

## What's new in Assignment 3

- **React interface** (Vite) built from reusable components: `ProjectCard`, `FilterBar`, `ProjectForm`, `ReviewSection`, `Stars`, `BarList`, `StatusBox` (`Loading` / `ErrorState` / `EmptyState`) and `RequireRole`. A toast shows success and error messages.
- **Express REST API** with consistent JSON responses and status codes (200, 201, 204, 400, 401, 403, 404, 409, 413, 422, 429, 500).
- **MongoDB + Mongoose** schemas with validation, unique indexes and seed data.
- **Authentication:** register and log in. Passwords are hashed with bcrypt (12 rounds). A signed JWT is kept in an **HttpOnly, SameSite=Strict** cookie, and logins are rate-limited.
- **Roles and ownership:**

  | Role | Can do |
  |---|---|
  | `student` | Submit projects; edit/delete **own** projects; like; shortlist |
  | `reviewer` | Rate (1–5) and comment on other people's projects; review queue; like; shortlist |
  | `admin` | Everything above, plus edit/delete **any** project or review, and change user roles |

  New accounts are always `student`. A `role` sent during registration is ignored; only an admin can grant other roles.
- **New feature beyond A2 – reviewer feedback and ratings:** one review per reviewer per project; the average rating is recalculated whenever a review is added or deleted; a **Top rated** sort; and a **Review queue** that lists the projects a reviewer hasn't rated yet, least-reviewed first.
- **Search, filter and summary:** keyword search plus filters for category, semester, tag, Featured and *My projects*; sort by newest, likes, rating or title. Filters are kept in the URL, so a view can be shared. A **Stats** page is built with MongoDB aggregation pipelines.
- **Fixes to A2 weaknesses:** one like per account (toggle); names may contain non-English letters (e.g. "Zoë"); `javascript:` URLs are rejected; two duplicate submissions at the same time return 409 instead of 500.

## Screenshots

| Filter + Top rated | Mobile layout |
|---|---|
| ![Filter](docs/screenshots/filter.png) | ![Mobile](docs/screenshots/mobile.png) |

| Reviewer feedback | Review queue |
|---|---|
| ![Review](docs/screenshots/review.png) | ![Review queue](docs/screenshots/review-queue.png) |

| Stats | Admin – users and roles |
|---|---|
| ![Stats](docs/screenshots/stats.png) | ![Admin users](docs/screenshots/admin-users.png) |

## Run locally

Requirements: **Node.js 20+**. MongoDB is only needed for Option B.

```bash
git clone -b assignment-3 https://github.com/Ali-Abdullah-103/Student-Project-Showcase.git
cd Student-Project-Showcase
```

### Option A – quick demo (no MongoDB install needed)

Terminal 1 – API on http://localhost:4000, with a temporary in-memory MongoDB and demo data:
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

Open **http://localhost:5173**. The data resets whenever the API stops.

### Option B – persistent MongoDB (local server or Atlas)

```bash
cd server
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
# edit .env: set MONGODB_URI and a long random JWT_SECRET
npm install
npm run seed -- --reset     # loads demo users, 8 projects and 5 reviews
npm run dev                 # API on :4000
```

Then start the client as in Option A (Terminal 2).

### Demo accounts (seed data – work locally and on the live app)

| Role | Email | Password |
|---|---|---|
| Student | hamza@example.edu (also usman@, zainab@, ahmed@, bilal@, maryam@, rida@, areeba@) | `Student#2026` |
| Reviewer | reviewer@example.edu, recruiter@example.edu | `Review#2026` |
| Admin | admin@example.edu | `Admin#2026` |

### Tests

```bash
cd server
npm test
```

29 Jest + Supertest tests run against a temporary in-memory MongoDB. They cover:
- **Normal operations:** register and log in; list and filter projects; create, update and delete; likes; stats; reviews.
- **Unauthorized and invalid operations:** 401 for anonymous users; 403 for editing another student's project, reviewers submitting projects, students reviewing, non-admins changing roles and a foreign `Origin`; 409 for duplicates; 422 for validation errors; 400 for malformed JSON or ids; 404 for unknown ids; and injection attempts.

## Deployment

**Live:** https://student-project-showcase-8eih.onrender.com · health check: https://student-project-showcase-8eih.onrender.com/api/health

The app deploys to **Render** as one Node web service, with the database on **MongoDB Atlas** (both free). Express serves both the API (`/api`) and the built React app, so the login cookie works without CORS. `render.yaml` holds the settings: build with `npm run build`, start with `npm start`, health check at `/api/health`. `JWT_SECRET` is generated by Render and `MONGODB_URI` is entered in the Render dashboard, so neither is committed. On the free plan the first request after a period of inactivity can take about 30–50 seconds.

## REST API

Base URL: `/api`. JSON in and out. Errors use the shape `{ "message": "...", "errors": { "field": "..." } }`.

| Method & path | Who | Success | Main errors |
|---|---|---|---|
| `POST /auth/register` | anyone | 201 + cookie | 409 email taken, 422 |
| `POST /auth/login` | anyone | 200 + cookie | 401, 422, 429 |
| `POST /auth/logout` | anyone | 204 | – |
| `GET /auth/me` | logged in | 200 | 401 |
| `GET /meta` | anyone | 200 | – |
| `GET /projects?q&category&semester&tag&featured&mine&sort` | anyone (`mine` needs login) | 200 | 401 |
| `GET /projects/:id` (includes reviews) | anyone | 200 | 400, 404 |
| `POST /projects` | student, admin | 201 | 401, 403, 409, 422 |
| `PUT /projects/:id` | owner, admin | 200 | 401, 403, 404, 409, 422 |
| `DELETE /projects/:id` | owner, admin | 204 | 401, 403, 404 |
| `POST /projects/:id/like` (toggle) | logged in | 200 | 401, 404 |
| `GET /projects/:id/reviews` | anyone | 200 | 404 |
| `POST /projects/:id/reviews` | reviewer, admin (not own project) | 201 | 401, 403, 409, 422 |
| `DELETE /reviews/:id` | review author, admin | 204 | 401, 403, 404 |
| `GET /reviews/queue` | reviewer, admin | 200 | 401, 403 |
| `GET /stats` | anyone | 200 | – |
| `GET /users` | admin | 200 | 401, 403 |
| `PATCH /users/:id/role` | admin | 200 | 401, 403, 404, 409, 422 |

## Data model: PHP/SQLite (A2) → MongoDB (A3)

| A2 (SQLite) | A3 (MongoDB) | Notes |
|---|---|---|
| `projects` table | `projects` collection | Same fields; `id INTEGER` → `_id ObjectId`; `added` → `createdAt`/`updatedAt` |
| `project_members` table | `projects.members: [String]` | Embedded array; order replaces `position` |
| `project_tags` table | `projects.tags: [String]` | Embedded array + multikey index |
| `UNIQUE (title_key, semester)` | unique index `{ titleKey: 1, semester: 1 }` | Same rule, returns 409 |
| `CHECK` constraints | Mongoose validators | Plus `validateProject()` before saving |
| `owner_key` (session token) | `projects.owner: ObjectId → users` | Ownership belongs to a real account |
| `likes INTEGER` | `likes` + `likedBy: [ObjectId]` | One like per account; `likedBy` is never sent to clients |
| – | `users` collection | `name`, unique `email`, bcrypt `passwordHash`, `role` |
| – | `reviews` collection | `project`, `reviewer`, `rating 1–5`, `comment`; unique `{ project, reviewer }` |
| – | `projects.ratingAvg`, `ratingCount` | Stored on the project; recalculated when reviews change |
| PHP session + CSRF token | JWT in HttpOnly SameSite=Strict cookie + `Origin` check | See security notes |

## Security notes

- **Passwords** are hashed with bcrypt and never returned. Login errors are the same for an unknown email and a wrong password.
- **Secrets** (`JWT_SECRET`, `MONGODB_URI`) come from environment variables. `.env` is git-ignored and only `.env.example` is committed. In production the server refuses to start without a secret.
- **Authorization:** every protected route checks the role (`requireRole`) and ownership (`canModify`) on the server; the React route guards are only for convenience. The role is re-read from the database on each request, so a role change applies immediately.
- **CSRF:** the cookie is `SameSite=Strict`, and state-changing requests from a foreign `Origin` are rejected with 403.
- **Injection:** inputs must be strings, so objects such as `{ "$ne": "" }` are rejected. Search text is escaped before it is used in a regular expression, and Mongoose casts queries to the schema types.
- **XSS:** React escapes all user text. Only `http(s)` links are accepted, and Helmet sets CSP and other security headers.
- **Limits:** request bodies are capped at 20 KB, logins and registrations are rate-limited, and result lists are capped at 200. Unexpected errors are logged on the server, and the client only gets a generic 500 message.
- **Browser storage:** only the shortlist of project ids is kept in `localStorage`. The login token cannot be read from JavaScript.

## Project structure

```
server/
  src/app.js              Express app: middleware, routes, error handler
  src/server.js           connects to MongoDB and starts listening
  src/config.js           environment configuration
  src/models/             User, Project, Review (Mongoose schemas)
  src/routes/             auth, projects, reviews, stats, users
  src/middleware/         auth (JWT, roles, ownership, origin check), errors
  src/lib/                validation, constants, JSON serialisers
  scripts/                seed.js, seed-data.js, seed-projects.json, dev-memory.js
  tests/api.test.js       Jest + Supertest
client/
  src/main.jsx, App.jsx   router and providers
  src/api.js              fetch wrapper (credentials, JSON, ApiError)
  src/context/            Auth, Toast, Shortlist
  src/hooks/              useApi, useMeta, useShortlist
  src/components/         reusable UI components
  src/pages/              Browse, Project, Submit, Edit, Stats, Shortlist, Login/Register, ReviewQueue, AdminUsers
  src/styles.css          A1/A2 visual identity + A3 additions (breakpoints 600 / 960 / 1100 px)
docs/screenshots/         README screenshots
render.yaml               Render deployment settings
```

## Attribution

- **Libraries:** React, React Router, Vite, Express, Mongoose, bcryptjs, jsonwebtoken, cookie-parser, helmet, express-rate-limit, Jest, Supertest and mongodb-memory-server (all MIT); dotenv (BSD-2).
- No templates, images or fonts were copied. Icons are Unicode characters, and the visual design carries over from Assignments 1 and 2.
- All sample records, names and links are fictional and use `example.edu` / `example.app` domains.