import SeverityBadge from './SeverityBadge.jsx';
import { reportTitle } from '../lib/analysis.js';
import styles from './HistoryRow.module.css';

function ChevronIcon() {
  return (
    <svg width="8" height="13" viewBox="0 0 8 13" fill="none" aria-hidden="true">
      <path
        d="M1.5 1.5L6.5 6.5L1.5 11.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * One past analysis, as a clickable row.
 *
 * Reports the id upward instead of the whole record. App already holds the
 * history array, so passing an id keeps a single source of truth — the row
 * never becomes a second place where an analysis object lives.
 *
 * A real <button> rather than a div with a click handler: this is an action,
 * and buttons come with keyboard activation, focus handling and the right
 * screen-reader role at no cost.
 *
 * @param {import('../lib/analysis.js').Analysis} analysis
 * @param {boolean} isSelected - currently shown in the results card.
 * @param {(id: string) => void} onSelect
 */
export default function HistoryRow({ analysis, isSelected, onSelect }) {
  return (
    <li className={styles.item}>
      <button
        type="button"
        className={styles.row}
        onClick={() => onSelect(analysis.id)}
        // aria-current tells assistive tech which row is on screen, and gives
        // CSS something to style without a second "selected" class.
        aria-current={isSelected ? 'true' : undefined}
      >
        <span className={styles.title}>{reportTitle(analysis.report)}</span>
        <SeverityBadge severity={analysis.severity} size="sm" />
        <span className={styles.chevron}>
          <ChevronIcon />
        </span>
      </button>
    </li>
  );
}
