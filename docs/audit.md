# Aria 2.0 — Infrastructure Audit

Audit basis: live Supabase project inspection and deployed Edge Function source retrieval on 2026-12-29. No database rows were changed during the audit except the previously approved transaction policy update.

## Existing infrastructure

- Supabase project: Aria, project ref hsgujtkzrxlzcgsfkbks, region eu-west-1, PostgreSQL 17.12.0.012, status ACTIVE_HEALTHY.
- Existing Edge Functions before Dashboard work: aria-agent v38, aria-telegram v38, aria-notify v8, aria-chat v8.
- Existing Storage bucket: aria-images, private, 10 MiB maximum object size, allowed MIME types JPEG/PNG/WebP/GIF.
- Existing scheduler: active pg_cron job aria-telegram-reminders, every minute, calling aria-notify with a Vault secret.
- Existing public application tables have RLS enabled. Owner policies use auth.uid() = user_id. Telegram and notification Edge Functions use the service key and must therefore enforce owner scoping in code.
- Existing account_balances view derives balances from opening balances and transaction history. Archived transactions remain included in balances by design.

## Existing tables

agent_memories, agent_pending_actions, agent_requests, assistant_conversations, assistant_message_attachments, assistant_messages, audit_events, budgets, calendar_events, financial_accounts, financial_transactions, notes, reminder_deliveries, reminders, telegram_links, transaction_categories, user_settings.

## Existing functions and capabilities

- aria-telegram: Telegram webhook, linking flow, callback approvals, memory tools, notes, reminders, calendar, finance and image ingestion.
- aria-agent: authenticated web-facing agent endpoint with shared tool registry; retained for compatibility, but the product requirement is Telegram-only conversation.
- aria-notify: scheduled Telegram reminder sender.
- aria-chat: legacy text-only chat endpoint with no data tools; not used by the Dashboard.
- Shared agent runtime defines the common model-facing tool schemas, policy groups and memory/audit helpers. Some transport-specific execution code remains duplicated and requires consolidation.
- The private Storage bucket is used for Telegram image uploads. Image paths are owner-prefixed and signed URLs are short-lived.

## Verified database properties

- 17 public application tables, all with RLS enabled.
- Composite owner foreign keys exist for financial account source/target relationships, transaction categories and pending/message conversation ownership.
- Financial transaction amount must be positive; transaction kind is constrained to income, expense or transfer.
- Transfer rows require a destination account, a different source/destination account, and no category.
- reminder_deliveries has a unique constraint on (reminder_id, channel); it currently allows only sent/failed states.
- agent_requests has a unique key on (user_id, source, request_id), providing request deduplication.
- The current reminder delivery table cannot represent multiple occurrences for a recurring reminder.

## Data snapshot at audit time

- 5 active financial accounts.
- 1 active financial transaction.
- 2 active notes.
- 0 active reminders.
- 0 active calendar events.
- 0 active transaction categories.
- 0 active budgets.
- 103 agent requests: 103 completed, 0 failed, 0 processing.
- 13 pending-action records: 9 executed, 4 failed, 0 pending.
- 1 stored agent memory.

Counts are point-in-time audit results and will change as the owner uses Aria.

## Security and reliability findings

1. All application tables inspected had RLS enabled and owner-scoped policies. The Telegram and notification functions use the service role, so code-level owner filtering is essential.
2. Telegram callback approval previously matched the linked chat but did not also bind the callback sender to the stored Telegram user ID. The webhook also accepted group messages. Both paths were tightened in the deployed Telegram function: private chats only, with chat ID and sender ID matched.
3. The Dashboard has a dedicated read-only API. It validates a 24-hour HMAC token minted in the private Telegram chat and rechecks the Telegram link before returning data.
4. Cross-currency transfers were unsafe because the balance view applies the same amount to both accounts without conversion. The agent now rejects transfers between accounts with different currency codes, including confirmation-time checks and transaction-update validation.
5. Reminder delivery currently has a race between checking a prior delivery and sending a message. The delivery table's one-row-per-reminder constraint also prevents recurring occurrences. Recurrence and calendar notifications remain incomplete.
6. The existing aria-chat endpoint is a legacy web chat surface. It is not linked from the Dashboard; removing it would be a separate potentially breaking operation and has not been done.
7. Supabase security checks reported one warning: leaked-password protection is disabled. Performance and health checks completed without reported warnings at the selected severity.
8. The active model preference is qwen4-35b-a3b. The user timezone is Europe/Moscow; base currency is RUB; default theme is dark.

## Current implementation state

- Dashboard API: deployed as aria-dashboard v1.
- Telegram: deployed as aria-telegram v40 with owner checks, Dashboard link command and explicit yes/no confirmation labels.
- Agent endpoint/shared runtime: deployed as aria-agent v40 with cross-currency transfer validation.
- Database schema: unchanged during this work. The approved transactions=confirm policy remains enabled.
- GitHub Pages: static site source is being added. Pages activation must be verified separately in repository settings.
