/**
 * The analysis record the UI works with, and the formatting helpers for it.
 *
 * The API returns `suggested_fix` in snake_case. Rather than let that spread
 * through the component tree, the shape is normalised once here at the
 * boundary. Components consume a plain camelCase object and never have to know
 * what the wire format looks like — which also means a contract change is a
 * one-file edit.
 *
 * @typedef {object} Analysis
 * @property {string} id           - stable key for React lists and history lookup
 * @property {number} createdAt    - epoch ms, set when the analysis came back
 * @property {string} report       - the original text that was submitted
 * @property {string} category
 * @property {string} severity
 * @property {string} summary
 * @property {string} suggestedFix
 */

/**
 * @param {string} report - the submitted bug report.
 * @param {{category: string, severity: string, summary: string, suggested_fix: string}} result
 * @returns {Analysis}
 */
export function createAnalysis(report, result) {
  return {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    report,
    category: result.category,
    severity: result.severity,
    summary: result.summary,
    suggestedFix: result.suggested_fix,
  };
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** "Today at 2:14 PM" for today's analyses, "12 Mar at 2:14 PM" otherwise. */
export function formatTimestamp(createdAt) {
  const date = new Date(createdAt);
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  if (isSameDay(date, new Date())) return `Today at ${time}`;

  const day = date.toLocaleDateString([], { day: 'numeric', month: 'short' });
  return `${day} at ${time}`;
}

const MAX_TITLE_LENGTH = 120;

/**
 * A one-line label for a report, used as the history row title. Takes the first
 * non-empty line so a report that opens with a blank line still gets a title.
 */
export function reportTitle(report) {
  const firstLine = report
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0);

  if (!firstLine) return 'Untitled report';
  return firstLine.length > MAX_TITLE_LENGTH
    ? `${firstLine.slice(0, MAX_TITLE_LENGTH).trimEnd()}…`
    : firstLine;
}
