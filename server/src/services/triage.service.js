import Anthropic from '@anthropic-ai/sdk';
import config from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const clientConfig = {
  apiKey: config.anthropicApiKey,
  // The relay returns intermittent 503s; retry a few times before giving up.
  maxRetries: 3,
  timeout: 30000,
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
- "other": Doesn't fit above`;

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

export async function triageBugReport(bugReport) {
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
    const parsed = extractJson(textBlock.text);
    return validateTriage(parsed);
  } catch (error) {
    console.error('Failed to parse triage JSON:', error.message);
    console.error('Raw text block was:', textBlock.text);
    throw new AppError(GENERIC_ERROR, 500);
  }
}
