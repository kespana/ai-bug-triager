import Anthropic from '@anthropic-ai/sdk';
import config from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const clientConfig = { apiKey: config.anthropicApiKey };
if (config.anthropicBaseUrl) {
  clientConfig.baseURL = config.anthropicBaseUrl;
}
const client = new Anthropic(clientConfig);

const TRIAGE_SCHEMA = {
  type: 'object',
  properties: {
    category: {
      type: 'string',
      enum: ['ui', 'backend', 'performance', 'data', 'other'],
    },
    severity: {
      type: 'string',
      enum: ['critical', 'high', 'medium', 'low'],
    },
    summary: {
      type: 'string',
      description: '1-2 sentence plain-English summary',
    },
    suggested_fix: {
      type: 'string',
      description: 'Plain-English suggestion for fixing the issue',
    },
  },
  required: ['category', 'severity', 'summary', 'suggested_fix'],
};

const SYSTEM_PROMPT = `You are a bug-triage assistant. Analyze the provided bug report and return structured triage data.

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

Return only the structured JSON response.`;

export async function triageBugReport(bugReport) {
  try {
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: bugReport,
        },
      ],
      output_config: {
        format: {
          type: 'json_schema',
          schema: TRIAGE_SCHEMA,
        },
      },
    });

    if (response.stop_reason === 'max_tokens') {
      throw new AppError(
        'Something went wrong processing the bug report. Please try again.',
        500
      );
    }

    const result = response.content[0];
    if (result.type !== 'text') {
      throw new AppError(
        'Something went wrong processing the bug report. Please try again.',
        500
      );
    }

    return JSON.parse(result.text);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    console.error('LLM call failed:', error);
    throw new AppError(
      'Something went wrong processing the bug report. Please try again.',
      500
    );
  }
}
