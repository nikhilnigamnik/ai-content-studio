# Studio

Local AI content studio for one business. Raw event footage goes in; edited videos, thumbnails, posts, ads and WhatsApp campaigns come out. Everything runs on one Mac. It only goes online for Claude and for the platforms you connect.

- Video: import, analysis, Claude edit plans, beat-synced renders with grade, captions and music
- Publishing: Claude-written posts for YouTube, Instagram, LinkedIn and Threads, scheduling, calendar, stats and performance reports
- Thumbnails: Claude picks frames and headlines, your brand template, optional AI enhancement
- Images: background removal and replacement, outfit try-on, plain-language edits, retouch, resize for every platform
- Ads: Claude plans Meta, Google Search or YouTube video campaigns from a goal and budget; you approve; hard caps in code
- WhatsApp: template campaigns to opted-in contacts with number rotation, delays and delivery tracking

Progress and open items: `docs/progress.md`. Platform API notes: `docs/integrations/`.

## How it works

```
import -> ingest (ffprobe) -> proxy (720p + 16 kHz audio) -> analyze (scenes, keyframes, transcript)
create edit -> plan (beats + Claude) -> render (FFmpeg with VideoToolbox)
event pack -> an edit per format -> render -> thumbnails + post copy -> drafts with proposed times
```

Group the clips from one occasion on the Events page. Claude then cuts one edit across all of them, or an event pack makes a finished video, thumbnails and a draft post per platform for a week of posts. Drafts only go out once you approve them.

- `app/` - Next.js dashboard (library, edits with video preview, job status)
- `worker/` - a separate process that runs one job at a time from a SQLite job table
- `features/` - media import, analysis, edit planning, rendering, music, jobs
- `python/` - transcription (mlx-whisper) and beat detection (librosa), called by the worker
- `config/` - presets, export formats, models, paths and other constants

Footage is used in place and never copied. Everything the app creates lives under `STUDIO_DATA_DIR`.

## Requirements

- Apple Silicon Mac, Node 22+, pnpm, [uv](https://docs.astral.sh/uv/), FFmpeg 7 with libass (`brew install ffmpeg`), Xcode command line tools (for `pnpm tools:build`)
- A Claude API key
- Optional: `brew install chromaprint` and an AcoustID key for music identification (the free key is for non-commercial use)

## Setup

```bash
pnpm install
cd python && uv sync && cd ..     # about 1.1 GB of Python packages
cp .env.example .env.local        # then add ANTHROPIC_API_KEY
pnpm luts                         # writes starter colour grades to data/luts
pnpm tools:build                  # compiles the local background-removal tool
```

The first transcription downloads the Whisper model (about 1.6 GB for large-v3-turbo). On a low-disk machine set `WHISPER_MODEL=mlx-community/whisper-base-mlx` in `.env.local`.

## Running

Everyday use, one terminal:

```bash
pnpm studio         # builds, then runs the dashboard (http://127.0.0.1:3000) and the worker
pnpm studio:fast    # same, skipping the build when nothing changed
```

Ctrl+C stops both after the current job. For development, run `pnpm worker` and `pnpm dev` in two terminals.

The dashboard binds to `127.0.0.1` only, because it can read any path on the machine.

- Footage: paste a file or folder path in the dashboard, or drop files into `data/inbox`.
- Music: paste a track or folder path in the Music section (for example your Artlist downloads), or drop files into `data/music`. Use only licensed tracks.
- Style presets: duplicate a built-in preset at `/presets` and change pacing, grade, captions and mix.

## Storage

Footage and music are used where they are and never copied. Studio's own files (proxies, analysis, renders, cache) live under `STUDIO_DATA_DIR`, which is `./data` by default.

- The dashboard shows free space and what Studio uses. Clear cache removes only files that are rebuilt on demand.
- Removing a video deletes its proxy, analysis, edits and renders, never the original file.
- Proxy and render jobs wait and retry when less than 2 GB is free.
- If footage or music is on an external drive that is not connected, the job fails with a message saying so. Connect the drive and retry.

Moving the data folder to an external SSD:

```bash
# stop Studio first
mkdir -p /Volumes/<ssd>/studio-data
rsync -a data/ /Volumes/<ssd>/studio-data/
echo 'STUDIO_DATA_DIR=/Volumes/<ssd>/studio-data' >> .env.local
pnpm data:relocate ./data        # rewrites stored paths to the new folder
pnpm studio
```

Check it works, then delete the old `data/` folder.

## Connecting accounts

Everything is in Settings > Connections. Credentials go into the macOS Keychain (service `studio.local`). Check connection confirms each one works.

- **Google (YouTube, Google Ads):** in Google Cloud, enable YouTube Data API v3, YouTube Analytics API and Google Ads API. Create an OAuth client of type Web application with the redirect URI shown in Settings. Publish the consent screen to Production, or refresh tokens expire after 7 days. Google Ads needs the project at Explorer access or above for real accounts. Paste the client ID and secret, then Connect.
- **LinkedIn:** create an app with Share on LinkedIn (plus Community Management to post as a company page) and add the redirect URI. If LinkedIn refuses the http loopback redirect, paste a token from its token generator instead.
- **Meta (Instagram, Facebook ads, WhatsApp):** in Business Settings create a system user, assign it the Page, Instagram account, ad account and WhatsApp Business account, and generate a token with: `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement`, `ads_management`, `ads_read`, `business_management`, `whatsapp_business_management`, `whatsapp_business_messaging`. Paste it with the IDs. Check connection fills in the Instagram ID.
- **Threads:** paste a long-lived Threads token. Studio refreshes it automatically.
- **Cloudflare Workers AI** (AI image edits, about $0.015 each): account ID and an API token with Workers AI permission.

### Public URL (optional)

Threads posts, Instagram single images and WhatsApp delivery tracking need the internet to reach this Mac. Run a Cloudflare Tunnel to `http://127.0.0.1:3000` and put its HTTPS URL in Settings > Public URL. Studio only answers `/api/public/` (signed, expiring media links) and `/api/webhooks/` through the tunnel; the dashboard returns 404.

For WhatsApp, set the webhook in the Meta app to `<public URL>/api/webhooks/whatsapp` with the verify token from Settings, subscribe the `messages` field, and add the app secret in Settings.

### What needs your approval

- Posts are drafts until you click Publish now or Schedule and confirm.
- Ads are created paused and only spend after Start spending. Budgets above the caps in Settings > Limits are refused; campaigns pause themselves at the total budget or end date.
- WhatsApp campaigns only include opted-in contacts and need a confirmed Send or Schedule. Replies like STOP opt the contact out.
- Everything outward is listed at `/activity`.

## Backups

The worker backs up `studio.db` once a day to `data/backups` and keeps the last 14. To restore, stop Studio and copy a backup over `data/studio.db`.

## Testing

```bash
pnpm test                          # unit tests
pnpm typecheck && pnpm lint
./scripts/make-sample-media.sh     # synthetic 32 s clip and a 120 BPM click track
pnpm render:test club-recap reels  # render the newest analysed clip without calling Claude
```

## Replacing the starter grades

`pnpm luts` writes simple generated `.cube` files. Drop professional LUTs with the same file names into `data/luts` to replace them (`club-neon.cube`, `concert-warm.cube`, `event-clean.cube`, `brand-neutral.cube`).
