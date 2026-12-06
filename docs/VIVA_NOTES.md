# Viva Notes — Week 4 Full Stack

The questions a viva tends to actually ask, in the order it usually asks them.

---

## 1. What did you build?

A full-stack student management system. React in the browser, Node/Express in the middle,
MySQL at the back. It registers students, lists and searches them, edits and deletes them,
with validation on both sides and every change persisted in the database.

It integrates the Week 2 React frontend with the Week 3 REST API — the two were built
separately, and Week 4 makes them one application.

## 2. What was wrong with Week 2's approach?

Week 2 saved records in `localStorage`. That is per-browser and permanent only until the
user clears site data. Two people on two machines would see different data, and nothing
survives a reinstall. It was a reasonable frontend exercise and the wrong place for real
records. Week 4 removes `storage.js` entirely and makes MySQL the only source of truth.

## 3. Walk me through a create.

1. The user submits the form.
2. `App.handleSubmit` normalises the values (trim, coerce semester) and runs the client
   validator. If it fails, errors appear inline, focus moves to the first bad field, and
   **no request is sent**.
3. Otherwise `api.createStudent()` sends `POST /api/students` with exactly the six editable
   fields.
4. Express runs the CORS check, parses the JSON, and the controller rejects unknown fields,
   normalises again, validates again (server-side, independently), then queries for a
   duplicate roll number or email.
5. On success it inserts and re-selects the stored row, returning 201 with that row.
6. The frontend prepends the returned record, resets the form, and shows a notice.

The list is updated from the **server's** copy, not from a guess — so what you see is what
the database holds.

## 4. Why validate twice? Isn't that duplication?

It is duplication, deliberately. The client check is a convenience: instant feedback and
one fewer round trip. It is not a control, because anyone can POST to the API with curl or
Postman and skip the browser entirely. The server is the only place validation is
enforceable.

The cost is keeping two implementations in step. `docs/DATA_MODEL.md` is the written
contract both follow. This is a real trade-off, not a free win, and I would mention it as
a maintenance risk.

## 5. Where does the API base URL come from?

`frontend/.env`, as `VITE_API_BASE_URL`. Vite exposes variables prefixed `VITE_` to the
bundle. That also means they are **public** — compiled into JavaScript the browser
downloads. Never put a secret there.

## 6. What happens if the backend is down?

The load fails, and `useStudents` sets `status: 'error'` with an `ApiError`. The UI shows
"Could not load students", the expected API URL, how to start the backend, and a retry
button. Records already on screen are kept rather than wiped.

Crucially, there is **no localStorage fallback**. A fallback would let a user believe they
saved data that never reached the database, and it would vanish elsewhere. Failing visibly
is the honest behaviour. I tested this by stopping the backend and refreshing.

## 7. How do you handle a duplicate roll number?

Three layers, because each catches what the one before cannot:

1. **Client** — `validateStudent` compares case-insensitively against the loaded records.
   Catches the common case without a request.
2. **Server** — `findConflicts` runs a `SELECT` with `LOWER(roll_number) = LOWER(?)`, and
   returns 409 with a `details` map. Catches anything the client's possibly-stale list
   missed.
3. **Database** — a `UNIQUE` index. Catches a race between two simultaneous requests.

I verified layer 2 specifically: created a record with curl so the browser's list was
stale, then submitted the same roll number in the UI. The server returned 409 and the
message appeared under the Roll number field.

## 8. How do you stop SQL injection?

Every user value is a `?` placeholder:

```js
await query('SELECT ... WHERE name LIKE ? OR roll_number LIKE ?', [like, like, like]);
```

The driver sends SQL and values separately, so a value can never be parsed as SQL. Note the
wildcards are inside the *parameter*, not the SQL string — `LIKE '%?%'` would be wrong,
because the `?` inside quotes is a literal question mark.

There is a test that searches for `' OR 1=1 --` and asserts zero rows come back.

## 9. Why is `id` a number here but a string in Week 2?

`localStorage` has no auto-increment, so Week 2 generated UUIDs. MySQL's natural key is
`INT AUTO_INCREMENT`. The frontend now treats `id` as **opaque**: it passes it back to the
API and compares with `===`, but never parses it or does arithmetic. That is what makes the
change safe.

## 10. Why does the API reject unknown fields?

