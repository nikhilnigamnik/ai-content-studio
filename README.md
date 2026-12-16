# Studio

A local AI content studio for one business. Raw event footage goes in. Edited videos, thumbnails, social posts, ads and WhatsApp campaigns come out.

Everything runs on one Mac. Studio only goes online to call Claude and the platforms you connect, and nothing is posted, sent or spent without your approval.

- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Everyday use](#everyday-use)
- [Connecting accounts](#connecting-accounts)
- [What needs your approval](#what-needs-your-approval)
- [Storage and backups](#storage-and-backups)
- [Development](#development)
- [Project layout](#project-layout)
- [Docs](#docs)

## What it does

| Area | What you get |
| --- | --- |
| **Video** | Import footage by path. Studio analyses scenes, keyframes and speech, and Claude plans an edit. The render is beat-synced with a colour grade, captions, a hook line and music. Review it shot by shot, adjust it and re-render without another Claude call. |
| **Events** | Group the clips from one occasion. Claude cuts one edit across all of them, in the order they were filmed. |
| **Event packs** | One button per event: a finished video per format (Reels, Shorts, LinkedIn, YouTube), thumbnails, a caption written for each platform, and a week of draft posts with proposed times. |
| **Publishing** | Claude writes posts for YouTube, Instagram, LinkedIn and Threads. Includes scheduling, a calendar, stats and performance reports. |
| **Thumbnails** | Claude picks frames and headlines and applies your brand template, with optional AI enhancement. |
| **Images** | Background removal and replacement, outfit try-on, plain-language edits, retouching, and resizing for every platform. |
| **Ads** | Claude plans Meta, Google Search or YouTube video campaigns from a goal and a budget. You approve them, and code enforces hard spending caps. |
| **WhatsApp** | Template campaigns to opted-in contacts, with number rotation, delays and delivery tracking. |
| **Style presets** | Four built-in looks (Club Recap, Concert, Event Highlights, Brand Promo). Duplicate any of them to change pacing, grade, captions and audio mix. |

## How it works

```
import -> ingest (ffprobe) -> proxy (720p + 16 kHz audio) -> analyze (scenes, keyframes, transcript)
create edit -> plan (beats + Claude) -> render (FFmpeg with VideoToolbox)
event pack -> an edit per format -> render -> thumbnails + post copy -> drafts with proposed times
```

The dashboard and a separate worker process share one SQLite database. The dashboard queues jobs. The worker runs them one at a time, which keeps memory use low on an 8 GB machine.

Footage and music are used where they are and never copied. Studio keeps only its own files: proxies, analysis, renders, cache and the database.

Claude does the judgement work: edit plans, thumbnail picks, post copy and ad plans. Code does the rest: it snaps cuts to the beat, keeps shots inside the footage and enforces budgets.

## Tech stack

- **App:** Next.js 16.5 (App Router, Cache Components), React 19, Tailwind CSS 4, Radix UI
- **Data:** SQLite through better-sqlite3 and Drizzle ORM, with migrations applied at startup and zod for validation
- **AI:** Claude through the Anthropic SDK, plus optional Cloudflare Workers AI for image edits
- **Media:**
  - FFmpeg 7 with VideoToolbox hardware encoding and libass captions
  - mlx-whisper for transcription and librosa for beat detection
  - Apple Vision for background removal
- **Tests:** Vitest

## Quick start

### Requirements

- An Apple Silicon Mac with Node 22+, [pnpm](https://pnpm.io) and [uv](https://docs.astral.sh/uv/)
- FFmpeg 7 with libass: `brew install ffmpeg`
- Xcode command line tools, for `pnpm tools:build`
- A Claude API key
- Optional, for identifying music: `brew install chromaprint` and an AcoustID key. The free key is for non-commercial use only.

### Setup

```bash
pnpm install
cd python && uv sync && cd ..     # about 1.1 GB of Python packages
cp .env.example .env.local        # then add ANTHROPIC_API_KEY
pnpm luts                         # writes starter colour grades to data/luts
pnpm tools:build                  # compiles the local background-removal tool
pnpm studio                       # builds, then opens on http://127.0.0.1:3000
```

| Variable | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Claude key, used for edit plans, thumbnails, copy and ads |
| `STUDIO_DATA_DIR` | Where Studio keeps its files. Default: `./data` |
| `WHISPER_MODEL` | Transcription model. Default: large-v3-turbo, about 1.6 GB, downloaded on first use. On a low-disk machine use `mlx-community/whisper-base-mlx`. |

## Everyday use

```bash
pnpm studio         # builds, then runs the dashboard and the worker
pnpm studio:fast    # same, skipping the build when nothing changed
```

Ctrl+C stops both after the current job finishes. The dashboard binds to `127.0.0.1` only, because it can read any path on the machine.

- **Footage:** paste a file or folder path in the dashboard, or drop files into `data/inbox`.
- **Events:** on the Events page, create an event, add its videos, then make a single edit or an event pack.
- **Music:** paste the path of a track or folder (for example your Artlist downloads) in the Music section, or drop files into `data/music`. Use only licensed tracks.
- **Style presets:** duplicate a built-in preset at `/presets` and change it.
- **Find a page:** press Cmd+K.

## Connecting accounts

Everything is in Settings > Connections. Credentials are stored in the macOS Keychain (service `studio.local`), and Check connection confirms each one works.

- **Google (YouTube, Google Ads):**
  - In Google Cloud, enable YouTube Data API v3, YouTube Analytics API and Google Ads API.
  - Create an OAuth client of type Web application, using the redirect URI shown in Settings.
  - Publish the consent screen to Production. Otherwise refresh tokens expire after 7 days.
  - For real Google Ads accounts, the project needs Explorer access or higher.
  - Paste the client ID and secret, then click Connect.
- **LinkedIn:**
  - Create an app with Share on LinkedIn. Add Community Management to post as a company page.
  - Add the redirect URI.
  - If LinkedIn refuses the http loopback redirect, paste a token from its token generator instead.
- **Meta (Instagram, Facebook ads, WhatsApp):**
  - In Business Settings, create a system user and assign it the Page, Instagram account, ad account and WhatsApp Business account.
  - Generate a token with these permissions: `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement`, `ads_management`, `ads_read`, `business_management`, `whatsapp_business_management`, `whatsapp_business_messaging`.
  - Paste the token with the IDs. Check connection fills in the Instagram ID.
- **Threads:** paste a long-lived Threads token. Studio refreshes it automatically.
- **Cloudflare Workers AI** (AI image edits, about $0.015 each): enter your account ID and an API token with the Workers AI permission.

### Public URL and remote access (optional)

A tunnel gives this Mac a public HTTPS address. Three features need one: Threads posts, single-image Instagram posts and WhatsApp delivery tracking. It also lets you use the dashboard from other devices.

1. Start Studio, then run `pnpm tunnel` in a second terminal. It prints an address like `https://word-word-word.trycloudflare.com`.
2. Put that address in Settings > Public URL.
3. To use the dashboard from other devices, set a dashboard password (at least 12 characters) in the same section.

Through the tunnel, signed media links (`/api/public/`) and webhooks (`/api/webhooks/`) are public. Every other page asks for the dashboard password and keeps you signed in for 30 days. Changing the password signs everyone out. Without a password, the dashboard stays closed to the tunnel. Anyone with the password can do everything you can, including publishing and ad spend.

The quick tunnel gets a new address each time it starts, so update the Public URL (and the WhatsApp webhook) after a restart.

For WhatsApp, set up the webhook in the Meta app:

1. Set the webhook URL to `<public URL>/api/webhooks/whatsapp`, with the verify token from Settings.
2. Subscribe to the `messages` field.
3. Add the app secret in Settings.

## What needs your approval

- **Posts** stay drafts until you click Publish now, or Schedule and confirm. Event packs only propose times, and you approve each post.
- **Ads** are created paused and only spend after you click Start spending.
  - Budgets above the caps in Settings > Limits are refused.
  - Campaigns pause themselves when they reach the total budget or the end date.
- **WhatsApp campaigns** only go to opted-in contacts, and need a confirmed Send or Schedule. A reply like STOP opts the contact out.
- **Everything outward** is listed at `/activity`.

## Storage and backups

Studio's own files live under `STUDIO_DATA_DIR`.

- The dashboard shows free space and how much Studio uses. Clear cache removes only files that are rebuilt on demand.
- Removing a video deletes its proxy, analysis, edits and renders. The original file is never touched.
- Proxy and render jobs wait and retry when less than 2 GB is free.
- If footage or music is on an external drive that isn't connected, the job fails and says so. Connect the drive and retry.
- The worker backs up `studio.db` to `data/backups` once a day and keeps the last 14. To restore one, stop Studio and copy the backup over `data/studio.db`.

To move the data folder to an external SSD:

```bash
# stop Studio first
mkdir -p /Volumes/<ssd>/studio-data
rsync -a data/ /Volumes/<ssd>/studio-data/
echo 'STUDIO_DATA_DIR=/Volumes/<ssd>/studio-data' >> .env.local
pnpm data:relocate ./data        # rewrites stored paths to the new folder
pnpm studio
```

Check that everything works, then delete the old `data/` folder.

## Development

Run the worker and the dashboard in two terminals:

```bash
pnpm worker
pnpm dev
```

Restart the worker after changing worker code.

| Script | What it does |
| --- | --- |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm typecheck` | Generates route types, then runs `tsc` |
| `pnpm lint` | ESLint |
| `pnpm db:generate` | Creates a Drizzle migration from `lib/db-schema.ts` |
| `pnpm render:test <preset> <format>` | Renders the newest analysed clip without calling Claude |
| `./scripts/make-sample-media.sh` | Writes a synthetic 32 s clip and a 120 BPM click track |
| `pnpm luts` | Writes the starter colour grades |

Run `pnpm test`, `pnpm typecheck` and `pnpm lint` before committing.

Migrations only add tables and columns. Rebuilding a table inside the migration transaction would cascade-delete related rows. See `docs/decisions/2026-12-04-events-and-packs.md`.

### Replacing the starter grades

`pnpm luts` writes simple generated `.cube` files. To replace them, drop professional LUTs with the same file names into `data/luts`: `club-neon.cube`, `concert-warm.cube`, `event-clean.cube` and `brand-neutral.cube`.

## Project layout

```
app/        Next.js routes, kept thin; each page renders a feature component
features/   one folder per area (media, events, edit-plan, render, publishing, ads, whatsapp, ...)
            with components/, actions.ts, service.ts and schema.ts
worker/     the job runner, a separate process
components/ shared UI: ui/ primitives, layout/, forms/, common/
config/     presets, export formats, models, routes, limits and other constants
lib/        database, process runner, paths and other infrastructure
python/     transcription and beat detection, called by the worker
tools/      the Swift background-removal tool
drizzle/    SQL migrations
scripts/    studio launcher, sample media, LUTs, data relocation
```

External tools are called with argument arrays through `lib/process.ts`, never through a shell.

## Docs

- `docs/progress.md`: what is done, what was verified, and what is open
- `docs/decisions/`: decision records, such as the local-only stack, approvals and spend caps, and events and packs
- `docs/integrations/`: notes on the platform APIs (Meta, publishing, ads and AI)
