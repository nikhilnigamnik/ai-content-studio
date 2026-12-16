# Progress

## Phase 1: video pipeline (in progress, branch `feat/phase-1-foundation`)

Done:
- Next.js 16.5 dashboard: import by path or inbox, library, new edit form, edit list with video preview, job list with auto refresh
- SQLite schema and migrations, job queue with retries, crash recovery and permanent failures
- Ingest (ffprobe), 720p proxy plus 16 kHz analysis audio (VideoToolbox)
- Scene detection (FFmpeg scene score), keyframes, transcription with word timestamps (mlx-whisper)
- Music library scan and beat detection (librosa)
- Claude edit plan with structured output, then beat snapping and clamping in code
- Render: per-format crop around a focus point, hard cuts or crossfades, LUT grade, pop / karaoke / clean captions, hook text, music and original audio mix
- 4 presets (Club Recap, Concert, Event Highlights, Brand Promo) and 4 export formats (Reels, Shorts, YouTube, LinkedIn)
- Starter LUTs, synthetic sample media script, render test without Claude
- Edit review page: shot list with frames, nudge start and length, crop focus, reorder, remove, hook text, save and re-render without Claude; regenerate with new notes as a new version; render final quality from the original footage; delete an edit and its video
- Renders write to a temporary file and only replace the video on success
- Custom style presets at `/presets`: create, duplicate (built-ins too), edit and delete your own pacing, brief, transition, grade, captions and audio mix. Built-ins stay read-only in code
- Music library: import tracks or folders by path (no copying), beat detection as a background job, preview player, remove
- Storage: free space and usage panel, clear cache, remove a video with everything made from it, retry a failed video, disk-space guard before proxy and render jobs, clear error when a source file or drive is missing
- `pnpm studio` runs the dashboard and worker together after a build
- Form controls use Radix UI (Select, Slider, Dialog, AlertDialog, Label) wrapped in `components/ui` and `components/common`
- Light theme with a floating page panel, icon sidebar, one blue accent and tinted status badges (`docs/decisions/2026-12-04-ui-system.md`)
- Cmd+K page switcher, skeleton loading states, library overview tiles, labelled new-edit form, icon actions with tooltips on shot rows, floating save bar in the shot editor, switches for on/off settings, activity grouped by day

Verified:
- Unit tests for plan normalisation, captions and the FFmpeg command builder
- End-to-end on a synthetic 32 s clip: import, analysis (4 scenes, transcript), renders for 3 presets in 2 formats, viewed in the dashboard
- Missing API key fails the plan job at once with a clear message
- Edit review in the browser: removed a shot and added a hook, re-rendered (13 s to 11 s); final render is 1080x1920 at about 12 Mbit/s from the 1080p original; delete removes the row, video and work files
- 4K stress test (synthetic 3 min HEVC 10-bit clip with speech, imported by path): proxy 21 s, analysis 16 s (18 scenes, 67-word transcript), Claude plan 16 s, final 1080x1920 render from the 4K source 14 s. Peak memory about 1.1 GB for FFmpeg, 0.7 GB for everything else. Music import by path found 129 BPM on a 128 BPM track
- Moving the source away and re-rendering fails at once with "File not found ... connect the drive and retry", and the last good video stays visible
- Removing a video in the browser deletes its rows, proxy, analysis, edits and renders; the original file is untouched
- Custom presets in the browser: duplicated Club Recap into a crossfade preset, edited it, rendered with it through the worker (Reels and Shorts), then deleted it; its edits still show the preset name and the picker no longer offers it
- Real Claude edit plans on the sample clip (Event Highlights, Reels): opens on speech, cuts on sentence boundaries, drops weak footage instead of padding. Fixed after the first run: spare shots were played at the end, and beat snapping could stretch a shot into footage another shot uses

Not yet verified:
- Real camera footage (variable frame rate phone clips, multi-hour files, many clips at once)
- Whisper large-v3-turbo (tested with whisper-base to save disk)

Waiting on the user for phase 1:
- Licensed music tracks (Artlist) to import
- Real event footage to test with
- External SSD, then move `STUDIO_DATA_DIR` to it (steps in the README)

## Phases 2-5: platform modules (branch `feat/platform-modules`)

