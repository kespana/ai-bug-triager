import { useEffect, useRef } from 'react';
import AppearanceToggle from './AppearanceToggle.jsx';
import styles from './AppHeader.module.css';

/**
 * Page title plus the appearance control, and the frosted strip that content
 * scrolls beneath.
 *
 * Holds no application state — appearance is passed in, because the resolved
 * value is also applied to <html> and so has to live above this component.
 */
export default function AppHeader({ appearance, onToggleAppearance }) {
  const barRef = useRef(null);

  // The strip fades in over the first 20px of scroll. This writes to the DOM
  // node directly rather than through state on purpose: the value changes on
  // every scroll frame, and re-rendering the page for an opacity tween would
  // be wasted work. Visual-only, so nothing else needs to observe it.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return undefined;

    const handleScroll = () => {
      bar.style.opacity = String(Math.min(1, window.scrollY / 20));
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <>
      <div className={styles.scrollBar} ref={barRef} aria-hidden="true" />
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Bug Triage</h1>
          <p className={styles.subtitle}>Paste a bug report and let AI do the rest!</p>
        </div>
        <AppearanceToggle appearance={appearance} onToggle={onToggleAppearance} />
      </header>
    </>
  );
}
