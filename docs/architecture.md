# Aria 2.0 — Architecture

## Interfaces

- Telegram is the only conversational interface.
- The Dashboard is read-only. It does not create, edit, archive, restore, or delete user records.
- GitHub Pages serves static HTML, CSS and JavaScript.
- Supabase remains the system of record.

## Authentication for the Dashboard

1. The owner sends `/dashboard` in the already-linked private Telegram chat.
2. aria-telegram issues an HS256 token using the Telegram bot token as the HMAC signing key.
3. Claims include issuer, audience, owner UUID, Telegram chat ID, Telegram user ID, issue time and a 24-hour expiry.
4. The token is placed in the URL fragment, not the query string. The browser moves it into session storage and removes the fragment from the address bar.
5. aria-dashboard validates the signature and claims, then checks that the current telegram_links row still matches the owner, chat and sender IDs.
6. The API uses the service key only server-side and filters every data query by the verified owner UUID.
7. Only GET is supported. CORS is restricted to the GitHub Pages origin and responses are non-cacheable.

A copied link remains a bearer credential until it expires. The owner should not forward it. If Telegram is unlinked or rebound, the API rejects the old token immediately.

## Data model reuse

The Dashboard reads existing entities: user_settings, account_balances, financial_transactions, notes, reminders, calendar_events, transaction_categories, budgets, audit_events, agent_pending_actions, agent_requests and reminder_deliveries. No new user-data tables are introduced.

## Financial integrity

The current account_balances view adds transfer amounts to the receiving account in the same minor-unit currency. The agent therefore rejects transfers between accounts whose currency codes differ. Cross-currency transfers need an explicit FX rate and destination amount in the data model before they can safely be enabled.

## Operational caveats

- The existing reminder scheduler is configured as a one-minute pg_cron job. The current delivery table is unique by reminder and channel, and the notifier does not advance recurring reminder occurrences. Recurring reminder delivery is therefore not complete yet.
- Calendar event notifications and recurring calendar occurrences are not currently delivered by the notifier.
- The current system-status API deliberately labels live scheduler health as unverified rather than inventing a healthy status.
- The Dashboard is read-only and has no separate web chat.
