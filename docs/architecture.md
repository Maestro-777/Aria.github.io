# Aria 2.0 — Architecture

## Interfaces

- Telegram is the only conversational interface.
- The former `aria-agent` web endpoint is retired and returns HTTP 410 Gone. Conversational requests must go through the linked private Telegram bot.
- The Dashboard is read-only. It does not create, edit, archive, restore, or delete user records.
- GitHub Pages serves static HTML, CSS and JavaScript.
- Supabase remains the system of record.

## Dashboard authentication

1. The owner sends /dashboard in the already-linked private Telegram chat.
2. aria-telegram issues a short-lived HS256 token.
3. Claims include issuer, audience, owner UUID, Telegram chat ID, Telegram user ID, issue time and a 24-hour expiry.
4. The token is placed in the URL fragment, not the query string. The browser moves it into session storage and removes the fragment from the address bar.
5. aria-dashboard validates the signature and claims, then checks that the current telegram_links row still matches the owner, chat and sender IDs.
6. The API uses the Supabase service key only server-side and filters every data query by the verified owner UUID.
7. Only GET is supported. CORS is restricted to the GitHub Pages origin and responses are non-cacheable.

A copied link remains a bearer credential until it expires. The owner should not forward it. If Telegram is unlinked or rebound, the API rejects the old token immediately.

## Data model reuse

The Dashboard reads existing entities: user_settings, account_balances, financial_transactions, notes, reminders, calendar_events, transaction_categories, budgets, audit_events, agent_pending_actions, agent_requests and reminder_deliveries.

The only new application table is calendar_event_deliveries, a delivery log keyed by event occurrence, reminder offset and channel. The existing reminder_deliveries table gained occurrence_at to track recurring reminder occurrences. Neither table duplicates a user-facing business entity.

## Financial integrity

The account_balances view derives balances from opening balances and transaction history. The agent rejects transfers between accounts with different currency codes because the current balance model does not yet include an explicit FX rate and destination amount. Cross-currency transfers must remain disabled until that model is implemented.

Financial transactions use Telegram confirmation buttons when the owner policy requires confirmation. The Dashboard never executes financial mutations.

## Notifications and recurrence

- The pg_cron scheduler calls aria-notify every minute.
- Reminder delivery is claimed atomically in PostgreSQL. A stale claim can be recovered after a bounded timeout.
- One-time reminders are marked completed after Telegram accepts the notification.
- Recurring reminders advance their due_at only after successful delivery. Daily, weekly, monthly and yearly recurrence are supported.
- Calendar events can define reminder_minutes and recurrence. The notifier computes the next event occurrence in the event timezone and records each event-occurrence/reminder-offset delivery exactly once.
- Before creating or moving an event, Aria checks overlaps against existing one-time and recurring events for the next 366 days. A conflict blocks the write; an intentional overlap requires explicit user confirmation.
- Updates to mutable records use updated_at optimistic concurrency checks where supported, so stale writes are rejected instead of silently overwriting newer values.
- The scheduler-health RPC checks cron activity, the latest cron run and the latest HTTP response. The cron request timeout is 10 seconds.

## Dashboard contents

The static dashboard includes overview metrics, notes, reminders, a recurring calendar view, income, expenses, accounts, categories, budgets, analytics, activity, notification delivery history, approvals and system status. All displayed values come from the existing Supabase project; no demo records are generated.

## Deployment dependency

The static source and GitHub Actions workflow are committed to this repository. GitHub Pages must be enabled for this repository with **Settings → Pages → Build and deployment → Source: GitHub Actions** before the workflow can publish the site.
