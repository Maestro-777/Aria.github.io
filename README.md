# Aria Dashboard

Read-only personal dashboard for Aria 2.0. Telegram remains the only conversational interface and the only place where the owner can request changes.

## Deployment

The repository includes a static GitHub Pages deployment workflow. In GitHub, open **Settings → Pages** and select **GitHub Actions** as the build and deployment source if Pages has not been enabled yet.

Expected site URL: https://maestro-777.github.io/Aria.github.io/

## Access

1. Open the private Telegram chat with [@peassistn8_bot](https://t.me/peassistn8_bot).
2. Send `/dashboard`.
3. Open the private link returned by Aria. It is valid for 24 hours.
4. The dashboard stores the access token in the current browser tab's session storage and removes it from the visible URL.

The dashboard API is read-only. It does not expose a Supabase service key or database API key in the browser. The API validates an HMAC-signed token, checks its expiry, and revalidates the Telegram owner link on each request.

## Data

All displayed records are fetched from the existing Supabase project. Empty states are real empty states; there are no seeded demo records.

## Design

A custom responsive UI with dark/light themes, overview metrics, financial history, accounts, categories, budgets, notes, reminders, recurring calendar, selectable-period analytics, activity and notification history, approvals, system diagnostics and session logout.
