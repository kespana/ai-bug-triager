# Deployment

Frontend and API deploy together as a single Vercel project.

```
Browser ──> Vercel ─┬─> client/dist       static React build
                    └─> /api/triage       function wrapping the Express app
                                            └──> Anthropic gateway
```

Because both are served from one origin, the browser never makes a
cross-origin request. There is no CORS to configure and no second host to keep
running.

---

## How one repo produces both

`server/src/app.js` builds the Express application and exports it without
starting it. Two things consume that export:

| Consumer | Purpose |
| --- | --- |
| `server/src/index.js` | Binds it to a port. Local development and CI. |
| `api/triage.js` | Hands it to Vercel as a function. Production. |

An Express app is already a `(request, response)` handler, so Vercel can invoke
it directly. There is one implementation of the API, not two that have to be
kept in step — and the Bruno suite still tests it by starting a real server, so
CI is unchanged by the deployment shape.

Vercel's filesystem routing maps `api/triage.js` to the `/api/triage` path,
which is the route the Express app already declares. No rewrite rules involved.

### Files that drive the build

| File | Role |
| --- | --- |
| `vercel.json` | Install both packages, build the client, expose `api/`, set the function timeout |
| `package.json` (root) | Exists for the deployment, not for dependencies. `type: module` is required, otherwise Node reads `api/triage.js` as CommonJS and its `import` fails |
| `.vercelignore` | Keeps tests and docs out of the upload |

Dependencies stay in `client/package.json` and `server/package.json`. The root
manifest deliberately declares none.

---

## One-time setup

In the Vercel project:

| Setting | Value |
| --- | --- |
| Root Directory | **empty** — the repository root |
| Framework Preset | Other |
| Build / Install / Output | leave blank; `vercel.json` supplies them |

> If you previously set Root Directory to `client`, **clear it**. The build now
> starts from the repository root so that `api/` and `server/` are visible.
> Leaving it set means Vercel never sees the API and every request to
> `/api/triage` falls through to the static 404 page.

### Environment variables

Under **Settings → Environment Variables**:

Set exactly two, in **both** the Production and Preview scopes:

| Key | Value |
| --- | --- |
| `ANTHROPIC_API_KEY` | your key |
| `ANTHROPIC_BASE_URL` | your gateway URL |

The repository contains no `.env` file — it is gitignored — so these must be
entered here. Marking the key **Sensitive** is recommended; note that Vercel
then refuses to add it to the Development scope, which is fine because nothing
reads that scope unless you run `vercel dev`.

### Do not set these

**`NODE_ENV`.** Vercel already sets it to `production` for both Production and
Preview deployments. Setting it *yourself* additionally applies it to the build
step, where `npm ci` interprets it as `--omit=dev` and skips devDependencies.
Vite lives in the client's devDependencies, so the build then fails with vite
not found. Verified: `NODE_ENV=production npm ci` in `client/` installs no vite.

**`VITE_API_BASE_URL`.** Empty means same-origin, which is what this layout
wants. Setting it points the browser at some other host.

**`CORS_ORIGIN`.** Nothing is cross-origin. The allowlist code stays in the
server so that splitting the API onto its own host later is a configuration
change rather than a rewrite.

### Environment variables apply from the next build onward

Vercel captures variables into a deployment when it is built. Adding or changing
one does **not** affect deployments that already exist — those keep the values
they were built with, forever. After any change here, trigger a fresh
deployment *of the branch you are testing*, or the change has no effect.

---

## Deploy and verify

Push to the branch Vercel is watching, then:

```bash
curl -s -X POST https://YOUR-APP.vercel.app/api/triage -H 'Content-Type: application/json' -d '{"bugReport":"Login button does nothing on the settings page."}'
```

Expect JSON with `category`, `severity`, `summary`, `suggested_fix`. Then open
the site and submit a report through the UI.

---

## The 60-second ceiling

Vercel functions are killed at 60s on the Hobby plan (300s on Pro). This is the
one constraint the single-deployment layout introduces, and the Anthropic client
is configured around it:

```js
maxRetries: 1,
timeout: 20000,
```

Worst case is two attempts plus backoff — roughly 41s, comfortably inside the
budget, leaving room to return a real JSON error the frontend can display. A
kill at 60s would instead surface as an opaque platform error.

Typical requests complete in about 4s. The previous settings (3 retries at 30s)
could reach two minutes, which was survivable on a long-lived server and is not
on a function.

If genuine responses start exceeding 20s, raise `timeout` and lower
`maxRetries` so that `(maxRetries + 1) × timeout` stays under 60s. Both live in
`server/src/services/triage.service.js`.

---

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| `404: NOT_FOUND` on the site | Root Directory not empty, or the build produced no output |
| "The server returned an unexpected response" | The request reached the static site instead of the function — Root Directory still set to `client`, or `VITE_API_BASE_URL` set when it should be empty |
| "Could not reach the triage service" | Function crashed on boot; check the Vercel function logs |
| Function log: `ANTHROPIC_API_KEY ... required in production` | Environment variable not set on Vercel |
| `FUNCTION_INVOCATION_TIMEOUT` | Exceeded 60s; see the ceiling section above |
| `Cannot find module` in the function log | `installCommand` did not install `server/` dependencies; check the build log |
| Build fails with `vite: not found` | `NODE_ENV=production` is set as a project variable, so `npm ci` skipped devDependencies. Delete the variable |
| 404 on a preview you just redeployed | Redeployed the wrong branch. Each branch gets its own preview, and redeploying pushes that branch's deployment to the top of the list, so "redeploy the newest" keeps hitting the same one. Check the `…-git-<branch>-…` alias |

Vercel's deployment list mixes branches together. `vercel ls <project>` plus
`vercel inspect <url>` shows the `…-git-<branch>-…` alias for each, which is the
reliable way to tell which branch a deployment actually came from. Build
duration is a useful smell too: a branch with nothing to build finishes in a
couple of seconds.

Function logs are under **Deployments → the deployment → Functions**. The server
logs the reason for every 500 it returns, so the cause is usually one line.

---

## Splitting them apart later

If the API outgrows a function — longer runtimes, background work, websockets —
the pieces are already in place:

1. Deploy `server/` to a host that runs a process (Render, Fly, Railway).
   Root directory `server`, build `npm ci`, start `npm start`, health
   check `/health`.
2. Set `CORS_ORIGIN` there to this app's origin. Entries may contain a single
   `*` matching one DNS label, which covers Vercel preview URLs without
   allowing every `*.vercel.app` site.
3. Set `VITE_API_BASE_URL` on Vercel to the new host and **redeploy**, since
   Vite bakes that value in at build time.

No application code changes.

---

## What is still missing

History is in-memory React state. It resets on reload and is not shared between
browsers. Persistence is the next phase.
