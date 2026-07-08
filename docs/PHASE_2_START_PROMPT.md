# Claude Code Phase 2 Start Prompt

Copy and paste this into a new Claude Code session to begin Phase 2:

---

## Start Here (Paste Into Claude Code)

I'm continuing the AI Bug Triage System. Phase 1 is complete (Express backend with hardcoded response). For Phase 2, I need to integrate the Anthropic Claude API using Structured Outputs.

**Current state:**
- Backend at `/Users/kmneri/Documents/Projects/AI Bug Triage System/server/`
- `POST /api/triage` endpoint accepts `{ bugReport: string }` and returns a hardcoded response
- Response shape is fixed (category, severity, summary, suggested_fix)
- Error handling and validation are already in place

**Phase 2 tasks:**
1. Add `@anthropic-ai/sdk` to dependencies
2. Update `server/src/config/env.js` to require `ANTHROPIC_API_KEY`
3. Replace the hardcoded response in `server/src/services/triage.service.js` with a real LLM call using `client.messages.parse()` (Structured Outputs)
4. Handle two failure modes: `stop_reason: "max_tokens"` and network failures (SDK auto-retries, then error on exhaustion)
5. Update `.env.example` and `server/README.md` to document `ANTHROPIC_API_KEY`

**Schema to enforce (no change to API contract):**
```json
{
  "category": "ui|backend|performance|data|other",
  "severity": "critical|high|medium|low",
  "summary": "string (1-2 sentences)",
  "suggested_fix": "string (suggestion)"
}
```

Full handoff details are in `docs/PHASE_2_HANDOFF.md` and architecture details in `docs/ARCHITECTURE.md` (sections 7.1–7.4).

Test with: `curl -X POST http://localhost:3000/api/triage -H "Content-Type: application/json" -d '{"bugReport":"test bug"}'`

Before running, ensure `server/.env` exists with a valid `ANTHROPIC_API_KEY`. See `.env.example` for the required format.

---

## Reference Files

- **Handoff doc:** `docs/PHASE_2_HANDOFF.md` (full checklist, testing guide, failure modes)
- **Architecture:** `docs/ARCHITECTURE.md` (design philosophy, why Structured Outputs)
- **Backend README:** `server/README.md` (setup, how to run)
