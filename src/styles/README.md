# ARIA UI architecture

The dashboard uses a layered CSS architecture. Keep visual changes in the smallest relevant module; do not append new rules to a monolithic stylesheet.

| Module | Responsibility |
|---|---|
| `00-foundation.css` | Existing base tokens, resets, shell, common primitives and baseline responsive behavior |
| `10-overview.css` | Workspace overview, hero and dashboard composition |
| `20-page-compositions.css` | Notes, reminders, accounts, categories and approvals |
| `30-analytics-system.css` | Analytics, calendar and system status |
| `40-budgets-activity.css` | Budgets and audit/activity surfaces |
| `50-visual-polish.css` | Legacy refinement layer retained for compatibility |

| `70-aria-premium.css` | Active premium visual system, theme tokens, page surfaces and responsive refinements |

`src/index.css` is the single Vite entrypoint for these modules and the React mobile-navigation styles. `styles.css` remains a compatibility import only. The existing `app.js` data renderer, Supabase API, authentication and read-only dashboard behavior are intentionally unchanged.

## Responsive contract

- Desktop: persistent left navigation, sticky topbar, multi-column content grids.
- Tablet: compressed navigation and adaptive two-column cards.
- Mobile: compact header, single-column page compositions where appropriate, horizontally scrollable data tables and bottom navigation with safe-area spacing.
- Reduced-motion preferences, visible keyboard focus and minimum touch targets are preserved.
