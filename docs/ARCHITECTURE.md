# System Design & Architecture

**Project:** AI-Powered Bug Triage System
**Status:** Pre-Phase 1 (planning)
**Audience:** This doc is written for the author (a QA engineer learning backend/AI engineering) to reference while building, and for anyone reviewing the portfolio project to understand *why* it's structured this way — not just what it does.

---

## 1. What this system does

A user submits a bug report (typed text or an uploaded text file). The backend sends it to an LLM (Anthropic Claude) with instructions to analyze it. The LLM returns a structured result — `category`, `severity`, `summary`, `suggested_fix` — which the frontend renders as a card. Session history is kept so a user can review past submissions without re-running them.

There is no database in Phase 1–2 and no user accounts at any phase (see Non-Goals). The whole system is one user's browser talking to one Express server talking to one LLM API.

---

## 2. Design philosophy: enterprise patterns, right-sized

The project brief asks to research "enterprise app design patterns" and apply them. The reasoning below is deliberately explicit about *why* each pattern is used, because blindly copying enterprise patterns into a single-user portfolio app is its own mistake — over-engineering a 200-line app with the scaffolding of a 50-engineer codebase makes it harder to read, not more impressive.

The patterns adopted here are the ones that pay for themselves at this scale:

| Pattern                                                    | Why it's included                                                                                                                                                                                                                                                                                                                                                                                         | Why it's *not* gold-plated                                                                                                                                                                |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Layered architecture** (routes → controllers → services) | Separates "parse the HTTP request" from "do the business logic" from "talk to the LLM." This is the #1 pattern in production Express apps because it lets you unit-test business logic without spinning up an HTTP server, and it's the natural seam for adding a database in Phase 3 without touching controllers.                                                                                       | No repository layer yet — there's no database until Phase 3. Adding one now would be an abstraction with nothing to abstract.                                                             |
| **Environment-based configuration** (`.env` + `config.js`) | API keys must never be hardcoded or committed. This is non-negotiable even in a toy project.                                                                                                                                                                                                                                                                                                              | No config-management service, no secrets vault — a `.env` file read once at startup is the right amount of ceremony for one deploy target.                                                |
| **Centralized error handling middleware**                  | One place decides "what does an error response look like," instead of every route reinventing `res.status(500).json(...)`. This is what lets Phase 2's "handle malformed LLM output gracefully" requirement live in one function instead of scattered try/catches.                                                                                                                                        | No custom error class hierarchy (e.g. `ValidationError extends AppError extends Error`) — a single `AppError` with a `statusCode` is enough for the ~3 error types this app actually has. |
| **Input validation at the boundary**                       | The system only validates at the edge (the API request), trusting internal code after that — this is the same principle enterprise systems use to avoid validating the same data five times as it passes through layers.                                                                                                                                                                                  | No schema-validation library (e.g. Zod/Joi) in Phase 1 — a plain `if` check is enough for one field. Reconsider if the request body grows more fields.                                    |
| **Structured, schema-enforced LLM output**                 | This is the one place "enterprise-grade" isn't optional: an LLM that free-forms JSON in a bug-triage tool that other tooling might consume downstream is a reliability bug waiting to happen. Anthropic's Structured Outputs feature (`output_config.format`) constrains generation at the token level, so malformed JSON becomes structurally impossible rather than something you catch after the fact. | No retry-with-repair loop, no fallback model — the SDK's built-in retry (429/5xx, exponential backoff) plus schema enforcement covers the realistic failure modes for a single-user tool. |

The throughline: **every pattern here is justified by a concrete failure mode or a concrete Phase 3 requirement, not by "that's what big companies do."**

---

## 3. Tech stack (confirmed)

| Layer           | Choice                                                                      | Notes        |
| --------------- | --------------------------------------------------------------------------- | ------------ |
| Frontend        | React                                                                       | Phase 3      |
| Backend         | Node.js + Express                                                           | Phase 1      |
| LLM             | Anthropic Claude API (`claude-haiku-4-5`, via official `@anthropic-ai/sdk`) | Phase 2      |
| Database        | Supabase or MongoDB Atlas                                                   | Phase 3 only |
| Deployment      | Vercel (frontend) + Render (backend)                                        | Phase 3      |
| Version control | GitHub (public repo)                                                        | Ongoing      |

---

## 4. High-level request flow (target state, Phase 3)

