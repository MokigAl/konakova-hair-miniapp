# KONAKOVA HAIR — design audit

## Active entry points

- `index.html` loads `/main.jsx`.
- The active root entry imports `./style.css`.
- `src/main.jsx`, `src/style.css`, `main.jsx 2`, and `style 2.css` were confirmed unreferenced by scanning all JavaScript, JSX, CSS, HTML, JSON, and workflow files. They are removed on the refactor branch to prevent editing the wrong copy.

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

The refactor branch isolates the legacy stylesheet in a `legacy` cascade layer and adds `design-system.css` with semantic neutral tokens and intent-specific control shapes. The root React entry now orchestrates focused screens in `src/features/home`, `services`, `booking`, `loyalty`, `profile`, and `admin`. Shared date, currency, status, story-grouping and client-request filtering logic lives in `src/lib/domain.js`; the HTTP adapter lives in `src/lib/api-client.js`. Express validation and Telegram Web App signature verification live in `server/lib/validation.js` and `server/lib/telegram-auth.js`. Regression tests live in `tests/` and run in CI. The four unreferenced duplicate source/style files were removed after scanning all code and configuration files.

The admin workspace is now split into `AdminNavigation`, `AdminTabContent`, and ten focused tab components under `src/features/admin/tabs/`. The client request filter and admin navigation are reusable accessible components. The migration is not yet a full replacement of every legacy layer: the root `App` remains an orchestrator with substantial state, `server/index.js` still owns route registration, and the original stylesheet remains isolated as legacy while individual styles are migrated. Browser and Telegram visual QA remains a release gate; this draft branch is not deployed to production.
