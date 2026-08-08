# AI Bug Triage System

Express API + React frontend. A bug report goes in, the Anthropic API returns a
category, severity, summary and suggested fix.

## Layout

```
client/    React 19 + Vite 8, CSS Modules. Only runtime dep: @vercel/analytics.
server/    Express, layered: routes → controllers → services
api/       Vercel functions wrapping the Express app — one file per API path
tests/     Bruno API suite, runs in GitHub Actions against a live LLM
docs/      Architecture, deployment, ADRs
```

`client/` and `server/` are independent npm packages with their own lockfiles.
The root `package.json` exists for the deployment and declares no dependencies.

## Running locally

```bash
npm --prefix server run start   # :3000
npm --prefix client run dev     # :5173
```

Node 22 (`.nvmrc`). The client dev server proxies `/api` and `/health` to :3000,
so the browser stays on one origin and CORS never applies locally.

`server/.env` holds `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL`, `PORT` and
`NODE_ENV=development`. It is gitignored and exists only on a developer machine.

Tests:

```bash
cd tests/bruno && bru run --env ci
```

They require the server running on :3000 and make real LLM calls.

## The API contract is fixed

```
POST /api/triage   { "bugReport": string, "sessionId": string (UUID) }
  200 { category: "ui|backend|performance|data|other",
        severity: "critical|high|medium|low",
        summary: string, suggested_fix: string }
  400 { "error": "bugReport is required and cannot be empty." }
  400 { "error": "sessionId is required and must be a valid UUID." }
  500 { "error": "Something went wrong processing the bug report. Please try again." }

GET  /api/history?sessionId=<uuid>
  200 { reports: [ { id, bug_report, category, severity,
                     summary, suggested_fix, created_at } ] }
  400 { "error": "sessionId is required and must be a valid UUID." }

GET  /health       200 { "status": "ok" }
```

Do not change these shapes without updating the Bruno suite, which asserts them.

`reports` is newest first and is `[]` — not an error — when a session has no
rows. `id` arrives from the driver as a **string**, and `created_at` as a
`Date` that serialises to ISO. Neither response echoes `session_id`: the client
sent it, so returning it carries no information.

**`bugReport` is validated before `sessionId`, and the order is load-bearing.**
Bruno TC-002/003/004/007 send no `sessionId` and assert the exact `bugReport`
message. Swap the two guards and those four fail — not because bugReport
handling broke, but because they would hit the sessionId check first.

## Things that are the way they are for a reason

**`server/src/app.js` builds the app; `server/src/index.js` starts it.** The
split lets the same app object be bound to a port locally and handed to Vercel
as a function, with one definition of the API rather than two.

**`dotenv.config({ override: true })` in `config/env.js`** — the project `.env`
must beat any `ANTHROPIC_*` already exported in the shell, which otherwise
silently routes requests to the wrong host. It also means a shell variable
cannot override `.env` locally; deployed environments have no `.env` at all, so
platform variables win there.

**The gateway ignores Structured Outputs.** `messages.parse()` does not work.
The service constrains the model through the system prompt and parses the text
block defensively. The gateway also returns a leading `thinking` block, so the
code selects the text block rather than `content[0]`.

**The system prompt defines category before severity.** Not cosmetic. When
severity came first, a maximally urgent report made the model answer
`"category": "critical"` — a severity value in the category field — which failed
validation and surfaced as a 500. Bruno TC-011 guards this.

**LLM retry budget is `maxRetries: 1, timeout: 20000`.** Sized to fit inside
Vercel's 60s function ceiling with room to return a real error. Keep
`(maxRetries + 1) × timeout` well under 60s.

**A failed database write fails the whole request.** `triage.controller.js`
awaits `insertBugReport` before responding, so a database problem surfaces as a
500 rather than a 200 with a silently unsaved report. Deliberate: never lose
data quietly, at the cost of a database blip breaking triage.

