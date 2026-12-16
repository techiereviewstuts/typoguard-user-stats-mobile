# TypoGuard Stats

A mobile-first PWA dashboard for TypoGuard usage stats, password-protected
and read live from a private Google Sheet via a small Apps Script endpoint
(no backend to host, no API key).

See **[CLAUDE.md](CLAUDE.md)** for the full architecture, security model and
history of decisions — read that first before making changes. See
**[CHANGELOG.md](CHANGELOG.md)** for version history.

## Run locally

Any static file server works, e.g.:

```
python -m http.server 8080
```

Then open `http://localhost:8080`. You'll still need the real password to
see data, since it talks to the live Apps Script endpoint.

## Deploy

Static site, no build step. Host on GitHub Pages (or any static host) by
serving the repo root. All asset paths are relative, so it works from a
project subpath (`username.github.io/repo/`) or a custom domain.

After changing `index.html`, `css/style.css` or `js/app.js`, bump
`CACHE_NAME` in `sw.js` (see CLAUDE.md) so installed PWAs pick up the update.

## Install on Android

Open the hosted URL in Chrome, enter the password, then use the menu →
**"Add to Home screen"** (or the install prompt). It runs full-screen like a
native app, with the last-seen data cached locally for offline viewing.

## Data & access

- Sheet: `1q8AfToELkBgfNvVmDJw8YqLS29CFNfLh_t-hR7VMqOE`, restricted to the
  owner's Google account only.
- Tabs used: Overview, Daily, Funnel, Monthly by User, Yearly by User,
  By Country, By Language — written by a pre-existing `importStats` Apps
  Script (not in this repo) pulling from a Cloudflare Worker proxy.
- Read access for this app goes through `apps-script/ReadApi.gs`, a second
  Apps Script file added to that same project. It returns the sheet's data
  only when the request's `password` matches the `APP_PASSWORD` Script
  Property — a value that lives only on Google's servers, never in this repo.

## Icons

Regenerate with `python scripts/gen_icons.py` (requires Pillow).
