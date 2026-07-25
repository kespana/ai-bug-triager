#!/usr/bin/env node
/**
 * Verifies every severity badge clears WCAG AA (4.5:1) against its own fill.
 *
 * The badge fill is a 15% tint of the severity colour over the card surface, so
 * the label is never drawn on the page background — it is drawn on that tint.
 * Checking against white (or against #1C1C1E) overstates the contrast and is
 * how the original palette slipped through. See docs/adr/0001.
 *
 * Run: node client/scripts/contrast.mjs
 * Exits non-zero if any pair fails, so it can be wired into CI later.
 */

const AA_NORMAL_TEXT = 4.5;
const FILL_ALPHA = 0.15;

const parseHex = (value) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));

const toLinear = (channel) => {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const luminance = ([r, g, b]) =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

const contrast = (fg, bg) => {
  const [lighter, darker] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
};

/** Composite `color` at FILL_ALPHA over `surface`. */
const tint = (color, surface) =>
  parseHex(color).map((c, i) => FILL_ALPHA * c + (1 - FILL_ALPHA) * parseHex(surface)[i]);

const formatHex = (rgb) =>
  '#' + rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');

// Mirrors client/src/styles/tokens.css. `fillSource` is the colour the brief
// specifies; `label` is what we actually render the text in.
const APPEARANCES = [
  {
    name: 'light',
    surface: '#ffffff',
    badges: [
      { severity: 'critical', fillSource: '#ff3b30', label: '#c00015' },
      { severity: 'high', fillSource: '#ff9500', label: '#c93400' },
      { severity: 'medium', fillSource: '#ffcc00', label: '#a05a00' },
      { severity: 'low', fillSource: '#34c759', label: '#1b7a32' },
    ],
  },
  {
    name: 'dark',
    surface: '#1c1c1e',
    badges: [
      { severity: 'critical', fillSource: '#ff453a', label: '#ff6961' },
      { severity: 'high', fillSource: '#ff9f0a', label: '#ff9f0a' },
      { severity: 'medium', fillSource: '#ffd60a', label: '#ffd60a' },
      { severity: 'low', fillSource: '#30d158', label: '#30d158' },
    ],
  },
];

let failed = 0;

for (const { name, surface, badges } of APPEARANCES) {
  console.log(`\n${name} (surface ${surface})`);
  for (const { severity, fillSource, label } of badges) {
    const fill = tint(fillSource, surface);
    const ratio = contrast(parseHex(label), fill);
    const ok = ratio >= AA_NORMAL_TEXT;
    if (!ok) failed += 1;
    console.log(
      `  ${severity.padEnd(9)} ${label} on ${formatHex(fill)}  ` +
        `${ratio.toFixed(2).padStart(5)}:1  ${ok ? 'pass' : 'FAIL'}`
    );
  }
}

if (failed > 0) {
  console.error(`\n${failed} badge(s) below WCAG AA ${AA_NORMAL_TEXT}:1.`);
  process.exit(1);
}
console.log(`\nAll badges clear WCAG AA (${AA_NORMAL_TEXT}:1).`);
