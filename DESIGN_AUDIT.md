# KONAKOVA HAIR — design audit

## Active entry points

- `index.html` loads `/main.jsx`.
- The active root entry imports `./style.css`.
- `src/main.jsx`, `src/style.css`, `main.jsx 2`, and `style 2.css` are not referenced by the active entry point in the current repository snapshot. Keep them untouched until a repository-wide reference check confirms they are safe to archive or remove.

## Confirmed CSS maintenance debt

The active `style.css` is approximately 187 KB and 2,267 lines. A selector scan found repeated declarations that deserve component-by-component consolidation, including:

- `.app` and `nav.bottom-dock`: 17 rule occurrences each.
- `.admin-request`: 16 occurrences.
- `.history-card`: 15 occurrences.
- `.service-card`: 13 occurrences.
- `.admin-tabs button`: 12 occurrences.
- `.hero`, `.hero h1`, `.admin-tabs`, and `.admin-form`: 10 occurrences each.

Repeated selectors are not automatically bugs: many are deliberate breakpoint or redesign overrides. Do not delete blocks solely because a selector repeats. Trace media-query scope, source order, specificity, and the actual rendered component before consolidating.

## Visual system direction

Preserve the current restrained editorial identity:
- warm white / near-white surfaces;
- near-black primary text and controls;
- muted neutral secondary text;
- subtle borders and restrained shadows;
- consistent rounded cards and pill-shaped primary actions;
- no emoji replacing icons;
- no new purple accents.

Create shared tokens for surfaces, text, borders, radii, spacing, focus, disabled, loading, and elevation. Apply tokens first to shared controls and admin workspace components, then to booking, profile, finance, and content cards.

## Refactor order

1. Capture current screenshots and baseline interactions before changing layout.
2. Consolidate the desktop and mobile navigation rules separately, preserving their distinct layouts.
3. Consolidate buttons, icon sizing, active/pressed/focus/disabled states.
4. Consolidate admin cards, forms, filters, and action groups.
5. Consolidate booking calendar, time slots, profile requests, and finance cards.
6. Remove only demonstrably unused CSS and backup files after checking all imports and deployment paths.

## Required viewport checks

Test at widths 360, 390, 430, 768, 1024, 1280, and 1440 px, including portrait and landscape mobile. Verify:
- no horizontal overflow;
- no clipped labels or oversized icons;
- buttons retain correct contrast in every state;
- mobile dock remains fully rounded and above the safe-area inset;
- desktop side navigation does not overlap content;
- admin workspace uses the same visual tokens as the client-facing site;
- forms, calendar, photos, and finance charts remain usable.

## Current status

The active root stylesheet now has shared neutral tokens for surfaces, text, borders, control/card radii, focus, and elevation. The base button and focus styles consume these tokens without intentionally changing the existing appearance. No mass CSS rewrite or deletion of backup files has been made. Component refactoring must be delivered in small reviewable changes and verified in the actual Telegram Mini App and browser.
