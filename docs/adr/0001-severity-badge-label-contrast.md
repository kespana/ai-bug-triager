# ADR 0001: Severity badge labels use contrast-adjusted colours in light mode

- **Status:** Accepted
- **Date:** 2026-07-25
- **Applies to:** `client/src/styles/tokens.css`, `client/src/components/SeverityBadge.jsx`

## Context

The design system for the bug triage frontend specifies severity badges as:

> Severity semantic colors: critical `#FF3B30`/`#FF453A`, high `#FF9500`/`#FF9F0A`,
> medium `#FFCC00`/`#FFD60A`, low `#34C759`/`#30D158`. Badges use the color at 15%
> opacity as fill with full-strength color as the label text.

Taken literally, the badge label is drawn in the same vivid colour as its own
15% fill. In dark mode that works: a bright colour on a dark tinted surface has
ample contrast. In light mode it does not — the fill resolves to a near-white
tint, and the vivid iOS system colours are far too light to read on it.

Measured contrast of the specified label colour against its own light-mode fill
(15% tint over `--surface` `#FFFFFF`), at the badge's 15px semibold text:

| Severity | Label   | Effective fill | Ratio  | WCAG AA (4.5:1) |
| -------- | ------- | -------------- | ------ | --------------- |
| Critical | #FF3B30 | #FFE2E0        | 2.90:1 | fail            |
| High     | #FF9500 | #FFEFD9        | 1.95:1 | fail            |
| Medium   | #FFCC00 | #FFF7D9        | 1.41:1 | fail            |
| Low      | #34C759 | #E1F7E6        | 1.96:1 | fail            |

All four fail. Medium is the worst at 1.41:1, which is effectively illegible.

Dark mode is better but not clean either. Against a 15% tint over `#1C1C1E`,
three of the four pass — but critical `#FF453A` measures **4.23:1**, also short
of AA.

This matters more than usual here because the same brief also requires:

> Severity must never be communicated by color alone. Always pair with the text
> label.

If the text label is the accessibility guarantee, the text label has to be
readable. The two requirements are in direct conflict as written.

## Decision

Keep the **fill** exactly as specified — the vivid colour at 15% opacity.

Change the **label text colour** to a contrast-checked variant of the same hue,
in both appearances. Every ratio below is measured against that badge's own
fill, not against the page background.

Light mode:

| Severity | Light label (was → now) | Ratio on fill |
| -------- | ----------------------- | ------------- |
| Critical | #FF3B30 → **#C00015**   | 5.28:1        |
| High     | #FF9500 → **#C93400**   | 4.68:1        |
| Medium   | #FFCC00 → **#A05A00**   | 4.95:1        |
| Low      | #34C759 → **#1B7A32**   | 4.79:1        |

Dark mode — only critical changes:

| Severity | Dark label (was → now)  | Ratio on fill |
| -------- | ----------------------- | ------------- |
| Critical | #FF453A → **#FF6961**   | 5.10:1        |
| High     | #FF9F0A (unchanged)     | 6.24:1        |
| Medium   | #FFD60A (unchanged)     | 8.33:1        |
| Low      | #30D158 (unchanged)     | 6.35:1        |

High, medium and dark-critical are Apple's published "Accessible (Light)" and
"Accessible (Dark)" system colours. Light critical and light low needed a
further step darker: Apple's accessible variants are specified against a plain
white background, and a 15% tint is darker than white, which eats the remaining
margin. Apple's #D70015 and #248A3D measure 4.40:1 and 3.89:1 on our fills.

All values stay in the same hue family, so the badges still read as red /
orange / amber / green and the severity ordering is obvious at a glance. Medium
shifts most visibly, from bright yellow to amber, which is unavoidable — yellow
cannot be made readable on a near-white fill without darkening toward amber.

The tokens are named `--severity-*-fill` and `--severity-*-label` to make the
split explicit, so nobody later "corrects" the label back to the fill colour.

## Consequences

**Good**

- All four badges clear WCAG AA in both appearances.
- The colour-plus-text pairing requirement is actually honoured, rather than
  nominally honoured with unreadable text.
- Fills are untouched, so the design's overall colour weight is preserved.

**Bad**

- The code no longer matches the design reference literally. Anyone diffing the
  two will spot it, which is why this ADR exists.
- Medium is amber rather than yellow, a visible departure from the mock.
- Two token families per severity instead of one is marginally more to maintain.
- Four of the eight label values are hand-tuned rather than taken from a
  published palette, so they need re-checking if the fill opacity ever changes.
  `client/scripts/contrast.mjs` recomputes every ratio and exits non-zero on a
  failure, so it can be wired into CI.

**Follow-up**

The design reference should be updated so the design and the implementation
agree. Until that happens, the design file remains the odd one out, and this ADR
is the explanation. The badge spec should become: *15% fill, contrast-checked
label colour*, with the accessible values listed above.

## Verification

`client/scripts/contrast.mjs` composites each fill over its surface and checks
the label against it. It mirrors the values in `tokens.css`, so if the two drift
the script is the thing that catches it:

```
node client/scripts/contrast.mjs
```

## Notes

Apple publishes the "Accessible (Light)" and "Accessible (Dark)" system colour
variants precisely for this situation — using a system colour as text on a light
background. Starting from them keeps the app inside Apple HIG conventions rather
than inventing bespoke colours, which was the point of following HIG in the
first place.

The trap worth remembering: those variants are specified against the plain
system background. Any tinted surface underneath — like a 15% severity fill —
lowers the background luminance and therefore the contrast ratio. A palette that
passes on white can still fail on its own badge.