```
┌─────────────┐        POST /api/triage         ┌──────────────────────┐
│   React UI  │ ───────────────────────────────▶ │   Express Backend    │
│ (textarea / │        { bugReport: "..." }       │                      │
│ file upload)│ ◀─────────────────────────────── │  routes → controller │
└─────────────┘     { category, severity,         │       → service      │
                       summary, suggested_fix }    └──────────┬───────────┘
                                                               │
                                                     Structured Outputs
                                                     request (JSON Schema
                                                     enforced)
                                                               │
                                                               ▼
                                                    ┌─────────────────────┐
                                                    │  Anthropic Claude    │
                                                    │  Messages API        │
                                                    └─────────────────────┘
```

In Phase 1, the right-hand side (LLM call) doesn't exist yet — the controller returns a hardcoded object matching the same shape the LLM will eventually produce. This matters: **the API contract is decided now, in Phase 1, precisely so Phase 2 is a one-file swap** (hardcoded response → real LLM call) instead of a rewrite.

---

## 5. Folder structure

```
AI Bug Triage System/
├── docs/
│   └── ARCHITECTURE.md          ← this file
├── server/                      ← Express backend
│   ├── src/
│   │   ├── index.js             ← app entry point: creates Express app, mounts routes, starts server
│   │   ├── config/
│   │   │   └── env.js           ← reads and validates environment variables once, exports a typed config object
│   │   ├── routes/
│   │   │   └── triage.routes.js ← defines POST /api/triage, wires it to the controller
│   │   ├── controllers/
│   │   │   └── triage.controller.js  ← parses req/res, calls the service, shapes the HTTP response
│   │   ├── services/
│   │   │   └── triage.service.js     ← business logic: Phase 1 = hardcoded object, Phase 2 = real LLM call
│   │   ├── middleware/
│   │   │   └── errorHandler.js  ← centralized error-to-HTTP-response translation
│   │   └── utils/
│   │       └── AppError.js      ← small custom error class carrying a statusCode
│   ├── .env.example             ← documents required env vars without leaking real values
│   ├── package.json
│   └── README.md                ← how to run the backend locally (required by the project's non-functional requirements)
└── client/                      ← React frontend (Phase 3)
```

**Why `server/` and `client/` as siblings instead of one flat repo:** Vercel deploys the frontend and Render deploys the backend independently. Keeping them as separate top-level folders (rather than interleaved) means each platform's build step only needs to look at its own folder, and it mirrors how the two halves will eventually live in independent deploy pipelines.

**Why routes/controllers/services are separate files even in Phase 1 when the service is just a hardcoded return:** The alternative — putting the logic directly in the route file — would mean Phase 2 requires restructuring the file, not just replacing a function body. Setting up the seam now costs one extra file and pays for itself the moment the LLM call is added.

---

## 6. API contract

### `POST /api/triage`

**Request:**
```json
{
  "bugReport": "When I click submit on the checkout page, nothing happens and the console shows a 500 error."
}
```

| Field       | Type   | Required | Validation                                            |
| ----------- | ------ | -------- | ----------------------------------------------------- |
| `bugReport` | string | yes      | non-empty after trimming; reject with `400` otherwise |

**Response — `200 OK`:**
```json
{
  "category": "backend",
  "severity": "high",
  "summary": "Checkout submission fails silently due to a server-side 500 error.",
  "suggested_fix": "Check server logs for the checkout endpoint's 500 error; likely an unhandled exception in the payment or order-creation logic."
}
```

| Field           | Type   | Allowed values                                            |
| --------------- | ------ | --------------------------------------------------------- |
| `category`      | string | `"ui"`, `"backend"`, `"performance"`, `"data"`, `"other"` |
| `severity`      | string | `"critical"`, `"high"`, `"medium"`, `"low"`               |
| `summary`       | string | plain-English, 1–2 sentences                              |
| `suggested_fix` | string | plain-English suggestion                                  |

**Response — error cases:**

| Status | When                                                        | Body                                                                               |
| ------ | ----------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `400`  | `bugReport` missing or empty                                | `{ "error": "bugReport is required and cannot be empty." }`                        |
| `500`  | LLM call fails after retries, or any unhandled server error | `{ "error": "Something went wrong processing the bug report. Please try again." }` |

This contract is fixed as of Phase 1 and does not change in Phase 2 — Phase 2 only changes *how* the response body gets produced (hardcoded → LLM-generated), not its shape. This is the point of designing the contract before building the LLM integration.

