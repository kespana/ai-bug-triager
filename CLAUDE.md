# AI Bug Triage System

Express API + React frontend. A bug report goes in, the Anthropic API returns a
category, severity, summary and suggested fix.

## Layout

```
client/    React 19 + Vite 8, CSS Modules. No other runtime dependencies.
server/    Express, layered: routes → controllers → services
api/       Vercel function wrapping the Express app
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
POST /api/triage   { "bugReport": string }
  200 { category: "ui|backend|performance|data|other",
        severity: "critical|high|medium|low",
        summary: string, suggested_fix: string }
  400 { "error": "bugReport is required and cannot be empty." }
  500 { "error": "Something went wrong processing the bug report. Please try again." }

GET  /health       200 { "status": "ok" }
```

Do not change these shapes without updating the Bruno suite, which asserts them.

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

**Severity badge label colours deviate from the design reference.** The
specified colours fail WCAG AA against their own 15% fills. See
`docs/adr/0001-severity-badge-label-contrast.md`. Verify with:

```bash
npm --prefix client run contrast
```

**CORS code exists but is inert.** Frontend and API deploy to one origin, so
nothing is cross-origin. It is kept so splitting them apart later is a
configuration change, not a rewrite.

## Deployment

One Vercel project serves both. Full guide: `docs/DEPLOYMENT.md`.

Settings that must not drift:

- **Root Directory: empty.** Setting it to `client` hides `api/` and `server/`,
  and every API request falls through to the static 404 page.
- **Environment variables: `ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` only**,
  in both Production and Preview scopes.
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