**Bruno YAML environments need a list, not a map.** `variables:` takes
`- name: / value: / enabled:` entries. A map silently resolves to nothing and
sends the literal `{{VAR}}` over the wire. Run the suite with
`npx --yes @usebruno/cli@latest run --env ci`; each full run writes 5 rows to
the real database and does not clean up, so never assert an exact row count.

**Severity badge label colours deviate from the design reference.** The
specified colours fail WCAG AA against their own 15% fills. See
`docs/adr/0001-severity-badge-label-contrast.md`. Verify with:

```bash
npm --prefix client run contrast
```

**CORS code exists but is inert.** Frontend and API deploy to one origin, so
nothing is cross-origin. It is kept so splitting them apart later is a
configuration change, not a rewrite.

**Vercel Web Analytics imports `@vercel/analytics/react`, not `/next`.** The
snippet in the Vercel dashboard assumes Next.js; this client is Vite. It is
mounted in `main.jsx` beside `<App />` because it renders no DOM.

`mode` is passed explicitly from `import.meta.env.PROD`. The package's
auto-detection reads `process.env.NODE_ENV`, which does not exist in a Vite
browser bundle — the read is wrapped in a try/catch upstream so it does not
throw, it just falls through to `"production"`. Locally that means requesting
`/_vercel/insights/script.js`, a path only the deployed platform serves, and
logging a 404. With the flag, dev loads the debug script instead and reports
events to the console without sending them.

Collection is served by Vercel at `/_vercel/insights/*`, injected at the edge —
there is no file in `api/` for it and none is needed. It requires Web Analytics
to be **enabled for the project in the dashboard**; the package alone does not
turn it on, and until it is, the deployed script 404s the same way dev would.

## Deployment

One Vercel project serves both. Full guide: `docs/DEPLOYMENT.md`.

**Every API path needs its own file in `api/`.** Vercel routes by filesystem, so
adding a route to `app.js` is *not* enough — a path with no matching file never
reaches Express and falls through to the static build, returning HTML. **Local
development cannot catch this**, because the Vite dev proxy forwards every
`/api/*` path to the one Express server; the split only exists when deployed.
This shipped once: `GET /api/history` existed in Express, had no `api/history.js`,
and the client's history load silently failed against a page of HTML while
`POST /api/triage` worked fine. Each file is the same one-line re-export.

`/health` has no function and so is unreachable on Vercel. That is fine — it
exists for CI's readiness probe against a locally started server.

Settings that must not drift:

- **Root Directory: empty.** Setting it to `client` hides `api/` and `server/`,
  and every API request falls through to the static 404 page.
- **Environment variables: `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL` and
  `DATABASE_URL` only.** The two `ANTHROPIC_*` carry the same value in
  Production and Preview. `DATABASE_URL` deliberately does **not** — Production
  points at the Neon production branch, Preview at a non-production branch, so
  preview deployments and CI cannot write into real data. Same variable name,
  different value per scope.
- **Vercel captures variables into a deployment when it is built.** Changing one
  does nothing to deployments that already exist. After any change, trigger a
  fresh build *of the branch you are testing* — not production, not "the newest
  deployment".
- **Never set `NODE_ENV`.** Vercel sets it at runtime already. Setting it
  manually also applies it to the build, where npm treats it as `--omit=dev` and
  skips devDependencies — Vite is one, so the build fails with vite not found.
- **Never set `VITE_API_BASE_URL` or `CORS_ORIGIN`.** Empty is correct; both
  point the app away from its own origin.

Vite substitutes `VITE_*` at build time, and Vercel captures variables into a
deployment at build time. Changing either without rebuilding does nothing.

When debugging a deployment, use the `vercel-deploy-debug` skill and read
`vercel logs` before forming a theory.

## Working style

Explain where state lives and why, especially in the React tree — the author is
learning this codebase well enough to defend its structure in an interview.
Prefer readable over clever. Report failures and wrong guesses plainly.
