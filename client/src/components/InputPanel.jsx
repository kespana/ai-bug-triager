import { useId, useState } from 'react';
import FileDropzone from './FileDropzone.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import Spinner from './Spinner.jsx';
import { useAutoGrowTextarea } from '../hooks/useAutoGrowTextarea.js';
import cardStyles from '../styles/card.module.css';
import styles from './InputPanel.module.css';

const MODES = [
  { value: 'text', label: 'Text' },
  { value: 'file', label: 'File' },
];

/**
 * Everything to do with composing a bug report.
 *
 * State kept here rather than in App:
 *   - `mode`     which input affordance is showing
 *   - `text`     the report itself
 *   - `fileName` label for the most recently loaded file
 *
 * None of it is needed anywhere else in the tree. App only ever cares about the
 * final string, and only at the moment Analyse is pressed — so lifting the
 * draft up would mean every keystroke re-rendered the results card and the
 * history list for no reason. This is the "lift state only as far as it has to
 * go" rule: the common ancestor of everything that reads a value.
 *
 * `text` is deliberately shared between the two modes. A report is one value
 * regardless of how it arrived, so dropping a file populates the textarea and
 * switching back to Text lets you edit it before analysing.
 *
 * @param {(report: string) => Promise<boolean>} onAnalyse - resolves true when
 *   the analysis succeeded, which is what clears the box.
 * @param {boolean} isLoading - owned by App; a request is in flight.
 */
export default function InputPanel({ onAnalyse, isLoading }) {
  const [mode, setMode] = useState('text');
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');

  const fieldId = useId();
  const countId = `${fieldId}-count`;
  const textareaRef = useAutoGrowTextarea(text);

  const canSubmit = text.trim().length > 0 && !isLoading;
  const characterCount = text.length;

  async function submit() {
    if (!canSubmit) return;
    // Trimmed here so the backend's "cannot be empty" rule and this button's
    // enabled state agree on what counts as empty.
    const succeeded = await onAnalyse(text.trim());

    // Cleared on success only. Clearing when the button is pressed would throw
    // the user's text away whenever the request fails, and a failed analysis is
    // exactly when they most want it back.
    if (succeeded) {
      setText('');
      setFileName('');
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    submit();
  }

  // Enter inserts a newline in a textarea, which is correct. Cmd/Ctrl+Enter is
  // the conventional shortcut for "submit the form I am typing in".
  function handleKeyDown(event) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  }

  function handleFileLoaded(contents, name) {
    setText(contents);
    setFileName(name);
  }

  return (
    <form className={`${cardStyles.card} ${styles.panel}`} onSubmit={handleSubmit} noValidate>
      <SegmentedControl
        options={MODES}
        value={mode}
        onChange={setMode}
        ariaLabel="Bug report input method"
      />

      {mode === 'text' ? (
        <>
          <label className="sr-only" htmlFor={fieldId}>
            Bug report
          </label>
          <textarea
            id={fieldId}
            ref={textareaRef}
            className={styles.textarea}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleKeyDown}
            aria-describedby={countId}
            placeholder="Describe the bug. Include what happened, what you expected, and any error messages."
          />
        </>
      ) : (
        <FileDropzone fileName={fileName} onFileLoaded={handleFileLoaded} />
      )}

      <p className={styles.characterCount} id={countId}>
        {characterCount.toLocaleString()} {characterCount === 1 ? 'character' : 'characters'}
      </p>

      <button type="submit" className={styles.submit} disabled={!canSubmit} aria-busy={isLoading}>
        {isLoading ? (
          <>
            <Spinner />
            <span className="sr-only">Analysing</span>
          </>
        ) : (
          'Analyse'
        )}
      </button>
    </form>
  );
}
