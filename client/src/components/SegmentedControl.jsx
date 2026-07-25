import { useId } from 'react';
import styles from './SegmentedControl.module.css';

/**
 * Apple-style segmented control: one choice out of N, with a thumb that slides
 * to the selection.
 *
 * Built on real radio inputs rather than buttons with ARIA. Radios already
 * carry "one of a group is selected" semantics, arrow-key navigation between
 * options, and correct screen-reader announcements — all of which would
 * otherwise have to be hand-rolled with roving tabindex and aria-checked. The
 * inputs are visually hidden and the labels are what get styled.
 *
 * Fully controlled: it holds no state, so the selected mode lives with the
 * component that actually acts on it.
 *
 * @param {{value: string, label: string}[]} options
 * @param {string} value - currently selected option value.
 * @param {(value: string) => void} onChange
 * @param {string} ariaLabel - names the group, e.g. "Input method".
 */
export default function SegmentedControl({ options, value, onChange, ariaLabel }) {
  // Radios are grouped by their `name`. useId keeps that unique so two
  // segmented controls on one page never capture each other's clicks.
  const groupName = useId();
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value)
  );

  return (
    <div
      className={styles.track}
      role="group"
      aria-label={ariaLabel}
      style={{ '--segment-count': options.length, '--active-index': activeIndex }}
    >
      <span className={styles.thumb} aria-hidden="true" />
      {options.map((option) => (
        <label
          key={option.value}
          className={styles.segment}
          data-active={option.value === value ? 'true' : undefined}
        >
          <input
            className={styles.input}
            type="radio"
            name={groupName}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
