# Remote access to the dashboard with a shared password

Date: 2026-12-16

## Context

The owner wants to use the whole dashboard from other devices through a tunnel, with no domain of their own (a Cloudflare quick tunnel, `*.trycloudflare.com`). Until now `proxy.ts` returned 404 for every tunnel request outside `/api/public/` and `/api/webhooks/` (see `2026-12-04-platform-connections.md`). The dashboard has no login, can read any path on the Mac, and can publish, spend on ads and send WhatsApp messages, so opening it without a gate was ruled out. Cloudflare Access was not an option without a domain.

## Decision

- A request is remote when it carries `cf-connecting-ip` or its Host is not a loopback name, as before. Cloudflare sets that header itself and rejects requests that try to send it (checked through Cloudflare and through tunl.online, which also runs behind Cloudflare).
- Remote requests reach the dashboard only with a session cookie. Without one, GET requests are redirected to `/login` and everything else gets 401. Media links and webhooks stay public as before.
- The password is a shared one, set in Settings > Public URL and stored in the Keychain (`remote.password`), with at least 12 characters. With no password set, remote access stays closed.
- Logging in is a plain form POST to the route handler `/api/remote/login`, not a Server Action. Next.js runs a Server Action posted to any page, and action IDs are visible in the public JavaScript, so a request with a `next-action` header always needs a session, and the open pages (`/login`, `/_next/static/`) only accept GET.
- The session cookie is `HttpOnly`, `Secure`, `SameSite=Lax`, lasts 30 days, and is an HMAC over its expiry, keyed by a random Keychain key (`remote.session_key`) mixed with the password. Changing the password ends every session. The proxy caches the Keychain values for 30 seconds.
- Password attempts are limited to 10 per 15 minutes per client address, and page loads to 600 a minute. Logins and failures go to the audit log.
- Redirects are absolute URLs built from the request's Host with `https`, because Next.js resolves a relative Location against the local address.
- `pnpm tunnel` runs a quick tunnel with `tools/cloudflared/quick-tunnel.yml`, so cloudflared does not pick up `~/.cloudflared/config.yml` (its ingress rules answered every quick tunnel request with 404).

## Consequences

- Anyone with the password can do everything the owner can, including publishing and ad spend. Requests from this Mac (127.0.0.1) need no password.
- A quick tunnel gets a new address on every start, so Settings > Public URL and the Meta webhook URL must be updated after each restart. A named tunnel on a domain would fix that.
- There is no sign-out button. Sessions end after 30 days or when the password changes.
- OAuth sign-in for Google and LinkedIn still only works on this Mac, because their redirect URIs are loopback addresses.
