# Changelog

User-facing version history. This mirrors the `CHANGELOG` array in
`js/app.js` (shown in-app via the version badge) — **keep both in sync**
when adding an entry; see `CLAUDE.md` for the exact steps.

## v1.2.0 — 2026-12-16

- The app now requires a password before showing any data.
- Data is now read through a private, password-protected endpoint (Google
  Apps Script) instead of the sheet's public link.

## v1.1.0 — 2026-12-16

- Version badge + full in-app changelog (tap the badge next to the title).
- Automatic milestones on corrections, cost, active users, purchases,
  countries, and daily records.
- Device notification (also shows on the Android lock screen) when the app
  is opened and there's something new, if notification permission was
  granted via the bell icon.

## v1.0.0 — 2026-12-16

- First version: Overview, Daily, Users, Geo and Funnel tabs with live data
  from the Google Sheet.
- Installable as a PWA with offline display of the last-seen data.
