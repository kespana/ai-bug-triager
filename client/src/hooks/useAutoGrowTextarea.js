import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Keeps a textarea's height matched to its content.
 *
 * A textarea cannot size itself to its content in CSS, so the height has to be
 * measured and applied. The measurement is the reason for the two-step: the box
 * is collapsed to `auto` first, because `scrollHeight` on an already-tall
 * element reports the current height, not the height the text actually needs.
 *
 * Measuring on value change alone is not enough. If the component mounts while
 * layout is still unsettled — a hidden parent, a restored tab, fonts still
 * loading — that single measurement is wrong and nothing ever corrects it,
 * because the value has not changed. A ResizeObserver closes that gap and also
 * handles the ordinary case of the column getting narrower, which rewraps the
 * text and changes the height it needs.
 *
 * The observer reacts to *width* only. Re-measuring changes the element's
 * height, which would retrigger the observer forever; ignoring height-only
 * changes breaks that loop.
 *
 * @param {string} value - the controlled value; re-measures whenever it changes.
 * @param {number} minHeight - floor in px, so an empty field keeps its shape.
 * @returns {React.RefObject<HTMLTextAreaElement>} attach to the textarea.
 */
export function useAutoGrowTextarea(value, minHeight = 200) {
  const ref = useRef(null);
  const lastWidthRef = useRef(null);

  const resize = useCallback(() => {
    const element = ref.current;
    if (!element) return;

    element.style.height = 'auto';
    element.style.height = `${Math.max(minHeight, element.scrollHeight)}px`;
  }, [minHeight]);

  // useLayoutEffect rather than useEffect so the resize lands in the same frame
  // as the paint. With useEffect the browser paints the old height first, which
  // shows up as a flicker while typing near a line break.
  useLayoutEffect(() => {
    resize();
  }, [value, resize]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;

    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      if (width === lastWidthRef.current) return;

      lastWidthRef.current = width;
      resize();
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [resize]);

  return ref;
}