Done:
- Settings: brand voice, brand kit, connections, ad and WhatsApp limits; credentials in the macOS Keychain; audit log at `/activity`
- Connections: Google and LinkedIn OAuth on loopback, pasted tokens for LinkedIn, Meta, Threads and Cloudflare, Check and Disconnect buttons, `proxy.ts` tunnel guard
- Content insights per video (Claude) and music identification (Chromaprint + AcoustID)
- Publishing to YouTube, Instagram (Reels by resumable upload, images by public URL), LinkedIn and Threads; Claude writes per-platform SEO/AEO titles, captions and hashtags in the brand voice; edit, publish now or schedule with confirmation; queue, failures, drafts, history at `/publish`; month calendar at `/publish/calendar`
- Stats refresh every 6 hours and a Claude performance report
- Thumbnails: Claude frame choice and headlines, brand template with logo, AI enhancement, editable headline
- Image editor at `/images`: import file or folder, background removal (local), colour, image or AI scene backgrounds, outfit try-on, plain-language edits, retouch, enlarge, auto pop, undo, export in 5 social formats, on-demand Claude analysis (summary, mood, subjects, best platforms, checks before posting) that also feeds post copy and ad plans
- Ads at `/ads`: brief to Claude plan (objective, budget split, targeting, copy, risks), caps enforced in code, approve creates the campaign paused on Meta, Google Search or YouTube (Google Demand Gen, using the edit's YouTube upload), start and pause, stats, spend alerts, auto-pause at the cap or end date, Claude recommendations with optional auto-apply
- WhatsApp at `/whatsapp`: CSV contacts with consent, segments by tag, template and number sync, personalised template variables, header images, number rotation, random delays, scheduling, pause and resume, signed webhook for delivered/read/failed and replies, STOP opt-out
- Worker: recurring scheduler (stats, ad sync, daily maintenance), daily SQLite backups (14 kept), Threads token refresh
- Events (`docs/decisions/2026-12-04-events-and-packs.md`): group the clips from one occasion at `/events`, ordered by recording time from the file metadata; Claude plans one edit across all of them and the render cuts between files (silent clips padded with silence, captions per clip); event pack: one button makes a final edit per format, thumbnails, Claude post copy and a draft per platform with a proposed posting week, nothing posted until approved
- Scope gaps closed (`docs/decisions/2026-12-04-scope-completion.md`): Claude picks each cut or crossfade, the grade and the caption style, all editable in the shot editor; progress bars for proxy and render jobs; pause and resume for the job queue; resumable drag-and-drop upload with a disk-space check; "Let Claude choose" ad creative; Meta ad set results and budget rebalancing recommendations; WhatsApp per-number daily limits from the messaging tier; Usage and costs page; rate limits on the tunnel endpoints

Verified:
- 101 tests, including platform API calls replayed through a fake fetch (YouTube, Instagram, LinkedIn and Threads publishing; Meta, Google Search and Demand Gen campaign creation; WhatsApp sending, throttling and token errors), budget caps, units, CSV and phone parsing, webhook signatures, signed media links, LinkedIn escaping, thumbnail template, FLUX sizing, image analysis requests), typecheck, lint, production build
- Image analysis end to end through the worker with a real Claude call (13.5 s)
- In the browser and worker: settings connection panels and the OAuth error path; image import, auto pop edit through the worker, portrait export (1080x1350); thumbnails on a final edit (3 options in 14 s, real Claude call); Claude drafts for YouTube and LinkedIn within limits; publish confirmation dialog; publish, ads, calendar and WhatsApp pages with no console errors

- Scope gaps, live in the running app: chunked upload of a 20 MB and an 880 MB 4K clip with a pause and resume (checksum identical), cross-site and non-video uploads refused, proxy progress 2% to 98% on the 4K clip, queue pause and resume from the dashboard, a mixed cut and crossfade re-render (22.5 s plan, 22.53 s output, progress shown), tunnel requests limited after 120 a minute with Retry-After, real Claude calls priced on the Usage page. 122 tests, typecheck, lint, production build
- Fixed during that check: xfade after a concat failed on mismatched time bases; removing an uploaded video let the inbox scan import it again

- Events, live in the running app with real Claude calls: three clips (one silent, one portrait) imported with recording times; an event pack for Reels and LinkedIn planned shots from all three clips with cuts and crossfades, rendered at 1080x1920 and 1080x1350 with sound and captions on the right shots (13.03 s output for a 13.026 s plan), made 3 thumbnails each and drafts proposed for 18:30 on consecutive days; removing a shot and re-rendering gave 9.03 s and no duplicate drafts; removing a clip from the library removed only the edit that used it. 137 tests, typecheck, lint, production build
- Fixed during that check: deleting an edit left its unsent drafts behind with no video
- Jobs that fail because a setting, credential or published post is missing now fail at once instead of retrying 3 times (`PermanentJobError`)
- Remote access (`docs/decisions/2026-12-16-remote-access.md`): `pnpm tunnel` runs a Cloudflare quick tunnel; through it the whole dashboard needs a shared password set in Settings (Keychain), with a 30-day signed session cookie, Server Actions refused without a session and password attempts rate limited. Verified with tunnel-style requests against a production build; the quick tunnel itself could not be tested end to end because trycloudflare.com did not publish new addresses that day (NXDOMAIN, error 1016)

Not yet verified (needs real accounts or footage):
- Events with real phone footage: many clips, variable frame rates, mixed rotations, long files
- "Let Claude choose" with two or more creatives, Meta ad set insights and rebalancing, WhatsApp tier limits against a synced number
- Any real post, ad or WhatsApp message. Every platform client follows the official docs (see `docs/integrations/`) but has only been exercised against its error paths
- FLUX edits (needs a Cloudflare token), background removal on a real photo (test footage has no subject)
- YouTube video ads: the `targetSpend` (Maximize clicks) bid strategy and the Demand Gen text limits are not confirmed by Google's docs; test with a small budget first

Waiting on the user:
- Google Cloud OAuth client (Web) with YouTube Data, YouTube Analytics and Google Ads APIs, consent screen in Production, Ads access level Explorer or above
- LinkedIn app with Share on LinkedIn (and Community Management for a page)
- Meta system user token with the permissions in the README, plus Page, Instagram, ad account and WhatsApp IDs and the app secret
- Threads long-lived token, Cloudflare account ID and Workers AI token
- A Cloudflare Tunnel hostname for Threads media and WhatsApp webhooks
- Brand kit (logo PNG, colours, font) and brand voice
