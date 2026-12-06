# LinkedIn Post Draft — Week 4 (Final)

Not posted. Edit the wording to sound like you, add the repo link once public, and only
include screenshots you captured yourself.

---

## Short version

> Final week of my internship: joined everything into one full-stack application.
>
> Week 2 was a React frontend that saved to localStorage. Week 3 was a Node/Express/MySQL
> API. Week 4 makes them one system.
>
> What that actually involved:
> → Replaced localStorage with a real REST API — no silent fallback to browser data
> → Writes are awaited, and the list updates from the server's response, not an optimistic
>   guess
> → Server errors (409 duplicate, 400 validation) map back onto the exact form field
> → Explicit loading, empty, error and offline states, with retry
> → Client and server validation kept in step by one written contract
>
> The part I'm most pleased with is the failure behaviour. Stop the backend and the app
> says so clearly, offers a retry, and keeps whatever it already had on screen. It never
> pretends data was saved.
>
> Testing: 85 automated tests — 55 backend (31 against real MySQL over real HTTP), 30
> frontend — plus 22 manual browser checks, including confirming in mysql that creates,
> edits and deletes actually reached the database.
>
> Two real bugs surfaced that way: a table layout that clipped the Delete buttons at
> desktop width, and a Vite-only API that crashed the unit tests in Node. Both fixed,
> both re-measured.
>
> What's missing is stated plainly in the README: no authentication, no pagination, no
> deployment. It's a learning project, and I'd rather say so than pretend otherwise.
>
> #React #NodeJS #Express #MySQL #FullStack #WebDevelopment #Internship

---

## Longer version

> **Week 4 — integrating the frontend, API and database into one system**
>
> The last three weeks produced two separate things: a React app that stored records in
> `localStorage`, and an Express/MySQL API. This week they became one application.
>
> **The core change** was removing `storage.js` entirely. Every read and write now goes
> through a single module, `data/api.js`. That gave me one place to handle URLs, timeouts,
> error translation and payload shaping — instead of `fetch` calls scattered through
> components.
>
> **What I deliberately did not build:** a localStorage fallback. It's tempting, because it
> makes the app "work" when the API is down. But it means a user can save a record that
> never reaches the database, and then wonder why it's gone on another machine. Instead the
> app shows an honest error with a retry. Failing visibly is better than appearing to work.
>
> **Server errors are treated as first-class.** The API returns a `details` map on 400 and
> 409, shaped exactly like the client validator's output. So a duplicate roll number caught
> by the database lands under the Roll number input, not as a vague banner. I tested this
> specifically by creating a record with curl so the browser's list was stale — the server
> caught the duplicate the client couldn't see.
>
> **State handling.** Loading, empty, no-match, error, offline and saving are all distinct
> states, because they need different responses. "You have no records" and "your search
> found nothing" are not the same message. A `busy` flag prevents double-submits. A request
> id prevents a slow response from overwriting a newer one.
>
> **Testing.** 85 automated tests: 55 backend (24 unit, 31 against a real MySQL database
> over real HTTP via supertest) and 30 frontend. The integration suite creates its own
> throwaway database and drops it, so demo data is never touched.
>
> On top of that, 22 manual browser checks. The ones I'd highlight are the ones that
> checked the database directly: after creating, editing and deleting through the UI, I ran
> `SELECT` in mysql to confirm the rows actually changed. UI state can lie; the table can't.
>
> **Two real bugs found by testing:**
> 1. At 1440px the table was 771px inside a 746px wrapper, clipping the Delete buttons. A
>    `nowrap` email was stretching the column. My first fix (fixed table layout) made it
>    worse — headers collided — so I reverted and capped the email width instead.
> 2. `import.meta.env` is Vite-only, so importing the API module in Node's test runner
>    crashed. Optional chaining fixed it.
>
> **What I'd tell someone reading the repo:** the README has a Limitations section, and it's
> honest. No authentication means the write API is open to anyone who can reach the port —
> fine locally, unacceptable deployed. No pagination. No migrations. I'd rather list those
> than have someone find them.
>
> Weeks 1–3 are still separate repositories; this one integrates them.

---

## Notes for posting

- Add the repository link at the end.
- Best screenshots: the dashboard with data, and the offline state — the second is the one
  that shows judgement rather than just features.
- Do not claim a live deployment. None exists.
- If you mention the test count, keep it accurate: 85 automated, 22 manual.
