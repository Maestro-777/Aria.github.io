# Aria 3.0 — verified Supabase inventory

Audit date: 2026-12-30
Project: existing Supabase project (production; identifier intentionally omitted from repository documentation).
Scope: read-only metadata inspection. No schema, policies, functions, secrets, or business data were modified.

## Public schema objects

Base tables observed:
- `agent_memories`
- `agent_pending_actions`
- `agent_requests`
- `assistant_conversations`
- `assistant_message_attachments`
- `assistant_messages`
- `audit_events`
- `budgets`
- `calendar_event_deliveries`
- `calendar_events`
- `financial_accounts`
- `financial_transactions`
- `notes`
- `reminder_deliveries`
- `reminders`
- `telegram_links`
- `transaction_categories`
- `user_settings`

View observed:
- `account_balances` — exposes account identity/details and `balance_minor`; treat as derived/read-only. Never write balances directly.

## Relevant existing data contracts

- `notes`: `id, user_id, title, content, tags, is_pinned, is_archived, created_at, updated_at`.
- `reminders`: `id, user_id, title, description, due_at, timezone, status, recurrence, notification_channels, completed_at, created_at, updated_at, is_archived`.
- `calendar_events`: `id, user_id, title, description, location, starts_at, ends_at, timezone, all_day, color, recurrence, reminder_minutes, created_at, updated_at, is_archived`.
- `financial_accounts`: `id, user_id, name, institution, account_type, currency_code, opening_balance_minor, color, icon, is_archived, sort_order, created_at, updated_at`.
- `financial_transactions`: `id, user_id, account_id, transfer_to_account_id, category_id, kind, amount_minor, currency_code, description, counterparty, occurred_at, note, external_reference, created_at, updated_at, is_archived`.
- `transaction_categories`: `id, user_id, name, kind, color, icon, is_system, created_at, is_archived`.
- `budgets`: `id, user_id, name, amount_minor, currency_code, category_id, period, starts_on, ends_on, is_active, created_at, updated_at, is_archived`.
- `audit_events`: `id, user_id, entity_type, entity_id, action, source, before_data, after_data, created_at`.
- `telegram_links`: owner UUID, Telegram user/chat IDs and link metadata. This is the current binding used by the dashboard-token check.
- `user_settings`: owner UUID, display name, locale, timezone, currency, theme and preferences.

The account and transaction tables have owner-aware composite foreign keys for transaction source and destination accounts. Budgets have an owner-aware category foreign key.

## RLS and access model

- RLS is enabled on all inspected application base tables.
- Policies inspected for owner-owned tables generally scope SELECT/UPDATE/DELETE by `auth.uid() = user_id`; INSERT uses the same ownership predicate in `WITH CHECK`.
- `audit_events` has owner-scoped INSERT and SELECT policies; no client UPDATE/DELETE policy was observed.
- Delivery-log tables have owner-scoped SELECT policies; server-side delivery routines perform the operational writes.
- These policies protect Supabase Auth sessions. The existing dashboard uses a separate Telegram-signed bearer token and a server-side service-role client, so the Edge Function must continue to derive the owner from verified claims and scope every query by that owner. RLS is not a substitute for these checks in a service-role function.

## Existing database routines observed

- `capture_aria_audit_event` (trigger function)
- `claim_calendar_event_delivery`
- `claim_reminder_delivery`
- `finish_reminder_delivery`
- `get_aria_scheduler_status`

The claim/finish routines are part of existing reminder/calendar delivery idempotency. Do not replace them as part of Dashboard CRUD.

## Existing Edge Functions observed

The Supabase function registry returned ACTIVE for:
- `aria-telegram` (version 51)
- `aria-chat` (version 9)
- `aria-notify` (version 15)
- `aria-dashboard` (version 4)
- `aria-agent` (version 48)

Registry status alone does not prove that every route is enabled for public use. Review each handler's runtime guards before relying on it.

### aria-dashboard v4 — verified behavior

- Supports `GET` and `OPTIONS`; other methods return 405.
- Validates an HS256 JWT with issuer `aria-telegram`, audience `aria-dashboard`, owner UUID in `sub`, Telegram chat/user IDs, issue time and expiry (maximum 24 hours).
- Rechecks that `telegram_links` still binds the owner UUID to the chat/user IDs in the token.
- Uses `SUPABASE_SERVICE_ROLE_KEY` only inside the Edge Function.
- Filters reads by the verified owner UUID.
- Returns real data from existing tables/views and scheduler status.
- Response currently includes `system.read_only: true`.

