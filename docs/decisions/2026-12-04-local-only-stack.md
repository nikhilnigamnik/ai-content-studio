# Run locally on one Mac instead of the cloud stack in the scope

Date: 2026-12-04

## Context

The Times Developers scope (29 Nov 2026) proposed Cloudflare Workers, D1, R2, Queues and Containers, plus subscriptions and payments for a public SaaS. The platform is for one business's own use, with no paying users, and runs on an Apple M2 Mac with 8 GB RAM.

## Decision

- Run everything on the Mac. Next.js dashboard and a separate Node worker process, both bound to `127.0.0.1`.
- SQLite (Drizzle, WAL mode) for data and as the job queue. No Redis, Postgres or cloud queue.
- Use footage in place. No upload pipeline; import a path or drop files into an inbox folder.
- Analyse a 720p working copy; render final edits from the original file.
- FFmpeg with VideoToolbox for proxies and renders. ASS subtitles for captions, `lut3d` for grading. Remotion is not used.
- Transcription with mlx-whisper and beat detection with librosa, in a uv-managed Python project called as CLI scripts.
- Claude (`claude-opus-5-5`) returns a structured edit plan; code then snaps cuts to the music beat and clamps every value before rendering.
- Jobs run strictly one at a time because transcription and rendering each need most of the 8 GB of RAM.
- Billing, subscriptions, credits, Razorpay, SMS OTP and plan admin are out of scope.

## Consequences

- No hosting cost for this phase. Claude API usage is the only running cost.
- Scheduled posting, ads and WhatsApp (later phases) need the Mac to stay on, and webhooks will need a Cloudflare Tunnel.
- Footage needs an external SSD; the internal disk is nearly full.
- Processing is slower than a cloud GPU setup, but there is nothing to upload.
