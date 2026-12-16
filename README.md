# TypoGuard Stats

A mobile-first PWA dashboard for TypoGuard usage stats, read live from a public
Google Sheet (`gviz` endpoint — no API key or backend needed).

## Run locally

Any static file server works, e.g.:

```
python -m http.server 8080
```

Then open `http://localhost:8080`.

## Deploy

Static site, no build step. Host on GitHub Pages (or any static host) by
serving the repo root. All asset paths are relative, so it works from a
project subpath (`username.github.io/repo/`) or a custom domain.

## Install on Android

Open the hosted URL in Chrome, then use the menu → **"Add to Home screen"**
(or the install prompt). It runs full-screen like a native app, with the
last-seen data cached for offline viewing.

## Data source

Sheet: `1q8AfToELkBgfNvVmDJw8YqLS29CFNfLh_t-hR7VMqOE` (view-only, public).
Tabs used: Overview, Daily, Funnel, Monthly by User, Yearly by User,
By Country, By Language.

## Icons

Regenerate with `python scripts/gen_icons.py` (requires Pillow).
