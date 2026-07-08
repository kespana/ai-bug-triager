# Phase 2 Handoff Prompt

**Project:** AI-Powered Bug Triage System  
**Date:** 2026-07-08  
**Phase:** 2 — LLM Integration  
**Status:** Ready to implement

---

## Context

Phase 1 is complete. The Express backend has a full layered architecture (routes → controllers → services) with:
- `POST /api/triage` endpoint that accepts a bug report
- Input validation (rejects empty/missing `bugReport`)
- Centralized error handling
- Hardcoded response in `triage.service.js` matching the API contract

The API contract (request/response shape) is **fixed and will not change in Phase 2** — only the source changes from hardcoded to LLM-generated.

---

## Current State

**File structure:**
```
server/
├── src/
│   ├── index.js                    ← app entry point
│   ├── config/env.js               ← reads .env
│   ├── routes/triage.routes.js      ← POST /api/triage
│   ├── controllers/triage.controller.js  ← validates input, calls service
│   ├── services/triage.service.js   ← **needs LLM integration here**
│   ├── middleware/errorHandler.js   ← catches all errors
│   └── utils/AppError.js            ← error class
├── .env                            ← local config (not committed)
├── .env.example                    ← documents required vars
├── package.json                    ← express, dotenv installed
└── README.md                        ← backend setup docs
```

**Current hardcoded response** (in `triage.service.js`):
```javascript
{
  "category": "backend",
  "severity": "high",
  "summary": "Checkout submission fails silently due to a server-side 500 error.",
  "suggested_fix": "Check server logs for the checkout endpoint's 500 error; likely an unhandled exception in the payment or order-creation logic."
}
```

---

## Phase 2 Requirements

### What to implement:

1. **Add Anthropic SDK to dependencies**
   - Install `@anthropic-ai/sdk` in `server/package.json`
   - This is the official Node.js SDK for Claude

2. **Update environment configuration** (`server/src/config/env.js`)
   - Require `ANTHROPIC_API_KEY` env var (throw if missing in production)
   - Export the API key for use in the service

3. **Replace hardcoded response with LLM call** (`server/src/services/triage.service.js`)
   - Use `client.messages.parse()` (Structured Outputs) to call Claude
   - Pass the bug report to Claude with a system prompt
   - Schema to enforce (same as the hardcoded response shape):
     ```typescript
     {
       category: "ui" | "backend" | "performance" | "data" | "other",
       severity: "critical" | "high" | "medium" | "low",
       summary: string,
       suggested_fix: string
     }
     ```

4. **Handle failure modes** (in the service or error handler)
   - `stop_reason: "max_tokens"` → return 500 error (schema was cut off)
   - Network/API failures → SDK auto-retries (default: 2 retries); if still fails, catch error and throw `AppError`
   - Both error types flow through the existing `errorHandler` middleware

5. **Update `.env.example`**
   - Add `ANTHROPIC_API_KEY=` line to document the new required variable

6. **Update `server/README.md`**
   - Document that `ANTHROPIC_API_KEY` must be set for the server to run

### Why this structure:

- The controller and error handler are already built to support LLM failures
- The service is the **only** file that changes — no re-architecture needed
- The API contract stays identical (request/response shape doesn't change)
- Centralized error handling means LLM timeout/rate-limit failures are handled in one place

---

## Model & Schema Details

**Model:** `claude-haiku-4-5` (via `@anthropic-ai/sdk`)  
**API method:** `client.messages.parse()` (Structured Outputs)

**JSON Schema for output_config.format:**
```json
{
  "type": "object",
  "properties": {
    "category": {
      "type": "string",
      "enum": ["ui", "backend", "performance", "data", "other"]
    },
    "severity": {
      "type": "string",
      "enum": ["critical", "high", "medium", "low"]
    },
    "summary": {
      "type": "string",
      "description": "1-2 sentence plain-English summary"
    },
    "suggested_fix": {
      "type": "string",
      "description": "Plain-English suggestion for fixing the issue"
    }
  },
  "required": ["category", "severity", "summary", "suggested_fix"]
}
```

**System prompt (sketch, to be refined):**
```
You are a bug-triage assistant. Analyze the provided bug report and return structured triage data.

For severity:
- "critical": System down, all users blocked, data loss risk
- "high": Core feature broken, many users affected
- "medium": Feature partially broken, some users affected
- "low": Minor issue, cosmetic, edge case, or limited impact

For category:
- "ui": Frontend/UI/rendering issue
- "backend": Server-side, API, logic issue
- "performance": Latency, memory, throughput
- "data": Data corruption, loss, or integrity
- "other": Doesn't fit above

Return only the structured JSON response.
```

---

## Testing Checklist for Phase 2

After implementing:

- [ ] Start server with valid `ANTHROPIC_API_KEY` in `.env` → server starts without error
- [ ] POST valid bug report → returns structured response from Claude
- [ ] Response has all required fields (`category`, `severity`, `summary`, `suggested_fix`)
- [ ] Response values match enum constraints (category from list, severity from list)
- [ ] POST with empty/missing `bugReport` → still returns 400 (controller validation unchanged)
- [ ] Unset `ANTHROPIC_API_KEY` in production mode → server fails to start with clear error
- [ ] Test rate-limit scenario (optional) → SDK retries, then returns 500 if exhausted

---

## Commands to Run Phase 2

```bash
# Install new dependency
cd server
npm install @anthropic-ai/sdk

# Update .env with your actual API key
# (or use a test key for dry-run testing)
echo "ANTHROPIC_API_KEY=sk-..." >> .env

# Start server and test
npm start

# In another terminal:
curl -X POST http://localhost:3000/api/triage \
  -H "Content-Type: application/json" \
  -d '{"bugReport": "Your bug description here"}'
```

---

## Notes

- **Do not change the API contract.** The response shape is fixed. Phase 2 is a one-file swap (service logic), not a redesign.
- **Use Structured Outputs, not tool use or prompt engineering.** The schema is enforced at the token level, so malformed responses become structurally impossible.
- **Lean on SDK defaults.** The `@anthropic-ai/sdk` auto-retries transient errors (429, 5xx). You only need to handle "still failed after retries" and "max_tokens" cases.
- **ARCHITECTURE.md section 7** has full design rationale if you need to reference why these choices were made.

---

## Architecture Reference

See `/Users/kmneri/Documents/Projects/AI Bug Triage System/docs/ARCHITECTURE.md` for:
- Full design philosophy (why each pattern is included)
- API contract details (request/response fields and validation rules)
- LLM integration design (sections 7.1–7.4)
- Why Structured Outputs vs. other approaches

