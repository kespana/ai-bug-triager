import cardStyles from '../styles/card.module.css';
import styles from './EmptyState.module.css';

function SearchIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="21" cy="21" r="13" stroke="currentColor" strokeWidth="3" />
      <path d="M31 31l12 12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Placeholder shown in the results slot before anything has been analysed.
 *
 * Takes no props and holds no state. It exists as its own component so that
 * App's render reads as a single either/or — results or empty — instead of
 * hiding a block of placeholder markup inside a ternary.
 */
export default function EmptyState() {
  return (
    <div className={`${cardStyles.card} ${styles.empty}`}>
      <span className={styles.icon}>
        <SearchIcon />
      </span>
      <p className={styles.title}>No analysis yet</p>
      <p className={styles.hint}>Submit a bug report to get started</p>
    </div>
  );
}
