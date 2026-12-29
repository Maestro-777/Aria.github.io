# Backend integration contract — Aria 3.0

Status: design baseline, not deployed implementation. This document records the safe integration boundary before any production write endpoint is changed.

## Existing production baseline (verified from Aria 2.0 repository documentation and dashboard function source review)

- Supabase project remains the system of record.
- The existing `aria-dashboard` Edge Function currently accepts GET and OPTIONS only.
- Dashboard access uses a short-lived HS256 token issued by `aria-telegram`, with issuer `aria-telegram`, audience `aria-dashboard`, owner UUID in `sub`, Telegram chat/user claims, and a maximum 24-hour lifetime.
- The function validates the signature/claims and rechecks the owner-to-Telegram link in `telegram_links`.
- Privileged Supabase service credentials remain server-side only.
- Existing reads are scoped to the verified owner UUID.
- The current frontend deployment is static GitHub Pages; no SSR runtime can be assumed.

## Aria 3.0 frontend integration rules

1. The Lovable export is the source of truth for presentation. Do not redesign or restyle it.
2. Keep the frontend static-build compatible unless a deliberate hosting decision is approved.
3. Do not put the Supabase service-role/secret key in frontend code, build-time public variables, source maps, or browser storage.
4. The browser sends the existing dashboard bearer token to the Edge Function. It never sends a user_id as an authorization claim.
5. The backend derives the owner exclusively from the verified token. Any user_id supplied in request JSON is rejected or ignored.
6. All mutation endpoints validate method, content type, payload size, required fields, enum values, numeric bounds, and record ownership.
7. Mutable records use updated_at/expected version checks where supported. Stale writes return a conflict response rather than silently overwriting.
8. Mutations produce audit events using the authenticated owner identity.
9. Deletion uses archive/soft-delete semantics only where the current schema supports them.
10. Balances remain derived from the account balance view and transaction history; never write a balance directly.
11. Cross-currency transfers remain unavailable until the database supports an explicit FX rate and destination amount and the transfer can be committed atomically.
12. Telegram conversation and notification workflows must continue to function.

## Proposed API surface (to be finalized against the actual Lovable screens and database schema)

- `GET /aria-dashboard` — existing aggregate dashboard read; preserve response compatibility.
- `POST /aria-dashboard/notes` — create a note.
- `PATCH /aria-dashboard/notes/:id` — update an owned note.
- `POST /aria-dashboard/reminders` — create a reminder.
- `PATCH /aria-dashboard/reminders/:id` — update an owned reminder.
- `POST /aria-dashboard/calendar-events` — create a calendar event.
- `PATCH /aria-dashboard/calendar-events/:id` — update an owned event.
- `POST /aria-dashboard/transactions` — create a transaction through validated business logic.
- `PATCH /aria-dashboard/transactions/:id` — update an owned transaction where permitted.
- `POST /aria-dashboard/transfers` — atomic same-currency transfer only until FX support exists.
- Account/category/budget mutations — expose only after mapping the Lovable UI to existing schema and constraints.

The exact URL/method/body format must be aligned with the current Edge Function routing conventions and actual frontend calls before implementation. This is a proposed contract, not a claim that these routes already exist.

## Required response behavior

- `200/201`: successful read/write with canonical updated record.
- `400`: invalid payload or unsupported operation.
- `401`: missing, invalid, expired, or revoked dashboard token.
- `403`: authenticated token lacks permission for the operation.
- `404`: record absent or not owned by the authenticated user (avoid leaking other users' records).
- `409`: optimistic concurrency conflict or business-rule conflict.
- `413`: payload too large.
- `405`: unsupported method.
- `500`: generic error to browser; detailed diagnostics only in server logs.

## Acceptance checks before production deployment

- Existing Aria 2.0 GET dashboard behavior remains unchanged.
- Missing/expired/forged token is rejected.
- Token for Telegram account A cannot read or mutate account B data.
- Browser bundle and source maps contain no privileged secret.
- Create/update/archive paths validate ownership and input.
- Stale updates return 409.
- Transaction and transfer operations are atomic and ledger-consistent.
- Account balances reconcile to transaction history.
- Telegram notifications and scheduled reminders still work.
- Lovable UI visual regression checks pass at mobile and desktop widths.
- Static production build completes and GitHub Pages paths/assets resolve correctly.

## Explicitly out of scope until separately reviewed

- Production schema migrations.
- Changing RLS policies or existing data.
- Replacing Telegram token authentication with Supabase Auth.
- Enabling cross-currency transfers without an FX ledger model.
- Deploying write-capable Edge Functions before tests and review.
