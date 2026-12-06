# Deployment Guide — Free Hosting, Step by Step

A complete walkthrough for putting the Week 4 app online at **zero cost**, using only free
tiers. Every step is something you do by hand in a web dashboard; nothing here needs a
credit card.

---

## Read this first: what "free" actually costs you

I checked the current free tiers while writing this. Two things matter:

**1. There is no free MySQL anymore on the obvious hosts.**

| Provider | Free MySQL? | Reality |
| --- | --- | --- |
| **Aiven** | ❌ No longer | Aiven stopped offering free MySQL — their page now says *"You can no longer create new MySQL services on the free plan."* Free plan is Postgres only. Cheapest MySQL is $5/month. |
| **Render** | ❌ No | Free databases are Postgres (1 GB, **deleted after 30 days**) and Key Value. No MySQL. |
| **Clever Cloud** | ❌ No | No free MySQL tier; only trial credits. |
| **TiDB Cloud Starter** | ✅ **Yes** | MySQL-compatible, free forever within limits, 5 GiB per instance. **This is the one to use.** |

So the stack below is: **Netlify** (frontend, free) + **Render** (API, free) +
**TiDB Cloud Starter** (MySQL-compatible database, free).

**2. The free API sleeps.** Render's free web services spin down after 15 minutes with no
traffic and take ~1 minute to wake. I've already handled this in the app: the request
timeout is 60 seconds (not 10), and after 5 seconds the UI says *"Still waking up the
server…"* instead of looking frozen. I tested this against a deliberately slowed API.

The trade-off you're accepting: **the first visitor after an idle period waits up to a
minute.** If that is not acceptable, the alternative is a paid tier (~$7/month) or a
different host.

---

## Can I just use GitHub Pages for everything?

A fair question, since Pages is free and you already have the account. The answer is **no
for this project**, and it is worth understanding why rather than finding out after a
broken deploy.

GitHub Pages serves **static files only** — HTML, CSS, JavaScript. It cannot run a Node
process and cannot host a database. That splits the four weeks like this:

| Week | GitHub Pages? | Why |
| --- | --- | --- |
| 1 — Portfolio | ✅ Live | Pure HTML/CSS/JS |
| 2 — React app | ✅ Live | Entirely client-side; `localStorage` lives in the browser |
| 3 — REST API | ❌ No | Needs a running Node process and MySQL |
| 4 — Full stack | ❌ No | The UI is static, but it needs the API behind it |

Week 2 is genuinely deployed on Pages:
<https://adityajoshi1027.github.io/student-management-react/>

**For Week 4 the frontend alone could sit on Pages** — the build is static. What cannot go
there is the API and the database, which is the entire point of the week. So Pages would
only replace the Netlify step; you would still need Render and TiDB. That is one platform
fewer, if you prefer it:

1. Set `base: '/student-management-fullstack/'` in `frontend/vite.config.js`. Pages serves
   from a subpath, and without this the deployed page is blank.
2. Build with `VITE_API_BASE_URL` set, and publish `frontend/dist` with an Actions workflow.
3. Add `https://adityajoshi1027.github.io` to `CORS_ORIGIN` on Render.

The catch: on Pages the site lives under `/<repo>/`, which breaks if you ever rename the
repository. Netlify serves from the root. Either works — the guide below uses Netlify
because there is less to get wrong.

---

## What you need before starting

- A GitHub account (you have one: `AdityaJoshi1027`)
- The repo pushed: <https://github.com/AdityaJoshi1027/student-management-fullstack>
- About 30 minutes
- No credit card for any step below

You will end up with two URLs:

```
https://student-management-api.onrender.com   ← the API
https://your-site-name.netlify.app            ← the site you share
```

**Order matters:** database → API → frontend. Each step needs a value from the previous
one.

---

# Step 1 — Create the free MySQL-compatible database (TiDB Cloud)

### 1.1 Sign up

1. Go to <https://tidbcloud.com> and click **Start for Free**.
2. Sign in with GitHub or Google (fastest) or an email address.
3. You land in the **TiDB Cloud console**. A default instance called `Instance0` is created
   automatically — creating one takes about 30 seconds if it isn't there.

Choose **TiDB Cloud Starter** if asked. Do **not** pick Dedicated — that is not free.

### 1.2 Get the connection details

1. Click your instance (`Instance0`).
2. Click **Connect** in the top right.
3. Leave the connection type as **Public**.
4. Set **Connect With** to `mysql` CLI if there's a dropdown — it shows the clearest
   parameters.
