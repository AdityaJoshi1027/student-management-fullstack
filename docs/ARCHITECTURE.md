# Architecture — Full-Stack Student Management

How a click in the browser becomes a row in MySQL, and why the pieces are arranged this
way.

---

## The four layers

```
┌─────────────────────────────────────────────────────────────┐
│  Browser                                                     │
│                                                              │
│  React 19 + Vite                                             │
│    App.jsx            state, CRUD handlers, busy states      │
│    hooks/useStudents  load / error / retry state machine     │
│    data/api.js        the ONLY module that calls fetch       │
│    data/model.js      client-side validation rules           │
│    components/        form, table, toolbar, dialog           │
└───────────────────────────┬─────────────────────────────────┘
                            │  HTTP + JSON
                            │  VITE_API_BASE_URL
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  Node.js + Express 4                                         │
│    routes/         URL -> controller                         │
│    controllers/    parse, validate, orchestrate, respond     │
│    validators/     pure rules (the authority)                │
│    models/         the only place with SQL                   │
│    middleware/     CORS, JSON, 404, error shaping            │
└───────────────────────────┬─────────────────────────────────┘
                            │  mysql2 connection pool
                            │  parameterised queries
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  MySQL 8                                                     │
│    student_management.students                               │
└─────────────────────────────────────────────────────────────┘
```

---

## Data flow: registering a student

```
User fills the form
  │
  ├─ App.handleSubmit
  │    ├─ normaliseStudent()        trim, coerce semester
  │    ├─ validateStudent()         client rules, instant feedback
  │    │     └─ errors? -> inline messages, focus first field, STOP
  │    │        (no request is sent)
  │    └─ createStudent(values)     data/api.js
  │
  ├─ fetch POST /api/students  { name, rollNumber, email, course, semester, phone }
  │
  ├─ Express
  │    ├─ CORS check                origin allowlist
  │    ├─ express.json()            parse, reject malformed JSON
  │    ├─ controller.create
  │    │    ├─ rejectUnknownFields
  │    │    ├─ normalise            server-side, independent of the client
  │    │    ├─ validate             same rules as the client
  │    │    ├─ findConflicts        SELECT for duplicate roll number / email
  │    │    └─ INSERT ... then SELECT the stored row
  │    └─ 201 { success, message, data: { id, ... , createdAt, updatedAt } }
  │
  ├─ App receives the stored record
  │    ├─ prependStudent(created)   list updated from the SERVER's copy
  │    ├─ form reset, success notice
  │    └─ no local cache is written
  │
  └─ MySQL row exists. Refreshing the page re-fetches it.
```

**The key property:** the list is never updated from a guess. Every successful write
returns the stored row and that is what gets rendered. If the database rejects the write,
nothing is added to the UI.

---

## Data flow: the API is down

```
Page load
  │
  ├─ useStudents -> listStudents()
  │    └─ fetch fails / times out (10s)
  │
  ├─ ApiError { status: 0, code: 'NETWORK_ERROR' }
  │
  ├─ status = 'error', students = []   ← deliberately NOT filled with dummy data
  │
  └─ UI renders:
       "Could not load students"
       "Could not reach the server. Check that the API is running."
       "The API is expected at http://localhost:3000. Start the backend with
        npm start in the backend folder, then retry."
       [Try again]  -> reload()
```

There is **no localStorage fallback**. This is a deliberate product decision: a fallback
would let a user believe they had saved records that never reached the database, and those
records would vanish on any other machine. Failing visibly is the honest behaviour.

---

## Endpoint contract

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | — | 200 `{ status, database, students }` | 503 database unreachable |
| `GET` | `/api/students` | — | 200 `{ count, data[] }` | 500 |
| `GET` | `/api/students?search=` | — | 200 `{ count, data[] }` | 400 bad query |
| `GET` | `/api/students/:id` | — | 200 `{ data }` | 404 |
| `POST` | `/api/students` | six fields | 201 `{ data }` | 400, 409 |
| `PUT` | `/api/students/:id` | six fields | 200 `{ data }` | 400, 404, 409 |
| `DELETE` | `/api/students/:id` | — | 200 `{ data: { id } }` | 404 |

