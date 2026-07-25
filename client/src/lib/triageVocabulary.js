/**
 * The API's severity and category values are lowercase enum strings. The UI
 * needs human-readable labels for them. Keeping that mapping here — rather than
 * inline in JSX — means there is exactly one place to look when the backend
 * vocabulary changes, and the same label is used everywhere the value appears.
 *
 * Colour is deliberately NOT in this file. Badges select their palette in CSS
 * via a `data-severity` attribute, so appearance stays in the stylesheet.
 */

const SEVERITY_LABELS = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const CATEGORY_LABELS = {
  ui: 'UI',
  backend: 'Backend',
  performance: 'Performance',
  data: 'Data',
  other: 'Other',
};

/** Known severity values, ordered most to least urgent. */
export const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low'];

/**
 * Title-cases an unrecognised enum value so an unexpected payload degrades to
 * readable text instead of a blank badge.
 */
function humanise(value) {
  if (typeof value !== 'string' || value.length === 0) return 'Unknown';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function severityLabel(value) {
  return SEVERITY_LABELS[value] ?? humanise(value);
}

export function categoryLabel(value) {
  return CATEGORY_LABELS[value] ?? humanise(value);
}

/** True when the value has a defined colour treatment in tokens.css. */
export function isKnownSeverity(value) {
  return Object.hasOwn(SEVERITY_LABELS, value);
}
