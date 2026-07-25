import Anthropic from '@anthropic-ai/sdk';
import config from '../config/env.js';
import { AppError } from '../utils/AppError.js';

// Budgeted against the deployment, not just the gateway. Vercel functions are
// killed at 60s on the Hobby plan, and a kill mid-request surfaces as a blank
// platform error rather than the API's own message. Worst case here is
// 2 attempts x 20s plus a retry backoff — roughly 41s, which leaves room to
// fail with a real JSON error the frontend can display.
//
// The previous 3 retries at 30s each could reach two minutes, which was fine on
// a long-lived server and is not survivable on a function. A gateway stall now
// fails fast instead of hanging a spinner the user is watching.
const clientConfig = {
  apiKey: config.anthropicApiKey,
  // The relay returns intermittent 503s; one retry covers a transient blip.
  maxRetries: 1,
  timeout: 20000,
};
if (config.anthropicBaseUrl) {
  clientConfig.baseURL = config.anthropicBaseUrl;
}
const client = new Anthropic(clientConfig);

const MODEL = 'claude-sonnet-4-6';

const CATEGORIES = ['ui', 'backend', 'performance', 'data', 'other'];
const SEVERITIES = ['critical', 'high', 'medium', 'low'];

// NOTE: The aiapiflow.com relay silently ignores `output_config.format`
// (Structured Outputs) — it accepts the request but returns unconstrained
// output. So we constrain the model via the system prompt and parse the
// text block defensively instead of relying on schema-enforced JSON.
const SYSTEM_PROMPT = `You are a bug-triage assistant. Analyze the provided bug report and return triage data.

Respond with ONLY a single raw JSON object. Do NOT wrap it in markdown code fences, and do NOT add any prose before or after it. The object must have exactly these keys:
- "category": one of ${CATEGORIES.map((c) => `"${c}"`).join(', ')}
- "severity": one of ${SEVERITIES.map((s) => `"${s}"`).join(', ')}
- "summary": a 1-2 sentence plain-English summary
- "suggested_fix": a plain-English suggestion for fixing the issue

For category — WHICH PART of the system is at fault:
- "ui": Frontend/UI/rendering issue
- "backend": Server-side, API, logic issue
- "performance": Latency, memory, throughput
- "data": Data corruption, loss, or integrity
- "other": Doesn't fit above

For severity — HOW URGENT it is:
- "critical": System down, all users blocked, data loss risk
- "high": Core feature broken, many users affected
- "medium": Feature partially broken, some users affected
- "low": Minor issue, cosmetic, edge case, or limited impact

"category" and "severity" are independent fields drawn from different lists.
Never put a severity value such as "critical" into "category". Even for the most
urgent report, "category" must still be one of ${CATEGORIES.map((c) => `"${c}"`).join(', ')}.`;

const GENERIC_ERROR = 'Something went wrong processing the bug report. Please try again.';

// Extracts a JSON object from the model's text output. Handles clean JSON,
// markdown-fenced JSON, and JSON surrounded by stray prose.
function extractJson(text) {
  const trimmed = text.trim();

  // Strip ```json ... ``` or ``` ... ``` fences if present.
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    // Fall back to the first balanced-looking {...} span.
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error('No parseable JSON object found in model output');
  }
}

function validateTriage(data) {
  const errors = [];
  if (!CATEGORIES.includes(data.category)) {
    errors.push(`category must be one of ${CATEGORIES.join(', ')}`);
  }
  if (!SEVERITIES.includes(data.severity)) {
    errors.push(`severity must be one of ${SEVERITIES.join(', ')}`);
  }
  if (typeof data.summary !== 'string' || !data.summary.trim()) {
    errors.push('summary must be a non-empty string');
  }
  if (typeof data.suggested_fix !== 'string' || !data.suggested_fix.trim()) {
    errors.push('suggested_fix must be a non-empty string');
  }
  if (errors.length) {
    throw new Error(`Invalid triage shape: ${errors.join('; ')}`);
  }
  return {
    category: data.category,
    severity: data.severity,
    summary: data.summary,
    suggested_fix: data.suggested_fix,
  };
}

// Model output is stochastic, so a well-formed request can still come back with
// the wrong shape — observed in practice as `"category": "critical"`, a severity
// value placed in the category field on a maximally-urgent report. One clean
// retry recovers from that; the alternative is turning a transient wobble into a
// user-facing 500. Network-level retries are separate and handled by the SDK's
// own maxRetries.
const MAX_SHAPE_ATTEMPTS = 2;

/** One request/parse cycle. Throws on a bad shape so the caller can retry. */
async function attemptTriage(bugReport) {
  let response;
  try {
    response = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: bugReport }],
    });
  } catch (error) {
    console.error('LLM request failed:', error.status, error.message);
    // A transport failure is not a shape problem; give up rather than retry on
    // top of the SDK's retries.
    throw new AppError(GENERIC_ERROR, 500);
  }

  if (response.stop_reason === 'max_tokens') {
    console.error('LLM response truncated (stop_reason: max_tokens)');
    throw new AppError(GENERIC_ERROR, 500);
  }

  // The relay returns a leading `thinking` block before the answer, so we
  // must select the text block rather than assume content[0].
  const textBlock = response.content.find((block) => block.type === 'text');
  if (!textBlock) {
    console.error(
      'No text block in LLM response. Block types:',
      response.content.map((b) => b.type)
    );
    throw new AppError(GENERIC_ERROR, 500);
  }

  try {
    return validateTriage(extractJson(textBlock.text));
  } catch (error) {
    console.error('Invalid triage output:', error.message);
    console.error('Raw text block was:', textBlock.text);
    throw error;
  }
}

export async function triageBugReport(bugReport) {
  for (let attempt = 1; attempt <= MAX_SHAPE_ATTEMPTS; attempt += 1) {
    try {
      return await attemptTriage(bugReport);
    } catch (error) {
      // AppError means the call itself failed — retrying will not help.
      if (error instanceof AppError) throw error;

      if (attempt === MAX_SHAPE_ATTEMPTS) {
        console.error(`Triage failed after ${MAX_SHAPE_ATTEMPTS} attempts.`);
        throw new AppError(GENERIC_ERROR, 500);
      }
      console.error(`Retrying triage (attempt ${attempt + 1}/${MAX_SHAPE_ATTEMPTS})…`);
    }
  }
}
