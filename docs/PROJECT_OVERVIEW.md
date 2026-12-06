# Project Overview — Full-Stack Student Management

A short summary for a report cover page, a viva opening statement, or a portfolio entry.

---

## One paragraph

A full-stack student records system built with React, Node.js/Express and MySQL. It
supports registering students, searching them, editing records and deleting them, with
validation enforced on both the client and the server and every change persisted in a
relational database. It is the Week 4 integration of two earlier standalone projects: a
React frontend (Week 2) and a REST API (Week 3).

## The problem it solves

Managing student records in a spreadsheet or in browser storage fails the moment more than
one person needs the data, or the browser is cleared. A small relational database with an
API in front of it fixes both: the data is durable, shared, and reachable from any client.

## What it does

| Feature | Detail |
| --- | --- |
| Register | Six fields — name, roll number, email, course, semester, optional phone |
| Validate | Required fields, email shape, semester 1–8, roll-number format, phone shape — on both client and server |
| Prevent duplicates | Roll number and email are unique, compared case-insensitively, enforced by the UI, the API and a database index |
| List | Responsive table on desktop, card stack on mobile |
| Search | Live filter across name, roll number and email |
| Edit | Loads the record into the form and saves through the API |
| Delete | Confirmation naming the student, then a real `DELETE` |
| Persist | MySQL is the only source of truth; a refresh re-reads it |
| Handle failure | Loading, empty, no-match, error and offline states, with retry — and no fake fallback data |

## Technology summary

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | React 19 + Vite | Component model suits a form + table; Vite gives fast dev reloads |
| Styling | Plain CSS | No dependency needed for a layout this size |
| HTTP client | Native `fetch` | One small module; a library would add weight for no benefit |
| Backend | Node.js + Express 4 | Same language across the stack; middleware keeps concerns separated |
| Database driver | `mysql2` with a pool | Async/await, prepared statements, connection reuse |
| Database | MySQL 8 | Relational constraints (unique indexes, CHECK) enforce rules the app cannot be trusted to |
| Testing | `node:test` + `supertest` | Built in; supertest exercises real HTTP without a browser |

## Architecture in one line

```
React (browser) ──HTTP/JSON──▶ Express (Node) ──parameterised SQL──▶ MySQL
```

Detailed version with diagrams: [ARCHITECTURE.md](ARCHITECTURE.md).

## What was verified

85 automated tests pass: 55 backend (24 unit, 31 against a real MySQL database over real
HTTP) and 30 frontend. On top of that, 22 manual browser checks, including confirming in
`mysql` that created, edited and deleted records actually reached the database, and that
stopping the backend produces an honest error rather than fake data.

See [TEST_REPORT.md](TEST_REPORT.md) for the full matrix and the list of what was **not**
tested.

## Known limitations

No authentication, no pagination, and search cannot use an index. It is a learning project
and a local demo, not a production service. These are documented rather than hidden.

## Demo outline (60–90 seconds)

1. **0:00** — Open the app. Six records are already there, loaded from MySQL.
2. **0:10** — Submit the empty form. Point out the five inline messages and that focus
   jumped to the first one.
3. **0:20** — Register a student properly. Note the form clears and the count increments.
4. **0:30** — Try the same roll number in different case. Show it is rejected as a
   duplicate.
5. **0:40** — Search by part of a name. Show the filtered result and the match count.
6. **0:50** — Edit that student's semester, save, show the updated badge.
7. **1:00** — Delete it. Show the confirmation naming the student, then confirm.
8. **1:10** — Refresh the page. The record is still gone — the change is in the database.
9. **1:20** — (Optional, the strongest moment) Stop the backend, refresh, and show the
   offline panel: no fake data, just a clear error and a retry that works once the backend
   is back.