5. Click **Generate Password**. **Copy the password immediately** — it is shown once.

The dialog gives you something like:

```
Host:     gateway01.ap-southeast-1.prod.aws.tidbcloud.com
Port:     4000
User:     3xK9aBcDeFgHiJk.root
Database: test
```

Write these four values down. You need all of them in Step 2.

> ⚠️ **The username has two parts**: `3xK9aBcDeFgHiJk.root`. Copy the whole thing, prefix
> included. Using only `root` will fail with an access-denied error.

> ⚠️ **The database is called `test`.** TiDB gives you a fixed database; you cannot create
> your own. This is why the project has `schema-cloud.sql` — it creates only the table, not
> the database.

### 1.3 Allow connections from Render

TiDB Cloud Starter allows public connections by default, but confirm:

1. In your instance, go to **Settings → Networking** (or **Data Service → Network**).
2. If there is an IP allowlist, add `0.0.0.0/0` (allow all) — Render's free tier does not
   give you a fixed outbound IP, so you cannot whitelist a specific address.

> This is acceptable for a demo database with fictional records. It is **not** acceptable
> for real student data. If you ever put real data in here, move to a paid tier with a
> private endpoint.

### 1.4 Create the table

You can run the SQL in TiDB's web console — no local MySQL client needed.

1. In your instance, click **SQL Editor** (or **Import → Run SQL**).
2. Open `backend/schema-cloud.sql` from this repo on GitHub, click **Raw**, and copy the
   whole file.
3. Paste it into the SQL editor and click **Run**.

You should see the `students` table appear in the left-hand schema panel.

**Optional — add the six fictional demo records.** Open `backend/seed.sql` and copy only the
`INSERT` statement (skip the `USE student_management;` line at the top, since you're already
in the `test` database). Run it. If you'd rather start empty, skip this.

### 1.5 Verify

In the SQL editor, run:

```sql
SELECT COUNT(*) FROM students;
```

You should get `6` (or `0` if you skipped the seed). If you get an error that the table does
not exist, re-run step 1.4.

---

# Step 2 — Deploy the API on Render

The repo already contains `render.yaml`, which tells Render how to build it.

### 2.1 Create the service

1. Go to <https://render.com> and sign up with **GitHub**.
2. Authorise Render to read your repositories. You can grant access to just this one repo.
3. In the dashboard, click **New → Blueprint**.
4. Pick the repository **`student-management-fullstack`**.
5. Render reads `render.yaml` and shows a service named **student-management-api**.
6. Click **Apply**.

### 2.2 Fill in the environment variables

Render will ask for the values marked `sync: false` in `render.yaml`. Paste what you wrote
down in Step 1.2:

| Key | Value | Example |
| --- | --- | --- |
| `DB_HOST` | TiDB host | `gateway01.ap-southeast-1.prod.aws.tidbcloud.com` |
| `DB_PORT` | TiDB port | `4000` |
| `DB_USER` | **full** username | `3xK9aBcDeFgHiJk.root` |
| `DB_PASSWORD` | the generated password | `Ab3...` |
| `DB_NAME` | database name | `test` |
| `CORS_ORIGIN` | **temporary placeholder** | `http://localhost:5173` |

`NODE_ENV` and `DB_SSL` are already set to `production` and `true` by `render.yaml` — TLS is
required by TiDB and the code now supports it.

> **Why `CORS_ORIGIN` is a placeholder:** you don't know your Netlify URL yet. You will
> come back and change this in Step 3.5. Setting it to `localhost` now means the API starts
> successfully but rejects the browser until you update it — which is the correct, safe
> default.

Click **Save** / **Deploy**.

### 2.3 Wait for the build

The first build takes 2–5 minutes. Watch the log. A successful deploy ends with:

```
[api] Database "test" is reachable.
[api] Listening on http://localhost:10000
```

The port number is Render's, not 3000 — that's expected, Render sets `PORT` itself.

**If it fails**, the log tells you which of these it is:

| Log message | Cause | Fix |
| --- | --- | --- |
| `Missing required environment variable DB_USER` | A variable wasn't saved | Re-check Step 2.2 |
| `Access denied for user` | Username missing the `xxxx.root` prefix | Copy the full username |
| `self-signed certificate in certificate chain` | TLS verification failed | TiDB's cert should be publicly trusted; check you didn't set `DB_SSL=false` |
| `ECONNREFUSED` / `ETIMEDOUT` | Wrong host or port | Use port `4000`, not `3306`, for TiDB |
| `Table 'test.students' doesn't exist` | Step 1.4 not run | Run `schema-cloud.sql` |

