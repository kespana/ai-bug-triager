import { isKnownSeverity, severityLabel } from '../lib/triageVocabulary.js';
import styles from './SeverityBadge.module.css';

/**
 * Severity, rendered as a tinted pill.
 *
 * Stateless and prop-driven, which is what lets the same component serve both
 * the results card and the history rows. It receives a severity value and
 * nothing else about the analysis — no ids, no callbacks — so neither consumer
 * has to know how the other uses it.
 *
 * Accessibility: the label text is always rendered. The dot and the fill are
 * reinforcement, never the sole carrier of meaning, so the badge still reads
 * correctly in greyscale or to a colour-blind user. The dot is aria-hidden
 * because the adjacent text already says what it means.
 *
 * @param {'critical'|'high'|'medium'|'low'} severity
 * @param {'md'|'sm'} [size] - 'md' in the results card, 'sm' in history rows.
 * @param {boolean} [pulse] - play the entrance animation on mount.
 */
export default function SeverityBadge({ severity, size = 'md', pulse = false }) {
  // An unrecognised value still gets a readable pill rather than an invisible
  // one, since tokens.css only defines colours for the four known severities.
  const paletteKey = isKnownSeverity(severity) ? severity : 'unknown';

  return (
    <span
      className={styles.badge}
      data-severity={paletteKey}
      data-size={size}
      data-pulse={pulse ? 'true' : undefined}
    >
      <span className={styles.dot} aria-hidden="true" />
      {severityLabel(severity)}
    </span>
  );
}
