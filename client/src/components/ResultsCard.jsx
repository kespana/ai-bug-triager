import SeverityBadge from './SeverityBadge.jsx';
import { categoryLabel } from '../lib/triageVocabulary.js';
import { formatTimestamp } from '../lib/analysis.js';
import cardStyles from '../styles/card.module.css';
import styles from './ResultsCard.module.css';

/**
 * Renders one analysis.
 *
 * Purely presentational — it takes an Analysis and displays it, with no
 * knowledge of whether that analysis just arrived from the API or was recalled
 * by clicking a history row. That is the whole reason history works with no
 * extra machinery: both paths set the same piece of App state, and this
 * component only ever sees the result.
 *
 * The four fields are a <dl> because that is what they are — name/value pairs.
 * Screen readers announce "Severity, High" as a pair rather than as two
 * unrelated runs of text.
 *
 * @param {import('../lib/analysis.js').Analysis} analysis
 */
export default function ResultsCard({ analysis }) {
  return (
    <section className={`${cardStyles.card} ${styles.card}`} aria-labelledby="analysis-heading">
      <header className={styles.header}>
        <h2 className={styles.title} id="analysis-heading">
          Analysis
        </h2>
        <time className={styles.timestamp} dateTime={new Date(analysis.createdAt).toISOString()}>
          {formatTimestamp(analysis.createdAt)}
        </time>
      </header>

      <dl className={styles.fields}>
        <div className={styles.inlineRow}>
          <dt className={styles.label}>Category</dt>
          <dd className={styles.value}>
            <span className={styles.chip}>{categoryLabel(analysis.category)}</span>
          </dd>
        </div>

        <div className={styles.inlineRow}>
          <dt className={styles.label}>Severity</dt>
          <dd className={styles.value}>
            <SeverityBadge severity={analysis.severity} pulse />
          </dd>
        </div>

        <div className={styles.stackedRow}>
          <dt className={styles.label}>Summary</dt>
          <dd className={styles.prose}>{analysis.summary}</dd>
        </div>

        <div className={styles.stackedRow}>
          <dt className={styles.label}>Suggested fix</dt>
          <dd className={styles.prose}>{analysis.suggestedFix}</dd>
        </div>
      </dl>
    </section>
  );
}