So a typo is visible instead of silent. If a client sends `rollnumer`, ignoring it would
create a record with no roll number and no explanation. A 400 naming the field is better.

This is also why `api.js` has `toPayload()`: a record loaded from the API carries
`createdAt` and `updatedAt`, and sending those back would be rejected. The function strips
everything except the six editable fields.

## 11. What states does the UI handle?

| State | What the user sees |
| --- | --- |
| Loading | "Loading students…", form and search disabled |
| Empty | "No students yet" + how to add one |
| No match | "No matching students" + suggest a different term |
| Error, no data | Offline panel with the API URL and a retry |
| Error, with data | Existing rows kept, error banner with retry |
| Saving | Submit disabled, "Deleting…" on the dialog button |
| Success | Dismissible notice naming what changed |

The empty and no-match states are distinct on purpose: "you have no records" and "your
search found nothing" need different responses.

## 12. How do you prevent a double-submit?

A `busy` flag (`'idle' | 'saving' | 'deleting'`). While it is not idle, the submit button,
row action buttons and dialog buttons are disabled, and the handlers return early. Without
it, a fast double-click would send two POSTs and create two records.

## 13. What if two requests race?

`useStudents` tags each load with an incrementing request id and ignores any response that
is not from the newest request. Otherwise a slow first load could resolve after a fast
second one and overwrite it with stale data. A `mountedRef` also stops state updates after
unmount.

## 14. Why is `phone` `NULL` in SQL but `''` in JSON?

Absent means genuinely unknown, so the column is nullable. But `phone` binds to an
`<input value>`, and `null` there causes a React controlled-input warning. The model
converts `NULL` → `''` on read and `''` → `NULL` on write.

## 15. What was the hardest bug?

The table clipping the Delete buttons at 1440px. The table was 771px inside a 746px
wrapper, so the last column sat behind a horizontal scrollbar. The cause was an email
address with `white-space: nowrap` stretching the Contact column under `table-layout: auto`.

My first fix — `table-layout: fixed` with percentage columns — made it worse: headers
collided and roll numbers spilled. I reverted it and instead capped `.student-email` at
`15ch` with ellipsis, added `title` so the full address is still available on hover, and
let cells wrap with `overflow-wrap: anywhere`. I measured the result rather than eyeballing
it: `table 746px === wrap 746px`, no clipped headers.

## 16. What did you actually test?

85 automated tests — 55 backend (24 unit, 31 against real MySQL over real HTTP) and 30
frontend. Plus 22 manual browser checks, including `SELECT`ing in `mysql` to confirm that
creates, edits and deletes really reached the database, and stopping the backend to verify
the offline state.

Two real bugs came out of that process: the table clipping above, and `import.meta.env`
crashing the unit tests because Node has no Vite environment. Both fixed and re-verified.
`docs/TEST_REPORT.md` also lists what I did **not** test — search re-verification, a full
keyboard session, screen-reader output, concurrency and deployment.

## 17. What is the biggest weakness?

No authentication. Anyone who can reach port 3000 can read, create, edit and delete
everything. That is acceptable for a local demo and unacceptable the moment it is exposed.
Before any public deployment the first change would be authentication and per-user
authorisation, then rate limiting, then pagination.

## 18. How would you deploy it?

Frontend as static files on Netlify or Vercel with `VITE_API_BASE_URL` pointing at the API;
backend on Render or Railway with the DB credentials as environment variables; MySQL from
a managed provider with `schema.sql` applied. I did **not** deploy it — I had no hosting
credentials, and claiming a live URL that does not exist would be a lie. The README
documents the exact steps instead.

One caveat worth stating: if the provider's MySQL requires TLS, the pool needs `ssl`
enabled and `allowPublicKeyRetrieval` removed. That flag is a localhost convenience.

## 19. What would you do next?

Authentication and authorisation, pagination, a migration tool, request rate limiting,
structured logging, and optimistic locking so two people editing the same record do not
silently overwrite each other.

## 20. Why is `start.bat` optional rather than required?

It only launches the two processes. It cannot create the database or install dependencies,
and it should not pretend to — a script that half-works is worse than clear manual steps.
So the README gives the manual commands first, and `start.bat` is a convenience that checks
its prerequisites and tells you what is missing rather than failing obscurely.
