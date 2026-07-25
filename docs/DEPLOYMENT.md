# Deployment

Backend on Render, frontend on Vercel. They are separate deployments on
different origins, which is why the API needs a CORS allowlist.

```
Browser ──> Vercel (client/, static build) ──> Render (server/, Express) ──> Anthropic gateway
```

**Do the parts in order.** Vercel needs Render's URL, and Render needs Vercel's
URL, so one of them has to go first — Render.

---

## Before you start

The repository does **not** contain a `.env` file; it is gitignored. Every
secret and setting has to be entered in the Render and Vercel dashboards. You
will need the same `ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` values that are
in your local `server/.env`.

Both apps are pinned to Node 22 (`.nvmrc` in `server/` and `client/`, plus
`engines.node` in both `package.json` files). The hosts read these, so you
should not need to set a Node version by hand.

---

## Part 1 — Backend on Render

Create a **New → Web Service** and connect the `kespana/ai-bug-triager` repo.

| Setting | Value |
| --- | --- |
| Root Directory | `server` |
| Runtime | Node |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Health Check Path | `/health` |

Root Directory is the one people miss. Without it Render builds the repository
root, finds no `package.json`, and fails — the same trap as Vercel.

### Environment variables

Add these under **Environment**:

| Key | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `ANTHROPIC_API_KEY` | your key |
| `ANTHROPIC_BASE_URL` | your gateway URL |

Leave `CORS_ORIGIN` out for now — it is added in Part 3, once the Vercel URL is
confirmed.

> **Do not set `PORT`.** Render assigns one and passes it in. The server reads
> `process.env.PORT` and falls back to 3000 only for local use.

`NODE_ENV=production` is not cosmetic. It makes the server refuse to boot
without an API key, rather than starting up and failing on the first request.

### Confirm it works

Deploy, then from your own machine:

```bash
curl -s https://YOUR-SERVICE.onrender.com/health
```

Expect `{"status":"ok"}`. Then check the API itself:

```bash
curl -s -X POST https://YOUR-SERVICE.onrender.com/api/triage -H 'Content-Type: application/json' -d '{"bugReport":"Login button does nothing on the settings page."}'
```

Expect a JSON object with `category`, `severity`, `summary`, `suggested_fix`.

If you are on Render's free tier the service sleeps after inactivity, so the
first request after a quiet period can take **up to a minute**. That is a cold
start, not a failure.

Note that these two commands succeed even with no CORS configured — `curl`
sends no `Origin` header, so CORS does not apply. CORS only ever affects
browsers. This is worth remembering when debugging: *the API working in `curl`
tells you nothing about whether the browser will accept it.*

---

## Part 2 — Frontend on Vercel

The project should already have **Root Directory** set to `client`. If the site
returns a 404, that is what is missing.

Add one environment variable under **Settings → Environment Variables**:

| Key | Value |
| --- | --- |
| `VITE_API_BASE_URL` | `https://YOUR-SERVICE.onrender.com` |

No trailing slash. The client appends `/api/triage` itself.

> **Redeploy after saving this.** Vite substitutes `VITE_*` variables at *build*
> time, baking the value into the JavaScript bundle. Adding the variable to an
> already-built deployment changes nothing at all. Use **Deployments → ⋯ →
> Redeploy** on the latest one.

Leaving it unset makes the app request `/api/triage` on its own origin. Vercel
has no such route, so it returns its HTML 404 page, and the app reports *"The
server returned an unexpected response"* — that message is the signature of this
exact mistake.

---

## Part 3 — Let the browser through (CORS)

Back on Render, add:

| Key | Value |
| --- | --- |
| `CORS_ORIGIN` | `https://ai-bug-triager.vercel.app,https://ai-bug-triager-*-krisels-projects.vercel.app` |

Comma-separated, no spaces. Two entries:

1. The **production** domain — use the stable one, not a per-deployment hash URL,
   which changes on every deploy.
2. A **preview** pattern. The `*` matches exactly one DNS label, so it covers
   Vercel's per-deployment subdomains without allowing every `*.vercel.app` site
   to call the API. Drop this entry if you do not need previews to work.

Substitute your actual project and account slugs. Render restarts on save.

---

## Part 4 — Verify end to end

Open the Vercel URL and submit a bug report. You should get a result card.

Check the browser console (F12) if not — CORS failures appear there explicitly,
and they never appear in `curl`.

---

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| `404: NOT_FOUND` on Vercel | Root Directory not set to `client` |
| "The server returned an unexpected response" | `VITE_API_BASE_URL` unset, or set but not redeployed — the app is calling Vercel instead of Render |
| "Could not reach the triage service" | Render service down, asleep, or the URL is wrong |
| Console: *blocked by CORS policy* | Origin missing from `CORS_ORIGIN`, or a trailing slash / `http` vs `https` mismatch |
| First request takes ~50s | Render free-tier cold start |
| Render build fails, no `package.json` | Root Directory not set to `server` |
| Server exits on boot | `NODE_ENV=production` with no `ANTHROPIC_API_KEY` — check the Render logs |

Render logs the origin of any request it blocks
(`CORS: blocked request from origin ...`), which is the fastest way to spot a
mismatch between what the browser sends and what the allowlist contains.

---

## What is still missing

History is in-memory React state. It resets on reload and is not shared between
browsers. Persistence is the next phase.
