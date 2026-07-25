import { useRef, useState } from 'react';
import styles from './FileDropzone.module.css';

const ACCEPTED_EXTENSION = '.txt';

function isPlainTextFile(file) {
  // Browsers usually report text/plain for .txt, but some platforms hand over
  // an empty type, so the extension is checked as well.
  return file.type === 'text/plain' || file.name.toLowerCase().endsWith(ACCEPTED_EXTENSION);
}

function DocumentIcon() {
  return (
    <svg width="34" height="42" viewBox="0 0 34 42" fill="none" aria-hidden="true">
      <path
        d="M3 5a3 3 0 013-3h13l12 12v23a3 3 0 01-3 3H6a3 3 0 01-3-3V5z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M19 2.5V14h11.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Drop target and file picker for a single .txt report.
 *
 * Owns only what nothing outside it needs: whether a drag is currently hovering
 * and whether the last attempted file was rejected. The file's *contents* are
 * not kept here — they are handed straight up through onFileLoaded, because the
 * report text is the same value whether it was typed or dropped, and it should
 * have exactly one home.
 *
 * The outer element is a real <button>, so Enter/Space open the picker and the
 * focus ring works without any custom key handling.
 *
 * @param {string} fileName - name of the currently loaded file, if any.
 * @param {(contents: string, fileName: string) => void} onFileLoaded
 */
export default function FileDropzone({ fileName, onFileLoaded }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState(null);

  async function loadFile(file) {
    if (!file) return;

    if (!isPlainTextFile(file)) {
      setError(`“${file.name}” is not a .txt file.`);
      return;
    }

    try {
      const contents = await file.text();
      setError(null);
      onFileLoaded(contents, file.name);
    } catch {
      setError('That file could not be read. Try selecting it again.');
    }
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    loadFile(event.dataTransfer.files?.[0]);
  }

  function handleInputChange(event) {
    loadFile(event.target.files?.[0]);
    // Reset so re-selecting the same file still fires a change event.
    event.target.value = '';
  }

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={styles.dropzone}
        data-dragging={isDragging ? 'true' : undefined}
        onClick={() => inputRef.current?.click()}
        // preventDefault on dragover is what tells the browser this element is
        // a valid drop target; without it the browser opens the file instead.
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <span className={styles.icon}>
          <DocumentIcon />
        </span>
        <span className={styles.prompt}>Drop a .txt file or click to browse</span>
        {fileName && <span className={styles.fileName}>{fileName}</span>}
      </button>

      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept=".txt,text/plain"
        onChange={handleInputChange}
        tabIndex={-1}
        aria-hidden="true"
      />

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
