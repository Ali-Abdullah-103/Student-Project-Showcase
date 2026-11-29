# Student Project Showcase – Assignment 2 (PHP + SQLite + Fetch)

**Course:** CS344 Web Engineering
**Student:** Ali Abdullah Abbasi (SE-15-B, Qalam ID 515940)
**Assigned idea:** #31 Student Project Showcase
**Repository:** https://github.com/Ali-Abdullah-103/Student-Project-Showcase/tree/assignment-2

## Assigned idea and rules
Students publish their semester projects; visitors browse, search, shortlist and like them. The assigned rules are enforced by the PHP server (not only in the browser):
1. A team has 1 to 4 members.
2. A project title may appear only once per semester (case-insensitive) – also a `UNIQUE (title_key, semester)` database constraint.
3. A project is *Featured* only when it has both a GitHub repository URL and a live demo URL (computed by the server).

## Features
- **CRUD:** create, read, update and delete projects (plus likes) through one PHP JSON endpoint.
- **Fetch UI:** `fetch` + `async/await`, no page reloads; loading, success, empty and error states.
- **Database:** SQLite via PDO, schema in `db/schema.sql`, seed script `db/seed.php` (8 sample projects).
- **Protections:** server-side validation, prepared statements, output encoding, session ownership, CSRF token.
- **Tests:** 16 automated HTTP checks (`tests/run_tests.php`).

## Setup and run
Requirements: PHP 8.x CLI with the `pdo_sqlite` and `mbstring` extensions enabled (developed on PHP 8.3; runs on 8.4 and 8.5).

```bash
git clone -b assignment-2 https://github.com/Ali-Abdullah-103/Student-Project-Showcase.git
cd Student-Project-Showcase
php db/seed.php            # creates data/showcase.sqlite and loads the sample projects (--reset reloads)
php -S localhost:8000 -t public
```
Open http://localhost:8000.

Run the tests (starts its own temporary server on port 8099 and a throw-away database):
```bash
php tests/run_tests.php
```

**Windows notes:** check extensions with `php -m | Select-String -Pattern "pdo_sqlite|mbstring"`. If missing, run `php --ini`; if no `php.ini` is loaded, copy `php.ini-development` to `php.ini` in the PHP folder, then remove the leading `;` from `extension_dir = "ext"`, `extension=mbstring`, `extension=pdo_sqlite` and `extension=sqlite3`, and open a new terminal. If port 8000 is busy, use e.g. `php -S localhost:8080 -t public`.

## Project layout
```
public/index.php        page (CSRF token in a <meta> tag, encoded with htmlspecialchars)
public/api/projects.php JSON endpoint: GET list/one, POST create, POST ?action=like, PUT update, DELETE
public/js/app.js        UI: fetch + async/await and the loading/empty/error/success states
public/css/styles.css   styles
src/bootstrap.php       PDO connection, session, CSRF, JSON helpers, security headers
src/projects.php        validation + database functions (prepared statements)
db/schema.sql, db/seed.php, db/seed.json
tests/run_tests.php     automated tests
```

## JSON API
| Method & URL | Purpose | Success | Errors |
| --- | --- | --- | --- |
| `GET api/projects.php` / `?id=N` | List / read | 200 | 400 bad id, 404 |
| `POST api/projects.php` | Create (JSON body) | 201 | 403 CSRF, 422 validation |
| `PUT api/projects.php?id=N` | Update own project | 200 | 403 not owner / CSRF, 404, 422 |
| `DELETE api/projects.php?id=N` | Delete own project | 200 | 403, 404 |
| `POST api/projects.php?id=N&action=like` | Like | 200 | 403 CSRF, 404 |

Responses: `{ "ok": true, "data": … }` or `{ "ok": false, "message": "…", "errors": { "field": "…" } }`.

## Security notes
- **SQL injection:** every query with user input uses PDO prepared statements (real, non-emulated).
- **Validation:** `validate_project()` re-checks every field (lengths, allowed categories/semesters, course pattern, email, GitHub/demo URLs, 1–4 unique member names, 1–6 tags, duplicate title per semester).
- **Output encoding:** JSON uses `JSON_HEX_TAG|AMP|APOS|QUOT`; the browser inserts user text with `textContent` (never `innerHTML`); the PHP-rendered token uses `htmlspecialchars`; a CSP header (`script-src 'self'`) adds a second layer.
- **Session ownership:** each session gets a random owner token; only the owner can edit or delete a project (seeded projects have no owner). Cookie is `HttpOnly`, `SameSite=Lax`.
- **CSRF:** a per-session token must be sent in the `X-CSRF-Token` header on every POST/PUT/DELETE (`hash_equals`).
- **Errors:** unexpected exceptions are logged server-side; the client sees a generic message.
- **Browser storage:** only the shortlist (project ids), a non-sensitive preference.
- No credentials or private data in the repository (`data/*.sqlite` is git-ignored).

## Test cases
`php tests/run_tests.php` covers: invalid/missing input → 422 with field errors; missing CSRF token → 403; successful create (201) and update (200); duplicate title → 422; update/delete another session's project → 403; delete seeded project → 403; unknown id → 404; non-numeric id → 400; SQL-injection text stored literally; `<script>` never appears raw in JSON; like counter; delete then 404. Result: **16 passed, 0 failed**.

## Attribution
No third-party libraries, templates, images or fonts. Sample records are fictional.