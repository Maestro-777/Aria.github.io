# Aria 3.0

A separate implementation workspace for the Lovable frontend integrated with the existing Aria Supabase backend.

## Non-negotiable requirements

- Preserve the Lovable UI exactly: layout, typography, colors, spacing, responsive behavior, animations, and interactions.
- Do not modify the existing Aria 2.0 application while building this version.
- Reuse the existing Supabase project and data model wherever possible; do not recreate or migrate production data without an explicit need and approval.
- Keep all privileged Supabase credentials server-side. Never expose the service-role key in browser code.
- Preserve Telegram as the primary conversational interface and retain the existing signed-token dashboard authentication flow unless a reviewed migration plan explicitly replaces it.
- Dashboard users must be able to create and edit supported records through authenticated backend APIs.
- Scope every read and write to the authenticated owner. Validate input, enforce ownership, use optimistic concurrency where supported, and write audit events.
- Archive records where the data model supports it. Derive account balances from transaction history; never edit balances directly.
- Keep cross-currency transfers disabled until an explicit, validated FX model and atomic transfer operation exist.

## Planned structure

- `frontend/` — Lovable frontend source, copied only after the archive has been fully inspected and the correct web application entry point is confirmed.
- `backend/` — API contracts, integration adapters, and backend implementation notes. Existing Supabase Edge Functions remain the production backend until changes are reviewed and deployed.
- `docs/` — architecture, data mapping, security model, migration notes, and test plan.

## Current status

This is an isolated workspace scaffold. The Lovable export has not yet been copied or modified here, and no Supabase schema, Edge Function, production data, or Aria 2.0 deployment has been changed.

## Implementation sequence

1. Inspect and identify the complete Lovable web frontend and its build/deployment requirements.
2. Map each UI feature to the existing Supabase tables, views, RPCs, and Edge Functions.
3. Define authenticated read/write API contracts.
4. Implement backend changes with ownership checks, validation, audit logging, and concurrency protection.
5. Connect the Lovable frontend without changing its visual design.
6. Run build, type, API, authorization, and regression tests before deployment.