Error body:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields need attention.",
    "details": { "email": "Enter a valid email, e.g. name@example.com." }
  }
}
```

`details` is what makes the round trip useful: the frontend feeds it straight into the same
form-error state the client validator uses, so a server rejection appears under the right
input rather than as a vague banner.

Full reference: [backend/docs/API_REFERENCE.md](../backend/docs/API_REFERENCE.md).

---

## Field mapping

| JSON (browser) | MySQL column | Type |
| --- | --- | --- |
| `id` | `id` | `INT UNSIGNED AUTO_INCREMENT` |
| `name` | `name` | `VARCHAR(80) NOT NULL` |
| `rollNumber` | `roll_number` | `VARCHAR(20) NOT NULL UNIQUE` |
| `email` | `email` | `VARCHAR(120) NOT NULL UNIQUE` |
| `course` | `course` | `VARCHAR(60) NOT NULL` |
| `semester` | `semester` | `TINYINT UNSIGNED` + `CHECK 1..8` |
| `phone` | `phone` | `VARCHAR(20) NULL` |
| — | `created_at` | `TIMESTAMP` |
| — | `updated_at` | `TIMESTAMP ON UPDATE` |

Translation happens in exactly one place — the `SELECT ... AS rollNumber` aliases in
`models/studentModel.js`. No controller ever sees a snake_case name.

### Three intentional differences from Week 2

1. **`id` is a number.** Week 2 used UUID strings because `localStorage` has no
   auto-increment. The frontend now treats `id` as opaque: it passes it back to the API and
   compares with `===`, but never parses or does arithmetic on it.
2. **`createdAt` / `updatedAt` exist only in the database.** The frontend ignores them,
   and `data/api.js` strips them before sending a record back (the server rejects unknown
   fields, so sending them would be a bug).
3. **`phone` is `NULL` in SQL, `''` in JSON.** An absent phone is genuinely unknown, but
   `null` bound to an `<input value>` causes a React warning. The model converts both ways.

---

## Why validation exists twice

The browser copy gives instant feedback and saves a round trip. The server copy is the
authority, because anyone can POST directly to the API with curl — the browser check is a
convenience, not a control.

The two implementations live in different languages of the same rules:
- `frontend/src/data/model.js` — client
- `backend/src/validators/studentValidator.js` — server

They are kept in step by `docs/DATA_MODEL.md`, which is the written contract both follow.
This duplication is the main maintenance cost of the design and is deliberate.

---

## State ownership

| State | Owner | Lifetime |
| --- | --- | --- |
| Student records | MySQL | permanent |
| Loaded copy of records | `useStudents` | per page session |
| Form values | `App` | until submit/cancel |
| Field errors | `App` | until the field changes |
| Search text | `App` | until cleared |
| Busy flag | `App` | during a request |

Only MySQL is durable. Everything else is a view of it, which is why a refresh is a valid
test of correctness.

---

## Error handling chain

```
fetch fails              -> ApiError(status 0, NETWORK_ERROR)  -> offline panel + retry
400 with details         -> ApiError(400, details)             -> inline field errors
409 conflict             -> ApiError(409, details)             -> inline on rollNumber/email
404 on delete            -> ApiError(404)                      -> remove locally (already gone)
5xx / unexpected         -> ApiError(5xx)                      -> status-bar message
non-JSON response        -> ApiError(BAD_RESPONSE)             -> status-bar message
```

No path leaves the UI silent, and no path invents data.

---

## Concurrency and ordering

`useStudents` tags each request with an incrementing id and ignores any response that is
not from the newest request. Without this, a slow first load could overwrite a fast second
one and show stale data.

A `mountedRef` prevents state updates after unmount. Writes set a `busy` flag that disables
the submit and row buttons, so a double click cannot create two records.

---

## Security posture

| Concern | Handling |
| --- | --- |
| SQL injection | Every value is a `?` placeholder. A test asserts `' OR 1=1 --` returns 0 rows. |
| Credentials | Only in `backend/.env`, git-ignored. `env.js` fails at startup if missing. |
| Error leakage | `errorHandler` shapes every response; raw errors go to the server console only. |
| CORS | Explicit allowlist, not `*`. Disallowed origins get 403. |
| Body size | 10 kB cap. |
| Auth | **None.** This is a local demo. The write API is open to anyone who can reach the port. |

The absence of authentication is the single biggest gap, and it is documented rather than
papered over. See `docs/TEST_REPORT.md` → *Not covered*.

---

## Deployment shape (not performed)

```
Static host (Netlify/Vercel)      Node host (Render/Railway)     Managed MySQL
   frontend/  ──HTTPS──▶  backend/  ──TLS──▶  students table
   VITE_API_BASE_URL      PORT, DB_*        schema.sql
                          CORS_ORIGIN
```

For a public demo the frontend alone can be hosted and pointed at a read-only API; an
open write endpoint on the internet would be abused within hours. That trade-off is
discussed in the root README.
