# ADR-001 — Dashboard mutations in Aria 3.0

Status: Accepted
Date: 2026-12-30

## Context

The Aria 2.0 requirements and implementation define the Dashboard as read-only. During Aria 3.0 planning, the owner explicitly selected a different behavior: the Dashboard must be able to create and edit supported records through a protected backend, without routing every edit through Telegram.

## Decision

For Aria 3.0 only, the Dashboard is a management interface with authenticated CRUD capabilities for supported existing entities. Telegram remains the primary conversational interface for the AI agent, commands, approvals and notifications.

This decision supersedes the Aria 2.0 read-only Dashboard rule for the Aria 3.0 implementation. It does not change the production Aria 2.0 application or authorize an immediate production deployment.

## Scope

Dashboard mutations may be implemented for existing entities after mapping the Lovable UI and confirming actual schema constraints:
- Notes
- Reminders
- Calendar events
- Financial transactions
- Financial accounts
- Transaction categories
- Budgets

Only operations supported by the existing data model may be exposed. Archive/restore is preferred where an archive field exists.

## Security requirements

- Keep the existing Telegram-signed dashboard token as the initial authentication mechanism.
- Validate signature, issuer, audience, expiry and the current Telegram owner binding on every request.
- Derive owner UUID exclusively from verified token claims. Never trust a client-supplied user_id.
- Keep service-role credentials inside Edge Functions.
- Validate request size, content type, fields, types, enums, ranges and related-record ownership.
- Scope every lookup and mutation to the verified owner.
- Use optimistic concurrency for records with updated_at.
- Emit audit events for successful mutations.
- Return generic client errors and detailed server-side diagnostics only.
- Make financial writes idempotent and ledger-safe.

## Financial constraints

- Never update `account_balances` directly; it is a derived view.
- Account opening balances are changed only through an explicitly reviewed account operation.
- Transfer operations must be atomic.
- Cross-currency transfers remain disabled until an FX rate and destination amount can be represented and reconciled.

## Rollout

1. Keep Aria 2.0 and its production Edge Function unchanged while developing.
2. Build and test a versioned Aria 3.0 backend implementation.
3. Test missing/forged/expired/revoked tokens, owner isolation, invalid payloads, stale writes, duplicate requests and financial invariants.
4. Integrate the Lovable frontend without visual changes.
5. Deploy only after build and end-to-end verification.

## Non-goals

- No new Supabase project.
- No duplicate business tables.
- No destructive schema changes or data rewrites.
- No replacement of Telegram as the agent conversation channel.
- No redesign of the Lovable frontend.
