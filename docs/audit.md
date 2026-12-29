# Aria 2.0 — Technical Audit Summary

This document describes implementation and security controls only. It intentionally excludes owner identifiers, live financial data, credentials, private settings and project-specific secret values.

## Scope

- Reviewed the existing Supabase schema, RLS policies, Edge Functions, Storage configuration, scheduler and Telegram integration.
- Reused the existing Supabase project and application entities. No duplicate user-data tables or second Supabase project were created.
- Added only delivery metadata for recurring reminder/calendar notifications and a restricted scheduler-health RPC.

## Existing application data model

The existing model covers memories, pending actions, agent requests, conversations/messages, attachments, audit events, budgets, calendar events, financial accounts/transactions, notes, reminder deliveries/reminders, Telegram links, categories and user settings.

A new calendar_event_deliveries table records Telegram notification attempts per event occurrence and reminder offset. The existing reminder_deliveries table gained an occurrence_at column so recurring reminders can be delivered once per occurrence.

## Security controls

- Application tables use row-level security and owner-scoped policies.
- Telegram service-role operations scope data by the verified owner UUID.
- Telegram updates are accepted only from the linked private chat; callback actions also validate the sender's Telegram user ID.
- Financial changes requiring approval are confirmed through Telegram inline buttons. The Dashboard has no mutation controls.
- The Dashboard uses short-lived signed links issued in the private Telegram chat. The API validates the signature, expiry, issuer, audience and owner/chat binding, then rechecks the Telegram link before returning owner-scoped data.
- The browser receives no Supabase service key. The Dashboard API is GET-only and CORS is restricted to the GitHub Pages origin.
- Telegram image ingestion enforces a 10 MiB size ceiling, checks JPEG/PNG file signatures, stores objects in the private image bucket under owner-prefixed paths and removes uploaded objects if attachment metadata cannot be saved.
- Cross-currency transfers are rejected until an explicit FX conversion model is available.

## Reliability controls

- Telegram update IDs are deduplicated through the existing agent request key. Empty model responses are now recorded as failed instead of silently appearing successful; verified database mutations have deterministic server-side fallback replies, and Telegram send failures are reflected in request status.
- Telegram video, video-note and animation messages receive an explicit unsupported-media response; image signed-URL failures are finalized in the request log.
- Reminder delivery uses an atomic database claim function and a stale-claim recovery window to prevent concurrent duplicate sends.
- Recurring reminders advance their due date only after Telegram accepts the notification; one-time reminders are marked completed.
- Calendar notifications use a unique event-occurrence/reminder-offset key and an atomic claim function. Daily, weekly, monthly and yearly recurrence are supported.
- Calendar create/update operations check overlaps across existing and recurring events for a rolling 366-day horizon. A conflict blocks the write; bypass is allowed only after the owner explicitly confirms.
- Updates to notes, reminders, calendar events, accounts, budgets and financial transactions use optimistic concurrency checks based on updated_at; stale writes are rejected rather than silently overwriting newer data.
- The existing one-minute scheduler uses a 10-second HTTP timeout and is checked through a restricted status RPC that inspects both cron runs and the latest HTTP response; the Dashboard reports its health rather than assuming it is online.
- Failed request paths in the Telegram handler are finalized in the agent request log, and image uploads are cleaned up when downstream persistence fails.

## Current deployment

- aria-telegram: active, version 51; the only conversational runtime.
- aria-agent: retired with HTTP 410 Gone; the former web-agent is no longer an active interface.
- aria-notify: active, version 15.
- aria-dashboard: active, version 4; read-only and opened from Telegram.
- aria-chat: legacy endpoint retained but not referenced by the current Dashboard or Telegram flow.
- Database changes are additive. No existing business records were deleted or rewritten.

## Known deployment dependency

The static Dashboard source and GitHub Actions workflow are committed to this repository. GitHub Pages still requires the repository's Pages publishing source to be enabled as **GitHub Actions** before the workflow can deploy. This repository setting is not available through the connected GitHub content tools.
