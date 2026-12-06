# Test Report — Week 4 Full-Stack Student Management

Everything below was **executed on this machine**. Unrun checks are listed explicitly in
[Not covered](#not-covered) rather than implied to have passed.

---

## Environment

| Item | Value |
| --- | --- |
| OS | Windows 11 (10.0.26300) |
| Node.js | v26.8.1 |
| npm | 10.9.0 |
| MySQL | 8.0.31 (service `MySQL80`) |
| Browsers | ZCode in-app browser (Chromium) |
| Frontend | Vite dev server `:5173`, production preview `:4173` |
| Backend | Express `:3000` |
| Databases | `student_management` (demo) · `student_management_fs_test` (integration, created/dropped per run) |
| Date | 2026-12-06 |

---

## Summary

| Suite | Tests | Pass | Fail | Skipped |
| --- | --- | --- | --- | --- |
| Backend unit — validation rules | 24 | 24 | 0 | 0 |
| Backend integration — real MySQL + HTTP | 31 | 31 | 0 | 0 |
| Frontend unit — model rules | 22 | 22 | 0 | 0 |
| Frontend unit — API client | 8 | 8 | 0 | 0 |
| **Automated total** | **85** | **85** | **0** | **0** |
| Manual browser checks | 24 | 22 | 0 (2 fixed) | 2 |

Commands:

```bash
cd backend  && npm run test:all        # 55
cd frontend && npm test                # 30
```

---

## Backend — 55 tests

### Unit (24) — validation rules, no database

Complete record validates · phone optional/omitted · all required messages · whitespace
trimming · name length bounds (1, 80, 81) · roll-number charset and length · email shapes ·
course allowlist · semester range (0, 1, 8, 9, -1, 100) · numeric-string coercion · **blank
semester reports "please enter", not out of range** · fractional semester · non-numeric
semester · phone shapes · numeric roll-number coercion · unknown-field detection.

All 24 pass.

### Integration (31) — real MySQL, real HTTP via supertest

Health (1) · empty list (1) · create incl. 400/409/malformed-JSON (11) · retrieve incl.
404 and non-numeric id (3) · search incl. SQL-metacharacter safety (4) · update incl.
self-conflict exclusion and 404 (5) · delete incl. 404 (2) · routing/CORS/persistence (4).

All 31 pass. The suite creates `student_management_fs_test`, runs every assertion, then
drops it.

---

## Frontend — 30 tests

### Model (22)
The same rule set as Week 2, unchanged: required fields, email, semester bounds, duplicate
roll number and email (case-insensitive), self-exclusion when editing, phone format, blank
semester, unique id generation.

### API client (8) — `tests/api.test.js`
`fetch` is stubbed; no server needed.

| # | Test | Result |
| --- | --- | --- |
| 1 | `listStudents` unwraps the `data` array | PASS |
| 2 | `createStudent` POSTs **only** the six editable fields (strips `id`, `createdAt`, `updatedAt`) | PASS |
| 3 | Missing phone becomes `''`, never `undefined` | PASS |
| 4 | `updateStudent` sends PUT to `/api/students/:id` | PASS |
| 5 | `deleteStudent` sends DELETE | PASS |
| 6 | 409 becomes an `ApiError` with `isConflict` and per-field `details` | PASS |
| 7 | 400 is marked `isValidation` with `details` | PASS |
| 8 | A connection failure becomes a friendly `NETWORK_ERROR`, not a raw `TypeError` | PASS |

Plus: a non-JSON error body yields `BAD_RESPONSE` rather than leaking a parse error.

---

## Manual browser checks

Run against the dev server with the real API and MySQL, then repeated against the
production build on `:4173`.

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Records load from MySQL on first paint | **PASS** | 6 rows, stats `6 / 6 / 3.5` |
| 2 | Loading state shows before data arrives | **PASS** | "Loading students…", form disabled |
| 3 | Empty submit shows all five field errors | **PASS** | 5 messages, focus moved to `field-name` |
| 4 | Valid create adds the record | **PASS** | 7 rows, notice "Meera Kulkarni was registered." |
| 5 | **Created record actually in MySQL** | **PASS** | `SELECT` returned id 7, MCA, semester 2 |
| 6 | Duplicate roll number blocked client-side | **PASS** | `24scse1010777` vs `24SCSE1010777` caught |
| 7 | **Server 409 mapped onto the field** | **PASS** | Created via curl, then submitted in a stale tab → error under Roll number, 0 rows added |
| 8 | Edit prefill | **PASS** | Name, roll, semester populated; Save/Cancel shown |
| 9 | Edit saves | **PASS** | Row shows "Sem 5", notice shown, form back to create |
| 10 | **Edit persisted to MySQL** | **PASS** | `SELECT` showed `Meera S. Kulkarni`, semester 5, `updated_at` advanced |
| 11 | Delete confirmation names the student | **PASS** | "Meera S. Kulkarni (24SCSE1010777) will be removed from the database." |
| 12 | Delete removes the row | **PASS** | 6 rows, notice "Meera S. Kulkarni was deleted." |
| 13 | **Delete persisted to MySQL** | **PASS** | Row absent from `SELECT` |
| 14 | Refresh persistence | **PASS** | After reload, deleted record gone and API-created record present (7 rows) |
| 15 | **Offline state: no fake data** | **PASS** | Backend stopped → "Could not load students", form hidden, retry button |
| 16 | **Retry recovers** | **PASS** | Backend restarted → Try again → 7 rows, error cleared |
| 17 | Mobile 390px: no horizontal overflow | **PASS** | `scrollWidth 375 === clientWidth 375` |
| 18 | Mobile: table becomes cards | **PASS** | `tr` display `block`, `data-label` pseudo-content "Student" |
| 19 | Table fits at 1440px, Delete fully visible | **PASS** (fixed) | `table 746px === wrap 746px` |
| 20 | Long emails truncate, not stretch the table | **PASS** (fixed) | 0 clipped headers, `title` tooltip carries the full address |
| 21 | Production build serves and loads data | **PASS** | `:4173` → 7 rows |
| 22 | Lint clean | **PASS** | `0 warnings, 0 errors` (oxlint, 104 rules) |
| 23 | Search filters live | **NOT RUN** | Filtering logic is unchanged from Week 2 (verified there); not re-exercised here |
| 24 | Keyboard-only walkthrough | **NOT RUN** | No full keyboard session; individual focus behaviour verified |

---

## Bugs found and fixed

**Frontend — table clipped the Delete buttons (real bug, fixed).**
At 1440px the table rendered 771px wide inside a 746px wrapper, so the Delete column was
cut off behind a horizontal scrollbar. Root cause: a `nowrap` email address stretched the
Contact column under `table-layout: auto`. Fixed by capping `.student-email` at `15ch` with
ellipsis and adding `title` for the full value, plus `overflow-wrap: anywhere` on cells.
An intermediate attempt using `table-layout: fixed` with percentage columns made it worse
(headers collided, roll numbers spilled) and was reverted — recorded here because the first
fix was wrong.

**Frontend — `import.meta.env` crashed the unit tests (real bug, fixed).**
`api.js` read `import.meta.env.VITE_API_BASE_URL` directly. Vite defines that, Node's test
runner does not, so importing the module for testing threw
`Cannot read properties of undefined`. Fixed with optional chaining
(`import.meta.env?.VITE_API_BASE_URL`).

**Backend — cold-start auth failure (carried over from Week 3, fixed there).**
MySQL 8's `caching_sha2_password` needs the RSA key on a non-TLS connection. After
`FLUSH PRIVILEGES` the API failed with an RSA key error, meaning it would not start on a
fresh machine. Fixed with `allowPublicKeyRetrieval: true` in the pool. Re-verified after
another cache flush.

**Backend — unhandled `EADDRINUSE` crash (carried over from Week 3, fixed there).**
Starting on an occupied port produced a raw Node stack trace. Now prints which port is in
use and what to do, then exits 1.

**Test fixtures — two integration tests failed on short roll numbers.**
`R1`/`R2` are two characters; the validator correctly requires three, so the fixtures were
never created. Changed to `R001`/`R002`. The API was right, the test data was wrong.

---

## Deployment-readiness checks

Added when preparing the free-hosting guide (`docs/DEPLOYMENT.md`). These verify the code
works in a *deployed* configuration, not just locally.

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | `schema-cloud.sql` creates the table without `CREATE DATABASE` | **PASS** | Applied to a scratch DB; `DESCRIBE` and `SHOW INDEX` matched the local schema |
| 2 | `DB_SSL=true` actually encrypts the connection | **PASS** | `SHOW STATUS LIKE 'Ssl_cipher'` → `TLS_AES_256_GCM_SHA384` |
| 3 | TLS certificate is **verified**, not ignored | **PASS** | With `DB_SSL=true` against local MySQL's self-signed cert, connection correctly failed with `self-signed certificate in certificate chain` |
| 4 | `VITE_API_BASE_URL` is baked into the production bundle | **PASS** | Built with a placeholder Render URL; that string present in `dist/assets/*.js`, `localhost:3000` absent |
| 5 | `npm ci` works for `backend/` and `frontend/` | **PASS** | Both exit 0 from clean temp dirs (the build commands use `npm ci`) |
| 6 | Cold-start UI: slow-loading message appears | **PASS** | Against a proxy delaying every response 8s, "Still waking up the server…" appeared at ~5s |
| 7 | Cold-start UI: load still succeeds after the delay | **PASS** | 7 rows loaded at ~8s, no false error |
| 8 | 60s timeout replaced the old 10s one | **PASS** | `TIMEOUT_MS` in `data/api.js`; a 10s limit would have failed every cold start |
| 9 | CORS rejects a non-allowlisted origin | **PASS** | Observed during testing: `:4181` blocked until added to `CORS_ORIGIN` |
| 10 | Full suite still green after the changes | **PASS** | 55 backend + 30 frontend |
| 11 | The actual deployment | **NOT RUN** | No Render/Netlify/TiDB account or authorisation. The guide is written from current provider docs, but no live URL was created. |

---

## Live deployment verification

The project was deployed on 2026-12-06 and verified against the running services, not just
locally.

**Deployed URLs**

| Layer | URL |
| --- | --- |
| Frontend | https://aditya-student-management.netlify.app |
| API | https://student-management-api-k1mm.onrender.com |
| Database | TiDB Cloud Starter, `test` database |

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | TiDB reachable over TLS from this machine | **PASS** | `8.0.11-TiDB-v8.5.3-serverless`, `Ssl_cipher: TLS_AES_128_GCM_SHA256` |
| 2 | Table created on TiDB via `schema-cloud.sql` | **PASS** | 4 indexes present: PRIMARY, roll_number, email, name |
| 3 | 6 fictional records seeded | **PASS** | `SELECT` returned ids 1–6 |
| 4 | Render service builds and starts | **PASS** | Deploy status `live` |
| 5 | Live `/api/health` | **PASS** | `{"database":"connected","readOnly":true,"students":6}` |
| 6 | Live `/api/students` | **PASS** | `count: 6`, newest first |
| 7 | Live search | **PASS** | `?search=priya` → 1 match |
| 8 | Live write refused | **PASS** | `DELETE /api/students/1` → 403 `READ_ONLY` |
| 9 | CORS allows the Netlify origin | **PASS** | `access-control-allow-origin: https://aditya-student-management.netlify.app` |
| 10 | CORS refuses other origins | **PASS** | `Origin: https://evil.example.com` → 403 |
| 11 | Frontend loads records from the live API | **PASS** | 6 rows, stats `6 / 6 / 3.5` |
| 12 | Read-only UI on the live site | **PASS** | "Read-only demo" card, 0 Edit/Delete buttons, "View only" per row |
| 13 | Live search works in the browser | **PASS** | "1 of 6 students match "priya"" |
| 14 | Write refused from the real browser origin | **PASS** | `fetch` POST → 403 `READ_ONLY` |
| 15 | Blocked write did not reach the database | **PASS** | Row count still 6; zero rows with the test roll number |
| 16 | Full local suites still green | **PASS** | 60 backend + 30 frontend |

### Bugs found during deployment

1. **Netlify received the bundle as a single file with backslashes in its name.** The first
   deploy uploaded `assets\index-DcEFoAyO.js` as one literal filename instead of a folder,
   so `/assets/index-DcEFoAyO.js` returned 404 and the page rendered blank. Cause: Windows
   `Compress-Archive` writes `\` as the separator. Fixed by building the zip with explicit
   forward-slash entry names. Verified: asset returns 200 and the app renders.
2. **CORS change did not take effect on a running service.** Updating `CORS_ORIGIN` through
   the API changed the stored value, but the running process kept the old one, so the
   Netlify origin got 403. Fixed by triggering a redeploy; verified the header now returns.

---

## Not covered

| Area | Why |
| --- | --- |
| Search re-verification in Week 4 | Unchanged Week 2 logic; filtering is client-side over loaded records |
| Full keyboard-only session | Individual focus moves verified; no end-to-end keyboard pass |
| Screen-reader announcements | No screen reader available here |
| Concurrent writes / race conditions | Request ordering is guarded by a request id, but not load-tested |
| Pagination / large datasets | No pagination exists |
| Real deployment | No hosting credentials; instructions only, no live URL claimed |
| Postman GUI screenshots | Postman is a desktop app; requests verified with curl and supertest instead |

---

## How to reproduce

```bash
# 1. Database
cd backend
mysql -u root -p < schema.sql
mysql -u root -p < seed.sql          # optional fictional demo data

# 2. Backend
cp .env.example .env                 # set DB_PASSWORD
npm install
npm start                            # http://localhost:3000

# 3. Frontend (new terminal)
cd ../frontend
cp .env.example .env                 # VITE_API_BASE_URL=http://localhost:3000
npm install
npm run dev                          # http://localhost:5173

# 4. Tests
cd ../backend  && npm run test:all   # 55
cd ../frontend && npm test           # 30
```

Expected: `ℹ pass 55` and `ℹ pass 30`, `fail 0` in both.
