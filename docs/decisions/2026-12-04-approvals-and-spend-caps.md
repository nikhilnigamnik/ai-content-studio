# Human approval and hard limits for outward actions

Date: 2026-12-04

## Context

Posting, ad spend and bulk WhatsApp messages are public and cost money. Claude writes copy, plans and recommendations, and must never be the last step before something goes out.

## Decision

- Posts: Claude only creates drafts. Publishing or scheduling needs a click plus a confirmation. Publish jobs run once (`maxAttempts: 1`) so a half-finished upload is never retried into a duplicate post; the user retries by hand.
- Ads: Claude plans from a brief; code then clamps the daily budget to the per-day cap, the per-campaign cap and the even share of the total, and rejects totals above the campaign cap. Approval creates every object PAUSED. Spending starts only from a separate confirmed "Start spending" action. The sync job pauses a campaign when spend reaches the total or the end date passes, and records an alert at the configured percentage.
- Auto-optimisation is off by default. When on, Studio applies Claude's single recommendation (pause, resume or a capped budget change) and records it as actor `ai`.
- WhatsApp: only opted-in contacts are added to a campaign, opt-outs are never re-subscribed by an import, "STOP"-style replies opt the contact out, and starting or scheduling a send needs confirmation. Sending goes in batches of 50 with a random 1.5-2 s delay (configurable), rotating between the chosen numbers.
- Every connection, post, ad change, recommendation and campaign is written to the audit log (`/activity`).

## Consequences

- Nothing outward happens while nobody is looking unless the user scheduled it or turned on auto-optimisation.
- Meta "leads" campaigns run as traffic to the landing page, since lead forms need extra setup.
