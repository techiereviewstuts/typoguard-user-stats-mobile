# TypoGuard Stats — project notes for AI agents

Personal, single-owner analytics dashboard for the TypoGuard product. Owner's
Google account: `dinoskrz@gmail.com`. No other maintainers. Read this whole
file before making changes — it records *why* things are built this way, not
just what the code does, so you don't re-break fixed bugs or redo already-
rejected approaches.

## What this is

A static PWA (`index.html` + `css/style.css` + `js/app.js`, Chart.js from a
CDN, no build step, no framework) hosted on GitHub Pages at
`https://techiereviewstuts.github.io/typoguard-user-stats-mobile/`. It shows
TypoGuard usage stats (corrections, users, revenue proxy, funnel, geography)
read from a Google Sheet, gated behind a password.

## Architecture (data flow)

```
Cloudflare Worker (typoguard-proxy.dinoskrz.workers.dev)
        │  stats JSON
        ▼
Google Sheet "TypoGuard Stats - 2026" — Apps Script Code.gs: importStats()
        │  (existing script, NOT part of this repo, scheduled trigger ~daily)
        │  writes Overview / Daily / Funnel / Monthly by User /
        │  Yearly by User / By Country / By Language tabs
        ▼
Apps Script ReadApi.gs (added by us, SEPARATE file in the SAME Apps Script
        project as Code.gs — see apps-script/ReadApi.gs in this repo)
        │  doGet/doPost → checks posted "password" against the
        │  APP_PASSWORD Script Property → if it matches, returns all 7
        │  tabs as getDisplayValues() JSON
        ▼
js/app.js: POSTs to APPS_SCRIPT_URL with {password}, caches the result in
        localStorage, renders 5 tabs (Overview/Daily/Users/Geo/Funnel)
```

