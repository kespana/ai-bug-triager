import styles from './Spinner.module.css';

/**
 * Indeterminate activity indicator. Decorative only — the components that use
 * it are responsible for announcing the state in text, so this is hidden from
 * assistive technology.
 */
export default function Spinner() {
  return <span className={styles.spinner} aria-hidden="true" />;
}
