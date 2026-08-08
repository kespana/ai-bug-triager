/**
 * The only module in the app that knows the triage API exists.
 *
 * Components call `requestTriage(text)` or `requestHistory()` and get back
 * either plain data or a thrown TriageError whose message is already safe to
 * render. Keeping fetch, the base URL, the session id and error normalisation
 * in one place means the deployment change is a single environment variable,
 * and no component ever has to reason about HTTP status codes — or remember to
 * attach a session id, which every request to this API requires.
 */

import { getSessionId } from '../lib/session.js';

// Empty string => same-origin requests. That is correct in both environments,
// for different reasons: locally the Vite dev proxy forwards /api to Express,
// and in production the API is a function on the same Vercel deployment. The
// variable exists so the API can be moved to its own host without a code
// change — set it to that host's origin and add CORS_ORIGIN on the server.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

/** An error whose `message` is intended to be shown directly to the user. */
export class TriageError extends Error {
  constructor(message, { status } = {}) {
    super(message);
    this.name = 'TriageError';
    this.status = status;
  }
}

const NETWORK_MESSAGE =
  'Could not reach the triage service. Check that the server is running, then try again.';

const UNEXPECTED_MESSAGE = 'The server returned an unexpected response. Please try again.';

/**
 * POST /api/triage
 *
 * @param {string} bugReport
 * @returns {Promise<{category: string, severity: string, summary: string, suggested_fix: string}>}
 * @throws {TriageError}
 */
export async function requestTriage(bugReport) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/triage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bugReport, sessionId: getSessionId() }),
    });
  } catch {
    // fetch only rejects on network-level failure: server down, DNS, CORS.
    throw new TriageError(NETWORK_MESSAGE);
  }

  // The API answers with JSON on success and on both documented error shapes,
  // but a proxy or crash could still return HTML. Parse defensively.
  let body;
  try {
    body = await response.json();
  } catch {
    throw new TriageError(UNEXPECTED_MESSAGE, { status: response.status });
  }

  if (!response.ok) {
    // The backend supplies user-facing copy in `error` for both 400 and 500.
    throw new TriageError(body?.error ?? UNEXPECTED_MESSAGE, { status: response.status });
  }

  return body;
}

/**
 * GET /api/history
 *
 * Every analysis this browser has submitted, newest first. An empty array is
 * the normal answer for a new session, not a failure.
 *
 * @returns {Promise<Array<{id: string, bug_report: string, category: string,
 *   severity: string, summary: string, suggested_fix: string, created_at: string}>>}
 * @throws {TriageError}
 */
export async function requestHistory() {
  // URLSearchParams rather than string concatenation: escaping is handled, and
  // it stays correct if anything less URL-safe than a uuid is ever added here.
  const query = new URLSearchParams({ sessionId: getSessionId() });

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/history?${query}`);
  } catch {
    throw new TriageError(NETWORK_MESSAGE);
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw new TriageError(UNEXPECTED_MESSAGE, { status: response.status });
  }

  if (!response.ok) {
    throw new TriageError(body?.error ?? UNEXPECTED_MESSAGE, { status: response.status });
  }

  // The `{ reports }` envelope is wire format and stops here. `?? []` covers a
  // 200 whose body is not the shape we expect: callers treat that as "no
  // history" rather than crashing on `undefined.length`.
  return body?.reports ?? [];
}
