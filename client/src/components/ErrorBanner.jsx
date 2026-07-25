import cardStyles from '../styles/card.module.css';
import styles from './ErrorBanner.module.css';

function AlertIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10 5.6v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="10" cy="13.9" r="1" fill="currentColor" />
    </svg>
  );
}

/**
 * Failure message for a triage request.
 *
 * The message comes from the API layer already phrased for a person, so this
 * component makes no decisions about wording — it only presents it. role="alert"
 * makes a screen reader announce the failure as soon as it appears, which
 * matters because the visual change happens well below the button that was
 * just pressed.
 *
 * @param {string} message
 * @param {() => void} onDismiss
 */
export default function ErrorBanner({ message, onDismiss }) {
  return (
    <div className={`${cardStyles.card} ${styles.banner}`} role="alert">
      <span className={styles.icon}>
        <AlertIcon />
      </span>
      <p className={styles.message}>{message}</p>
      <button type="button" className={styles.dismiss} onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}