### 2.4 Verify the API is live

Open your service URL plus `/api/health`:

```
https://student-management-api.onrender.com/api/health
```

You should see:

```json
{ "success": true, "status": "ok", "database": "connected", "students": 6 }
```

**If the first request hangs for ~50 seconds, that's normal** — the free service was asleep
and is waking up. Refresh and it will be instant.

Now test a real query:

```
https://student-management-api.onrender.com/api/students
```

You should see the student records. **If you see `[]` but the health check said 6, the seed
didn't load — that's fine, the app just starts empty.**

---

# Step 3 — Deploy the frontend on Netlify

### 3.1 Create the site

1. Go to <https://netlify.com> and sign up with **GitHub**.
2. Click **Add new site → Import an existing project**.
3. Choose **GitHub**, authorise, and pick **`student-management-fullstack`**.

### 3.2 Confirm the build settings

`netlify.toml` in the repo already contains the correct settings, so Netlify should
pre-fill them. Verify they read:

| Setting | Value |
| --- | --- |
| Base directory | `frontend` |
| Build command | `npm ci && npm run build` |
| Publish directory | `frontend/dist` |

If the publish directory shows just `dist`, that is also correct when the base is
`frontend` — Netlify resolves it relative to the base. If it shows something else, type
`dist` and make sure the base is `frontend`.

### 3.3 Add the API URL — the step people forget

**Before** clicking deploy:

1. Click **Add environment variables** (or **Show advanced → New variable**).
2. Add:

| Key | Value |
| --- | --- |
| `VITE_API_BASE_URL` | `https://student-management-api.onrender.com` |

Use **your** Render URL from Step 2.4. No trailing slash.

> ⚠️ **This is baked in at build time.** If you set it wrong, or add it *after* deploying,
> the site will call `localhost:3000` and fail. Changing it later requires a **redeploy**
> (Deploys → Trigger deploy → Clear cache and deploy site).

### 3.4 Deploy

Click **Deploy site**. The build takes about a minute. You'll get a URL like
`https://cheerful-pastry-abc123.netlify.app`.

### 3.5 Connect the two — update CORS

The browser will now be blocked, because the API's `CORS_ORIGIN` still says `localhost`.
This is the allowlist working correctly.

1. Copy your Netlify URL exactly, e.g. `https://cheerful-pastry-abc123.netlify.app`.
2. Go back to **Render → student-management-api → Environment**.
3. Edit `CORS_ORIGIN` and replace the placeholder with that URL:

   ```
   https://cheerful-pastry-abc123.netlify.app
   ```

   No trailing slash. If you also want to keep local development working against the
   deployed API, use a comma-separated list:

   ```
   https://cheerful-pastry-abc123.netlify.app,http://localhost:5173
   ```

4. Click **Save Changes**. Render redeploys automatically (about 1 minute).

### 3.6 Verify it works

Open your Netlify URL. You should see:

- The **Student Management** header
- Records loaded from the database (or "No students yet" if you skipped the seed)
- The stats row showing counts

Try the flows:

1. **Register** a student → the row appears, and the count increases.
2. **Refresh the page** → the record is still there. This proves it's in the database, not
   the browser.
3. **Search** by part of a name.
4. **Edit** a semester, save.
5. **Delete** something — confirm the dialog names the student.

If it shows **"Could not load students"**:

| Symptom | Cause | Fix |
| --- | --- | --- |
| Error mentions `localhost:3000` | `VITE_API_BASE_URL` missing at build time | Add it, then redeploy with **Clear cache** |
| Error, but `/api/health` works in a browser tab | CORS | Step 3.5 — check the URL matches exactly, no trailing slash |
| Hangs ~50s then loads | Free host cold start | Expected. Wait, or upgrade Render |
| "Could not reach the server" | API asleep or crashed | Check Render logs |

---

# Step 4 — Optional polish

### Rename the Netlify URL

**Site configuration → Change site name** → `aditya-student-management` → your URL becomes
`https://aditya-student-management.netlify.app`.

**If you rename, update `CORS_ORIGIN` on Render again** (Step 3.5). This catches people out.

### Add a custom domain

Buy a domain, then **Domain management → Add a domain** in Netlify, and point the DNS
records it shows you. Then add the new origin to `CORS_ORIGIN`. HTTPS is automatic.

### Keep the free API awake

Render sleeps after 15 minutes idle. Options:

