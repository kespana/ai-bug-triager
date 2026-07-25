import { useCallback, useEffect, useState } from 'react';

/**
 * Owns light/dark appearance.
 *
 * Two separate things are tracked because they answer different questions:
 *   - `preference` is what the user chose: 'system' | 'light' | 'dark'.
 *   - `systemValue` is what the OS currently reports.
 * The resolved appearance is a derivation of the two, which is why it is
 * computed during render rather than stored in its own state. Storing it would
 * mean keeping three values in sync instead of two.
 */

const STORAGE_KEY = 'bug-triage:appearance';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function readStoredPreference() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    // Storage can throw in private browsing; system default is a fine fallback.
    return 'system';
  }
}

function readSystemAppearance() {
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

export function useAppearance() {
  const [preference, setPreference] = useState(readStoredPreference);
  const [systemValue, setSystemValue] = useState(readSystemAppearance);

  const resolved = preference === 'system' ? systemValue : preference;

  // Keep following the OS while the preference is 'system'.
  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    const handleChange = (event) => setSystemValue(event.matches ? 'dark' : 'light');
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  // The stylesheet reads this attribute; index.html sets it before first paint
  // and this effect owns it from mount onward.
  useEffect(() => {
    document.documentElement.setAttribute('data-appearance', resolved);
  }, [resolved]);

  useEffect(() => {
    try {
      if (preference === 'system') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Non-fatal: the choice simply will not survive a reload.
    }
  }, [preference]);

  // Toggling flips away from whatever is on screen, which makes the control
  // predictable regardless of whether the user is currently on 'system'.
  const toggle = useCallback(() => {
    setPreference(resolved === 'dark' ? 'light' : 'dark');
  }, [resolved]);

  return { appearance: resolved, toggleAppearance: toggle };
}