Aria 3.0 will require write capability, but v4 must not be modified in-place until the new mutation design has tests. Prefer a versioned implementation or a reviewed additive update with regression coverage.

## Financial and scheduling constraints

- Balances are derived from `account_balances`; opening balance belongs to `financial_accounts.opening_balance_minor`.
- Transactions store amounts in minor currency units (`amount_minor`).
- Cross-currency transfer must remain disabled: the inspected transaction shape has one amount and one currency code, with no explicit FX rate or destination amount.
- Reminder/calendar delivery has existing claim/finish routines and delivery-log tables. CRUD must preserve these semantics and validate recurrence/timezone/overlap rules already implemented by the agent runtime.

## Not yet verified

This inventory does not claim to have audited every check constraint, index, trigger attachment, Storage bucket/policy, cron configuration, secret, or full function implementation. These must be inspected before production mutation endpoints are deployed.

## Change safety

This audit was read-only. No SQL DDL, production data mutation, RLS change, Edge Function deployment, or secret change was performed.


## Additional metadata inspection

### Storage

One bucket was observed:
- `aria-images` — private bucket, 10 MiB file limit, allowed MIME types JPEG, PNG, WebP and GIF.

The bucket's object-level policies were not independently enumerated in this pass. The existing Telegram handler's image-ingestion behavior is described in the Aria 2.0 audit; Aria 3.0 must preserve private storage and owner-prefixed object paths.

### Trigger coverage

An `AFTER INSERT OR UPDATE OR DELETE` audit trigger using `capture_aria_audit_event()` was observed on:
- `budgets`
- `calendar_events`
- `financial_accounts`
- `financial_transactions`
- `notes`
- `reminders`

This means these entities already have database-level audit capture. The Aria 3.0 API should avoid writing duplicate audit rows for these same changes unless the existing trigger is proven insufficient. Categories do not appear in the observed trigger list.

### Migration history

The database reports migrations from `20261228195346` through `20261229020226`, including core personal data, secure account balances view, agent platform, Telegram reminders, archive support, private image storage, message attachments, reliable reminder/calendar delivery, recurring calendar occurrences and scheduler health. This is metadata only; migration SQL bodies were not fetched in this audit.

### Advisor findings

- Security advisor: one WARN — Supabase Auth leaked-password protection is disabled. This should be reviewed in the Auth configuration; it is not a reason to alter the Aria application schema.
- Performance advisor: 13 INFO findings for currently unused indexes. Do not remove them as part of Aria 3.0; the workload may change and several support planned queries/foreign-key access paths.

### Important implementation implications

- Existing audit triggers cover core CRUD entities. Verify their exact payload/source behavior before adding API-level audit writes.
- Private image bucket already exists; no second image bucket should be created.
- No production schema migration is justified merely to add ordinary CRUD for entities whose columns and owner constraints already exist.
- Before financial writes, inspect exact CHECK constraints and the agent runtime's existing transaction/transfer implementation. Do not assume a direct table insert is sufficient.


## Financial integrity finding requiring resolution before transaction writes

The live definition returned for `public.account_balances` computes balances from `financial_accounts.opening_balance_minor`, outgoing transaction amounts and incoming transfer amounts. However, the inspected view definition did **not** contain an `is_archived = false` predicate for either the outgoing transaction aggregation or the incoming-transfer subquery.

This conflicts with the migration name `exclude_archived_transactions_from_account_balances` and the existing architecture/audit documentation, which state that archived transactions are excluded from balances.

This is a verified discrepancy between live view SQL and repository documentation. It has not been changed. Before enabling transaction create/edit/archive in Aria 3.0:
1. Reconcile the expected accounting semantics with the owner.
2. Inspect the migration SQL and actual view options/security mode.
3. Add regression queries for income, expense, transfer, archive and restore.
4. Only then propose a reviewed view correction if the discrepancy is confirmed.

Do not deploy financial mutation endpoints until this is resolved. Also validate that transfer source and destination accounts have the same currency: the current schema has a single `amount_minor` and `currency_code` per transaction, and the CHECK constraint does not enforce currency equality between the two accounts.
