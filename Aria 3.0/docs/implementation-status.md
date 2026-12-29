# Aria 3.0 — implementation status

Last updated: 2026-12-30
Branch: `aria-3.0`

## Completed in this work session

- Verified repository metadata and confirmed the dedicated `aria-3.0` branch is writable.
- Re-read the current Aria 2.0 README and architecture: static GitHub Pages frontend; current Dashboard is read-only.
- Inspected the existing `aria-dashboard` Edge Function v4 source: GET/OPTIONS only, Telegram HS256 bearer validation, Telegram-link revalidation, server-side service-role key, owner-scoped reads.
- Inspected the public schema inventory: 18 base tables and the `account_balances` view.
- Inspected owner-scoped RLS policies for application tables.
- Inspected relevant columns, constraints, foreign keys, indexes, audit triggers, database routines, private Storage bucket and Storage object policies.
- Checked Supabase security/performance advisors.
- Added the verified infrastructure inventory and the accepted Dashboard write-access decision to this branch.

## Findings that affect implementation

1. The Lovable export has two app trees based on the archive manifest/context available so far: root `src/` is a TanStack Start app; `expo/` is a separate Expo Router app. The intended web source and its build output must be confirmed before copying.
2. Current production `aria-dashboard` is read-only. Do not silently add writes to Aria 2.0.
3. Existing core entities already have columns, ownership constraints and audit triggers. A new data model is not justified for ordinary CRUD.
4. The private `aria-images` Storage bucket already exists; do not create a duplicate.
5. The live `account_balances` view definition appears inconsistent with the migration/documentation claim about excluding archived transactions. Resolve this before enabling financial mutations.
6. Existing schema does not model FX rate/destination amount. Cross-currency transfers must remain disabled.
7. Supabase Security Advisor reports leaked-password protection disabled. This is a project Auth setting to review separately.
8. Supabase Performance Advisor reports 13 unused-index INFO findings. No index removals are planned.

## Not yet completed

- Lovable frontend files have not been copied into this repository.
- No Aria 3.0 frontend build has been run.
- No Aria 3.0 mutation handler has been implemented or deployed.
- No production database schema, RLS policy, Storage policy, secret or business record has been changed.
- No end-to-end or visual regression tests have been run.

## Immediate next work

1. Complete a source-level review of the Lovable ZIP and identify the correct web application root, route set, components and build command.
2. Map each real screen and mutation to the existing schema.
3. Resolve the balance-view discrepancy and review existing transaction execution logic before financial CRUD.
4. Implement a versioned backend handler with a testable local contract; preserve the current v4 GET behavior and Telegram authentication.
5. Integrate and build the frontend only after its actual web root is confirmed.
6. Run auth/ownership/idempotency/financial regression tests before deployment.

## Safety boundary

This branch is isolated from `main`. Production Supabase was only queried for metadata during this audit. No production writes or deployments were performed.
