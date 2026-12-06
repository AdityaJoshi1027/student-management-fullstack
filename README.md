# Student Management — Full Stack (Week 4)

The final internship project: the Week 2 React interface talking to the Week 3
Node/Express API, with MySQL as the single source of truth.

- **Frontend** — React 19 + Vite, plain CSS, no UI library
- **Backend** — Node.js + Express 4, `mysql2` connection pool
- **Database** — MySQL 8

**Repository:** <https://github.com/AdityaJoshi1027/student-management-fullstack>
**Live demo:** <https://aditya-student-management.netlify.app>
**Live API:** <https://student-management-api-k1mm.onrender.com/api/students>

> **The public demo is read-only.** Browsing and search work; registering, editing and
> deleting are disabled (`READ_ONLY=true`) so visitors cannot change the sample data. The
> full version with all CRUD runs locally — see [Quick start](#quick-start).
>
> There is no authentication, so the write API is deliberately locked down in the public
> deployment. See [Limitations](#limitations) and [deploy for free](#deploy-for-free).

> **First visit is slow.** The API runs on Render's free tier, which sleeps after 15 minutes
> idle. The first request of the day can take up to a minute; the UI shows a "still waking
> up" message and then loads normally.

---

## Contents

- [Quick start](#quick-start)
- [What changed from Week 2](#what-changed-from-week-2)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [Deploy for free](#deploy-for-free)
- [Limitations](#limitations)

---

## Quick start

**Prerequisites:** Node.js 20+, npm, and MySQL 8.0+ running locally.

### 1. Create the database

```bash
cd backend
mysql -u root -p < schema.sql
mysql -u root -p < seed.sql      # optional: six fictional students
```

### 2. Configure and start the backend

```bash
cd backend
copy .env.example .env           # cmd     (Git Bash: cp .env.example .env)
```

Edit `.env` and set `DB_PASSWORD` to your MySQL password. Then:

```bash
npm install
npm start
```

```
[api] Database "student_management" is reachable.
[api] Listening on http://localhost:3000
```

### 3. Configure and start the frontend

In a second terminal:

```bash
cd frontend
copy .env.example .env           # VITE_API_BASE_URL=http://localhost:3000
npm install
npm run dev
```

Open <http://localhost:5173>.

### 4. Or start both at once (Windows)

```bat
start.bat
```

This opens two terminals and starts both services. It checks that Node is available and
that the two `.env` files exist, and tells you what to do if not. It does **not** start
MySQL, create the database, or install dependencies — do those once, by hand, first.

---

## What changed from Week 2

Week 2 saved records in `localStorage`. That was fine as a frontend exercise and wrong as
a real application: the data lived in one browser and vanished with it. Week 4 replaces
that layer entirely.

| Concern | Week 2 | Week 4 |
| --- | --- | --- |
| Storage | `localStorage` | MySQL via REST API |
| Record id | UUID string | auto-increment number (treated as opaque) |
| Writes | instant, local | awaited; list updated from the server's response |
| Failure | quota warning | explicit offline panel with retry; **no fallback data** |
| Validation | client only | client **and** server; server is the authority |
| Duplicates | client check | client check + `UNIQUE` index + 409 handling |
| States | empty / no-match | loading / empty / no-match / error / offline |

The visual identity is preserved — same palette, same layout, same components. Only the
data layer changed, which is what `data/api.js` isolates.

### The one deliberate removal

`src/data/storage.js` is gone. If the API is unreachable the app says so and offers a
retry. It never silently falls back to browser storage, because a record that looks saved
but never reached the database is worse than an honest error.

---

## Project structure

```
student-management-fullstack/
├── backend/
│   ├── src/
│   │   ├── server.js              # check DB, listen, graceful shutdown
│   │   ├── app.js                 # middleware, CORS, routes
│   │   ├── config/
│   │   │   ├── env.js             # validated environment, read once
│   │   │   └── db.js              # mysql2 pool
│   │   ├── routes/                # URL -> controller
│   │   ├── controllers/           # parse, validate, orchestrate, respond
│   │   ├── models/                # the only SQL
│   │   ├── validators/            # pure rules, unit tested
│   │   ├── middleware/            # error shaping, 404
│   │   └── utils/errors.js
│   ├── tests/
│   │   ├── unit/                  # 24, no database
│   │   └── integration/           # 31, real MySQL
│   ├── docs/API_REFERENCE.md
│   ├── schema.sql
│   ├── seed.sql
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx                # state, CRUD handlers, busy states
│   │   ├── data/
│   │   │   ├── api.js             # the ONLY module that calls fetch
│   │   │   └── model.js           # client validation rules
│   │   ├── hooks/useStudents.js   # load / error / retry state machine
│   │   └── components/            # form, table, toolbar, dialog
│   ├── tests/
│   │   ├── model.test.js          # 22
│   │   └── api.test.js            # 8
│   ├── .env.example
│   └── package.json
│
├── docs/
│   ├── ARCHITECTURE.md            # data flow, contracts, decisions
│   ├── DEPLOYMENT.md              # free hosting, step by step
│   ├── TEST_REPORT.md             # actual results, including what was not run
│   ├── DATA_MODEL.md              # the shared field contract
│   ├── PROJECT_OVERVIEW.md
│   ├── VIVA_NOTES.md
│   ├── LINKEDIN_POST.md
│   └── screenshots/
│
├── netlify.toml                   # frontend build config
├── render.yaml                    # API Blueprint
├── start.bat
└── README.md
```

---

## How it works

A create request, end to end:

```
Form submit
  -> client validation (instant, but bypassable)
  -> POST /api/students
       -> CORS check -> JSON parse -> reject unknown fields
       -> server validation (the authority)
       -> SELECT for duplicate roll number / email
       -> INSERT, then SELECT the stored row
  <- 201 { data: { id, ..., createdAt, updatedAt } }
  -> list updated from the server's copy, form reset
```

Errors travel back the same way:

| Response | UI behaviour |
| --- | --- |
| 400 with `details` | message under the offending field, focus moved there |
| 409 conflict | message under roll number or email |
| 404 on delete | record removed locally (it is already gone) |
| network failure | offline panel + retry; existing rows kept |
| 5xx | status-bar message |

`docs/ARCHITECTURE.md` has the full diagrams, the state-ownership table, and the reasoning
behind each decision.

---

## Testing

```bash
cd backend  && npm run test:all    # 55 tests (24 unit + 31 integration)
cd frontend && npm test            # 30 tests (22 model + 8 API client)
```

| Suite | Tests | Result |
| --- | --- | --- |
| Backend unit | 24 | 24 pass |
| Backend integration (real MySQL) | 31 | 31 pass |
| Frontend model | 22 | 22 pass |
| Frontend API client | 8 | 8 pass |

The integration suite is not mocked: it creates a throwaway `student_management_fs_test`
database, drives the Express app over HTTP with supertest, then drops it.

Beyond the automated suites, 22 manual browser checks were run against both the dev server
and the production build — including verifying in `mysql` that creates, edits and deletes
actually reached the database. Full results, including what was **not** tested and why, are
in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

---

## Screenshots

All captured from the running application on this machine.

| File | Shows |
| --- | --- |
| `docs/screenshots/desktop-dashboard.png` | 7 records loaded from MySQL |
| `docs/screenshots/desktop-validation-errors.png` | per-field messages after an empty submit |
| `docs/screenshots/desktop-delete-confirm.png` | confirmation naming the student and roll number |
| `docs/screenshots/desktop-api-offline.png` | backend stopped — honest error, no fake data |
| `docs/screenshots/desktop-production-build.png` | the production build on `:4173` |
| `docs/screenshots/mobile-cards.png` | 390px card layout |

---

## Deploy for free

**This project is deployed:**

| Layer | Service | URL |
| --- | --- | --- |
| Frontend | Netlify | <https://aditya-student-management.netlify.app> |
| API | Render (free web service) | <https://student-management-api-k1mm.onrender.com> |
| Database | TiDB Cloud Starter | `test` database, `students` table, 6 fictional records |

A complete step-by-step walkthrough for deploying your own copy is in
**[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** — including the parts that trip people up
(baking the API URL into the build, and updating CORS after the frontend gets its URL).

**The free stack:**

| Layer | Service | Cost |
| --- | --- | --- |
| Frontend | Netlify | Free |
| API | Render (free web service) | Free |
| Database | TiDB Cloud Starter (MySQL-compatible) | Free |

**Why TiDB for the database:** there is no free MySQL left on the obvious hosts. Aiven
stopped offering it ("You can no longer create new MySQL services on the free plan"), and
Render's free databases are Postgres only. TiDB Cloud Starter is MySQL-compatible, free
within generous limits, and works with `mysql2` unchanged.

**One thing to know before you start:** Render's free services sleep after 15 minutes of
inactivity and take ~1 minute to wake. The app is built for this — the request timeout is
60 seconds and the UI shows *"Still waking up the server…"* after 5 seconds — but the first
visitor after an idle period will wait. If that's unacceptable, it needs a paid tier.

**Read-only mode.** The public deployment sets `READ_ONLY=true`, which makes
`POST`/`PUT`/`PATCH`/`DELETE` return 403 before they reach a controller. Reads and search are
unaffected. Locally the default is `READ_ONLY=false`, so full CRUD works. The frontend
detects the mode from `/api/health` and replaces the form with an explanation instead of
offering controls that would fail.

**Config files already in the repo:**

- `netlify.toml` — base directory, build command, SPA redirect, cache headers
- `render.yaml` — Render Blueprint for the API, with secrets marked `sync: false`
- `backend/schema-cloud.sql` — creates the table without `CREATE DATABASE`, for providers
  that hand you a fixed database (TiDB gives you one called `test`)

**Security, stated plainly:** the deployed API has **no authentication**. Anyone who finds
the URL can delete every record. For a public portfolio link, deploy a read-only version
(comment out the write routes) or add auth first. Never put real student data there.
`docs/DEPLOYMENT.md` explains both options.

---

## Limitations

Stated plainly, because a demo that pretends to be production is worse than one that is
honest about its edges.

- **No authentication or authorisation.** Anyone who can reach port 3000 can read, create,
  edit and delete every record. This is the biggest gap.
- **No pagination.** `GET /api/students` returns every row.
- **Search is `LIKE '%term%'`**, which cannot use an index for a leading wildcard.
- **No migrations.** `schema.sql` is a single create-if-missing script.
- **Single-user assumption.** Concurrent edits to the same record last-write-wins; there is
  no optimistic locking.
- **No rate limiting or structured logging** — console output only.
- **Timestamps are server-local** and returned as strings.
- **Client and server validation are duplicated** and must be kept in step by hand; the
  contract is `docs/DATA_MODEL.md`.
- **`allowPublicKeyRetrieval: true`** is a localhost convenience. A deployment should use
  TLS instead.
