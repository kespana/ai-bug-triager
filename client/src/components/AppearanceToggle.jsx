import styles from './AppearanceToggle.module.css';

function SunIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="4.4" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <path d="M10 1v2.2" />
        <path d="M10 16.8V19" />
        <path d="M1 10h2.2" />
        <path d="M16.8 10H19" />
        <path d="M3.6 3.6l1.6 1.6" />
        <path d="M14.8 14.8l1.6 1.6" />
        <path d="M16.4 3.6l-1.6 1.6" />
        <path d="M5.2 14.8l-1.6 1.6" />
      </g>
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M16.5 12.4A7 7 0 017.6 3.5a7 7 0 108.9 8.9z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Purely presentational: it renders the current appearance and reports intent.
 * The state itself lives in useAppearance, one level up, because the resolved
 * value is also needed by the document element.
 */
export default function AppearanceToggle({ appearance, onToggle }) {
  const goingTo = appearance === 'dark' ? 'light' : 'dark';

  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={onToggle}
      aria-label={`Switch to ${goingTo} appearance`}
    >
      {appearance === 'dark' ? <MoonIcon /> : <SunIcon />}
    </button>
  );
}
