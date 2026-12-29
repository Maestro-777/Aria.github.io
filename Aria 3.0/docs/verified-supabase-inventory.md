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