---

## 7. LLM integration design (Phase 2)

This section is written now, ahead of Phase 2, so the Phase 1 code is built with the right seams. It won't be implemented until Phase 2.

### 7.1 Why Structured Outputs, not prompting for JSON, not tool use

Three ways exist to get JSON out of Claude:

1. **Prompt engineering** ("please respond with only JSON in this format") — unreliable. The model can wrap output in a markdown fence, add a preamble, or produce near-valid JSON with a trailing comma. Rejected.
2. **Tool use** (define a "tool" whose input schema is the shape you want, force the model to "call" it) — reliable, and the standard approach for agentic workflows where the structured data triggers a further action. Workable, but adds a layer of indirection (unwrapping a `tool_use` block) that isn't needed here.
3. **Structured Outputs** (`output_config.format` with a JSON Schema, via the Anthropic SDK's `client.messages.parse()`) — the response *is* the structured object. The schema is compiled into the generation process itself, so the model cannot produce output that violates it. This is the most direct fit for this app, because the structured object *is* the deliverable, not an intermediate step.

**Decision: Structured Outputs.** This also directly satisfies the Phase 2 requirement "handle malformed or unexpected LLM responses gracefully" — with schema enforcement, most of that requirement is solved at the API level rather than in application code. What's left to handle in code is a much shorter list (see 7.3).

### 7.2 Model choice

`claude-opus-4-8`, called via the official `@anthropic-ai/sdk` for Node.js — never raw `fetch`/`axios` against the REST endpoint, since the SDK handles auth headers, retries, and typed responses for us. Model choice can be revisited later (e.g. a cheaper/faster model) once the pipeline is proven; it does not affect the API contract.

### 7.3 What's still handled in application code

Even with schema enforcement, two situations are out of the model's schema and need explicit handling:

- **`stop_reason: "max_tokens"`** — the response was cut off before the schema could be completed (unlikely for this small a schema, but not impossible). Detect this and return the `500` "something went wrong" response rather than forwarding truncated JSON.
- **Network/API failures** (rate limit, timeout, Anthropic-side outage) — the SDK auto-retries transient errors (429, 5xx) with exponential backoff by default (`max_retries`, default 2). If it still fails after retries, catch the typed SDK exception and return `500`.

Both cases route through the same centralized error-handling middleware set up in Phase 1 — this is precisely why that middleware was built early rather than deferred.

### 7.4 Prompt design (sketch, to be refined in Phase 2)

The system prompt instructs Claude to act as a bug-triage assistant, given the bug report as the user message, with the schema enforced via `output_config.format` rather than described in prose. Because the schema is enforced structurally, the prompt only needs to convey the *semantics* of each field (what makes something "critical" vs "high", what a "suggested fix" should look like) — not the JSON shape, which the schema already guarantees.

---

## 8. Frontend design (Phase 3, sketch)

- A text area for pasting a bug report, plus a file upload input (accepts `.txt`) that reads the file client-side and populates the same text area — so the backend only ever needs to handle one input shape (`bugReport: string`), not two.
- A "Process" button that calls `POST /api/triage`, disables itself while the request is in flight, and shows a loading state (the non-functional requirement caps response time at 10s, so a spinner rather than a blocking freeze matters).
- A results card with labeled fields and a color-coded severity badge (e.g. red/orange/yellow/green for critical/high/medium/low).
- Session history: an in-memory array of past `{ bugReport, result, timestamp }` entries, rendered as a list the user can click back into. Phase 3 upgrades this to persist via Supabase/MongoDB Atlas — the in-memory shape is designed to map directly onto a future database row, so persisting it later is a storage-layer swap, not a redesign.

---

## 9. Non-goals (explicitly out of scope, per project requirements)

- User authentication
- Persistent storage before Phase 3
- Bulk/batch file processing
- Integration with Jira or other bug trackers
- Multi-user support of any kind

Keeping these explicit prevents scope creep from "enterprise-pattern" research pulling in things like auth middleware or multi-tenancy that this project doesn't need.

---

## 10. Open questions / decisions deferred to their relevant phase

- **Phase 2:** Exact prompt wording and category/severity enum values — will be tuned against real example bug reports once the integration is live.
- **Phase 3:** Supabase vs. MongoDB Atlas — deferred until Phase 3 planning; both satisfy the same storage need (a table/collection of triage results), so the choice can be made when it's actually needed rather than now.
