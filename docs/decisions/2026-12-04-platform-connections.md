# Platform connections on a local-only app

Date: 2026-12-04

## Context

Studio runs only on one Mac, bound to 127.0.0.1. Publishing, ads and WhatsApp need accounts on Google, LinkedIn, Meta, Threads and Cloudflare, and two features need the internet to reach the Mac: Threads (and Instagram images) fetch media from a public URL, and WhatsApp delivery tracking arrives by webhook.

## Decision

- Google and LinkedIn sign in with OAuth redirects to `http://127.0.0.1:3000/api/oauth/{provider}/callback` (Google uses PKCE). LinkedIn also accepts a pasted token, because its docs ask for HTTPS redirects.
- Meta (Instagram, ads, WhatsApp) uses one pasted system user token; Threads and Cloudflare use pasted tokens. No Meta login flow is built.
- Every credential is stored in the macOS Keychain (service `studio.local`) through `security -i` on stdin, never in the database, `.env` or the process list. Settings only records which account is connected.
- Public access is optional and goes through a Cloudflare Tunnel the user runs. `proxy.ts` returns 404 for any tunnel request outside `/api/public/` and `/api/webhooks/`, so the dashboard is never exposed. (Superseded for the dashboard by `2026-12-16-remote-access.md`: it is reachable with a password.)
- Public media links are HMAC-signed, expire after 6 hours, and can only point inside `STUDIO_DATA_DIR`. The signing key is created on first use and kept in the Keychain.
- The WhatsApp webhook checks `X-Hub-Signature-256` against the Meta app secret over the raw body.
- Meta Graph API is pinned to v27.0, Google Ads to v26 (no developer token, sunset 2026-09-09), LinkedIn to 202611. API notes are in `docs/integrations/`.

## Consequences

- Without a tunnel everything works except Threads posts, Instagram single images and WhatsApp delivered/read/reply status.
- A pasted LinkedIn token lasts 60 days; Threads tokens are refreshed by the daily maintenance job after 45 days.
