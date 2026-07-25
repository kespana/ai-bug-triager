import HistoryRow from './HistoryRow.jsx';
import cardStyles from '../styles/card.module.css';
import styles from './HistoryList.module.css';

/**
 * Past analyses, newest first.
 *
 * Owns nothing. The array lives in App because the results card and this list
 * read the same records, and selecting a row changes what the card shows —
 * so the state has to sit at their nearest common ancestor.
 *
 * Renders nothing at all when the history is empty, so the first run shows a
 * clean single-column result rather than an empty labelled box.
 *
 * @param {import('../lib/analysis.js').Analysis[]} history
 * @param {string | null} selectedId
 * @param {(id: string) => void} onSelect
 */
export default function HistoryList({ history, selectedId, onSelect }) {
  if (history.length === 0) return null;

  return (
    <section className={styles.section} aria-labelledby="history-heading">
      <h2 className={styles.heading} id="history-heading">
        Recent
      </h2>
      <ul className={`${cardStyles.card} ${styles.list}`}>
        {history.map((analysis) => (
          <HistoryRow
            key={analysis.id}
            analysis={analysis}
            isSelected={analysis.id === selectedId}
            onSelect={onSelect}
          />
        ))}
      </ul>
    </section>
  );
}