- **Do nothing** — the app handles it with the 60s timeout and the "waking up" message.
- **Use a free cron pinger** (e.g. cron-job.org) to hit `/api/health` every 10 minutes. This
  keeps the service awake, but it also means you burn your 750 free instance hours sooner.
  With one service running 24/7 you use ~730 hours/month, which is *just* under the cap —
  so this is workable but leaves no headroom.
- **Upgrade to Render's paid tier** (~$7/month) for no sleeping.

For a portfolio link you share on a CV, the cold start is usually acceptable — mention it or
just let it be.

---

# Security warnings — read before sharing the link

The app has **no authentication**. That was a deliberate choice for a local demo, and it
becomes a real problem the moment it's public.

1. **Anyone can delete all your records.** The API accepts `DELETE` from anyone who finds
   the URL. This is not hypothetical — bots scan for open APIs.
2. **Anyone can insert junk.** The database will fill with spam if it gets indexed.
3. **Never put real student data here.** The records must stay fictional. Putting real
   names, roll numbers or phone numbers on a public, unauthenticated API would be a data
   protection problem, not just a technical one.

**Safer options for a public portfolio link:**

- **Best:** add authentication before sharing widely. That's a real feature, not a tweak —
  it means a login page, sessions or tokens, and protecting the write routes.
- **Middle ground:** deploy a **read-only** version. Comment out the POST/PUT/DELETE routes
  in `backend/src/routes/studentRoutes.js`, redeploy, and describe the write features in
  your README and demo video instead. Visitors can browse; nobody can wreck it.
- **If you keep writes open:** check the database every few days, and be ready to reset it
  by re-running `schema-cloud.sql` after a `DROP TABLE`.

I'd suggest the read-only version for a CV link, and keep full CRUD for your local demo and
screen recording. Be explicit in the README about which one is deployed — claiming full
CRUD on a read-only deployment would be a lie.

---

# What this costs

| Service | Plan | Cost | Limits you'll actually hit |
| --- | --- | --- | --- |
| TiDB Cloud Starter | Free | $0 | 5 GiB storage, 50M request units/month — far beyond a demo |
| Render Web Service | Free | $0 | Sleeps after 15 min idle; 750 instance hours/month |
| Netlify | Free | $0 | 100 GB bandwidth/month — a portfolio site uses a fraction |
| **Total** | | **$0** | |

No credit card is required for any of the three. All three will ask you to verify an email.

---

# Redeploying after code changes

Once connected, both platforms deploy automatically on every push to `main`:

```bash
cd C:\Internship\student-management-fullstack
git add -A
git commit -m "describe the change"
git push
```

- **Frontend change** → Netlify rebuilds in ~1 minute.
- **Backend change** → Render rebuilds in ~2–5 minutes.
- **Database schema change** → run the SQL manually in the TiDB SQL editor. Neither platform
  runs migrations for you.

---

# Quick reference

| What | Where |
| --- | --- |
| Frontend | Netlify dashboard → your site → Deploys |
| API logs | Render dashboard → student-management-api → Logs |
| Environment variables | Render → Environment · Netlify → Site configuration → Environment variables |
| Database | TiDB Cloud console → your instance → SQL Editor |
| Health check | `https://<your-api>.onrender.com/api/health` |
| Redeploy Netlify with new env vars | Deploys → Trigger deploy → **Clear cache and deploy site** |

---

# Honest summary of what I verified

- The `schema-cloud.sql` runs cleanly and creates the table with the right indexes — tested
  against a local MySQL.
- `DB_SSL=true` genuinely encrypts the connection (`Ssl_cipher: TLS_AES_256_GCM_SHA384`) —
  tested.
- With TLS on and a self-signed local certificate, the connection is **correctly rejected**,
  which proves the certificate is verified rather than ignored.
- `VITE_API_BASE_URL` is baked into the production bundle and `localhost:3000` is absent
  from it — tested.
- The cold-start behaviour was tested against a proxy that delayed every response by 8
  seconds: the "waking up" message appeared at 5s and all 7 records loaded at 8s with no
  false error.
- `npm ci` succeeds for both `frontend/` and `backend/`, which is what the build commands
  use.

**What I could not verify:** the actual deployment. I have no Render, Netlify or TiDB
accounts and no authorisation to create them on your behalf. Every step above is written
from the providers' current documentation, but I have not seen these exact URLs go live —
so the first build may still surface something environment-specific. If a step fails, the
error tables in Steps 2.3 and 3.6 cover the common cases.