**The Apps Script runs as the owner**, so it can read the sheet even though
the sheet itself is restricted to the owner's account only (General access:
Restricted, not "Anyone with the link"). The password check in
`handleRequest()` is the only way in from outside — and that check happens
*inside* Apps Script (on Google's servers), so the real password is never
written to this public repo. Only the endpoint URL (not secret) and the
mechanism (posted `password` field) are public.

**`apps-script/ReadApi.gs` in this repo is reference/documentation only** —
it is not auto-deployed. The live copy lives inside the Sheet's own Apps
Script project (Extensions → Apps Script), as a second file alongside the
pre-existing `Code.gs` (the importStats writer). If you change the read API,
update both this file and the live deployment, and redeploy (Deploy → Manage
deployments → edit → Deploy) to get the change live — the `/exec` URL
normally stays the same across redeploys of the same deployment.

## Secrets — what's public vs private

- `js/app.js` → `APPS_SCRIPT_URL`: **not secret**, fine to commit. It's just
  an endpoint address; by itself it grants nothing without the password.
- `APP_PASSWORD`: lives only in the Apps Script project's Script Properties
  (Project Settings → Script Properties). **Never** put it in this repo, in
  commit messages, or in chat transcripts that get pasted into files.
- The user's own email and the Sheet ID are not sensitive by themselves, but
  avoid gratuitously repeating the user's email in files/commits.

## Key gotchas already hit (don't redo this debugging)

1. **gviz date serialization.** Earlier versions read data via the public
   `gviz/tq` endpoint. Its JSON serializes date cells as the *string*
   `"Date(y,m,d)"` (already inside quotes — not a bare JS token), so naive
   regex-based "fix the invalid JSON" preprocessing never fires and dates
   sort as raw strings (e.g. November sorts before December). This whole
   problem went away when we switched to `getDisplayValues()` /
   `FORMATTED_VALUE`, which returns plain formatted strings directly. If a
   future sheet/column reintroduces raw date objects, don't try to fix the
   JSON text — convert the `"Date(...)"` string after `JSON.parse` instead
   (see git history around the "gvizValue" helper for the exact regex, now
   removed).
2. **Service worker cache poisoning.** `sw.js`'s install handler must fetch
   precache assets with `{cache: 'reload'}`, and the runtime fetch handler
   with `{cache: 'no-cache'}`. Without this, bumping `CACHE_NAME` is not
   enough to pick up a new deploy — the browser's own HTTP cache can hand
   the service worker a stale copy of e.g. `js/app.js` *during* the install
   step, and that stale copy gets locked into the new cache name too.
3. **Apps Script Web App redirects.** `fetch()`-ing the `/exec` URL gets a
   302 to a `script.googleusercontent.com/macros/echo?...` URL. Browsers'
   `fetch()` follows this fine for a `POST` with a `URLSearchParams` body
   (simple request, no preflight) because the destination echo URL already
   has the response baked into a signed, GET-able link. `curl -L` does NOT
   handle this cleanly (drops the POST body/Content-Length on redirect) —
   if you need to curl-test it, capture the `Location:` header manually and
   GET that. The final response does carry `Access-Control-Allow-Origin: *`.
4. **"Who has access" defaults to "Only myself"** on a fresh Apps Script Web
   App deployment even when you pick "Anyone" in the first dialog — always
   verify via Deploy → Manage deployments → edit (pencil icon) before
   assuming a deployment is actually public. A wrong setting here looks like
   a generic Google Drive "can't open this file" HTML error page, not a
   clean 401/403 JSON response.
5. **Don't overwrite `Code.gs`.** The Sheet's Apps Script project already
   had a working `importStats()` writer (pulling from the Cloudflare Worker
   on a daily trigger) before this repo's read API existed. Always add new
   script files rather than replacing existing ones in that project.

## Why password + Apps Script instead of OAuth / Sign-in with Google

We built a full "Sign in with Google" OAuth flow first (Google Identity
Services token client + Sheets API v4 `batchGet`, gated by an email
allowlist). It worked (verified: a real Google OAuth consent popup opened
correctly) but was never shipped — the owner found the Google Cloud Console
setup (OAuth consent screen, test users, credentials) too tedious for a
single-user app. We replaced it with the password+Apps Script approach
above, which needs zero Cloud Console setup and still keeps the real secret
server-side. If the owner ever wants real per-person Google identity instead
of a shared password (e.g. to add a second person with their own access),
the OAuth version is the right thing to resurrect — look at the git history
around commit `71b2867` ("Add Google Sign-In gate...") for a working
reference implementation.

## Conventions to keep

- **Versioning**: bump `CURRENT_VERSION` (derived from the last entry in the
  `CHANGELOG` array at the top of `js/app.js`) on any user-visible change,
  and add a matching entry to **both** that array and `CHANGELOG.md`. The
  version badge and milestone-notification system key off
  `localStorage`-stored "last seen version", so a bump is what triggers the
  in-app "what's new" sheet and (if permitted) a device notification.
- **Service worker**: bump `CACHE_NAME` in `sw.js` on every deploy that
  changes `index.html`, `css/style.css`, or `js/app.js` — otherwise some
  users keep seeing a stale cached copy until the cache is independently
  invalidated.
- **No build step, no framework, no bundler** — keep it that way; the whole
  point is zero-friction static hosting on GitHub Pages.
- **Mobile-first, dark theme, Greek UI text** — the owner is Greek-speaking;
  all user-facing strings are in Greek. Keep new strings in Greek too.
- Icons are generated by `python scripts/gen_icons.py` (Pillow) — regenerate
  rather than hand-editing PNGs if the brand mark changes.

## History log

Append a short dated entry here for any non-trivial change, so the next
agent can see *why* without re-reading the whole git log.

- **2026-12-16** — Initial build: PWA dashboard, 5 tabs, gviz-based fetch,
  GitHub Pages deploy (public repo, required for free Pages on a private
  repo attempt that failed).
- **2026-12-16** — Fixed gviz date-sort bug (see gotcha #1). Fixed service
  worker stale-cache bug (see gotcha #2).
- **2026-12-16** — Added version badge, changelog sheet, milestone
  notifications (in-app + real device/lock-screen Notification API, only
  fireable while the app is open — no server, so no true push-while-closed).
- **2026-12-16** — Access control requested. Built and verified a full
  Google OAuth ("Sign in with Google") + Sheets API v4 implementation, then
  replaced it (per owner's preference, OAuth Console was too much setup)
  with the password + Apps Script `ReadApi.gs` approach described above.
  Verified end-to-end except the exact correct-password path (blocked by
  the harness's own safety classifier from entering the real password on
  the owner's behalf — the owner confirmed it works from their own device).
  Owner was advised to flip the Sheet to "Restricted" sharing afterward.
