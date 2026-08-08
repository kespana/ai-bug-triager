import { useEffect, useState } from 'react';
import AppHeader from './components/AppHeader.jsx';
import EmptyState from './components/EmptyState.jsx';
import ErrorBanner from './components/ErrorBanner.jsx';
import HistoryList from './components/HistoryList.jsx';
import InputPanel from './components/InputPanel.jsx';
import ResultsCard from './components/ResultsCard.jsx';
import { requestHistory, requestTriage, TriageError } from './api/triage.js';
import { analysisFromRow, createAnalysis } from './lib/analysis.js';
import { categoryLabel, severityLabel } from './lib/triageVocabulary.js';
import { useAppearance } from './hooks/useAppearance.js';
import styles from './App.module.css';

const UNKNOWN_ERROR = 'Something went wrong. Please try again.';

/**
 * Owns the application state and the one side effect in the app: calling the
 * triage API.
 *
 * Why the state is shaped this way
 * --------------------------------
 * The brief calls for "current analysis" and "history". Storing both as
 * independent state would mean the displayed analysis exists in two places at
 * once, and every code path that touched one would have to remember the other.
 * Instead there are two facts:
 *
 *   history    - every analysis from this session, newest first
 *   selectedId - which one is on screen
 *
 * and the current analysis is *derived* from them during render. Selecting a
 * history row is then a one-line state change, and the two views can never
 * disagree about what is being displayed.
 *
 * `isLoading` and `error` live here rather than in InputPanel because they
 * describe the request, not the form: the button shows a spinner, the results
 * column shows the failure. Two children need them, so they belong to the
 * parent.
 *
 * What deliberately does NOT live here: the draft report text, the input mode,
 * and the drag state. Nothing outside InputPanel reads them, so lifting them
 * would only cause the results card and history list to re-render on every
 * keystroke.
 *
 * History is now server-backed. It is seeded once on mount from
 * GET /api/history and appended to locally after each successful analysis, so
 * the list survives a reload without a round trip per render.
 */
export default function App() {
  const { appearance, toggleAppearance } = useAppearance();

  const [history, setHistory] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const currentAnalysis = history.find((analysis) => analysis.id === selectedId) ?? null;

  // Seed history from the server once, on mount.
  //
  // `[]` deps: this session's id does not change while the tab is open, so
  // there is nothing to re-run on.
  //
  // The `ignore` flag is the standard guard for an async effect. StrictMode
  // mounts twice in development, so without it two responses race to call
  // setHistory, and on a real unmount a late response would write to a gone
  // component. The cleanup makes the first result a no-op instead.
  //
  // A failure is swallowed to the console rather than shown. `error` means
  // "your analysis request failed" and renders a banner over the results
  // column; a missing history list blocks nothing the user is trying to do,
  // so an alarming banner would overstate it. The list simply stays empty.
  useEffect(() => {
    let ignore = false;

    requestHistory()
      .then((rows) => {
        if (ignore) return;
        setHistory(rows.map(analysisFromRow));
      })
      .catch((caught) => {
        if (ignore) return;
        console.error('Could not load history:', caught);
      });

    return () => {
      ignore = true;
    };
  }, []);

  /**
   * Returns whether the analysis succeeded, which InputPanel uses to decide
   * whether to clear the box. App cannot clear it directly — the draft text is
   * InputPanel's own state — so the outcome has to travel back as a value.
   *
   * @returns {Promise<boolean>}
   */
  async function handleAnalyse(report) {
    setIsLoading(true);
    setError(null);

    try {
      const result = await requestTriage(report);
      const analysis = createAnalysis(report, result);

      setHistory((previous) => [analysis, ...previous]);
      setSelectedId(analysis.id);
      return true;
    } catch (caught) {
      // TriageError messages are already written for a person to read; anything
      // else is a bug in this app and gets a generic message instead of leaking
      // an internal stack message into the UI.
      setError(caught instanceof TriageError ? caught.message : UNKNOWN_ERROR);
      return false;
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <AppHeader appearance={appearance} onToggleAppearance={toggleAppearance} />

      <main className={styles.layout}>
        <InputPanel onAnalyse={handleAnalyse} isLoading={isLoading} />

        <div className={styles.results}>
          {/* The result appears far from the button that produced it, so the
              outcome is also announced. role="status" is polite: it waits for a
              pause rather than interrupting. */}
          <p className="sr-only" role="status">
            {isLoading
              ? 'Analysing bug report.'
              : currentAnalysis
                ? `Analysis ready. Category ${categoryLabel(currentAnalysis.category)}, severity ${severityLabel(currentAnalysis.severity)}.`
                : ''}
          </p>

          {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

          {currentAnalysis ? (
            // Keyed by id so React remounts the card when the selection
            // changes, which replays its entrance animation. Without the key
            // React would reuse the DOM node and the transition would not run.
            <ResultsCard key={currentAnalysis.id} analysis={currentAnalysis} />
          ) : (
            <EmptyState />
          )}

          <HistoryList history={history} selectedId={selectedId} onSelect={setSelectedId} />
        </div>
      </main>
    </div>
  );
}
