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

## Later phases

2. Publishing: captions, titles and tags, thumbnails, posting and scheduling (YouTube, Instagram, LinkedIn, Threads)
3. Image editor
4. Ad manager (Meta first, human approval and hard caps)
5. WhatsApp sender (official Cloud API, opt-in contacts only)

Start the platform approvals now: Meta business verification and app review, Google API audit and YouTube quota, Google Ads developer token.
