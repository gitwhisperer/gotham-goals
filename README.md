# Gotham Goals

Gotham Goals is a sleek, investor-ready personal capital allocation web app. Create focused buckets ("RC Car", "PlayStation", etc.), allocate funds with precise timestamps, and monitor progress against optional targets — all locally, offline-first, with zero backend.

## Core Capabilities

- Multiple capital buckets with optional target amounts
- Timestamped fund allocations (automatic date + time)
- Dynamic progress visualization with sortable views (name, recency, completion %)
- Inline editing: rename bucket, edit or delete individual allocations, purge history
- Secure offline persistence (localStorage) with JSON import/export portability
- Zero external dependencies; can be deployed as static asset bundle

## Run Locally

Open `index.html` directly:

1. Right‑click `piggy-bank/index.html` → "Open with Live Server" (recommended) OR
2. Double‑click the file to open it in your browser.

Data storage key (current): `gotham.goals.v1` (automatically migrates legacy `piggy.pockets.v1`).

### One-line clone + serve + open (PowerShell)

Copy & paste this single command into a PowerShell terminal (adjust the port if 5500 is taken):

```powershell
git clone https://github.com/gitwhisperer/gotham-goals.git ; cd gotham-goals ; python -m http.server 5500 ; Start-Process http://localhost:5500
```

If you already cloned the repository, run only the part after `git clone ...`.

## Design & Theming

Dark Gotham palette (charcoal gradients) with a restrained accent yellow (#F5C518) for critical highlights. Typography leans on system + Inter fallback for clarity. Surfaces employ subtle elevation and radial accent washes to create depth without visual noise.

## Currency Logic

Lightweight heuristic: INR for Indian locales; otherwise USD. Modify `guessCurrency()` inside `app.js` to force a specific currency or broaden detection.

## Roadmap (Suggested)

- Progressive Web App manifest + offline caching of assets
- Optional encryption layer for stored data
- Multi-device sync via user-owned storage (e.g., WebDAV, Dropbox API)
- Analytics panel (allocation velocity, completion forecast)

## License

Prototype – no formal license specified. Treat as internal concept unless updated.
