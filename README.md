# Studio

Local AI video editing for one business. Raw event footage goes in, edited social videos come out. Everything runs on one Mac; only the Claude API is called over the internet.

Phase 1 (this code): import, analysis, Claude edit plan, beat-synced render with grade, captions and music. Publishing, thumbnails, image editing, ads and WhatsApp come later (see `docs/progress.md`).

## How it works

```
import -> ingest (ffprobe) -> proxy (720p + 16 kHz audio) -> analyze (scenes, keyframes, transcript)
create edit -> plan (beats + Claude) -> render (FFmpeg with VideoToolbox)
```

- `app/` - Next.js dashboard (library, edits with video preview, job status)
- `worker/` - a separate process that runs one job at a time from a SQLite job table
- `features/` - media import, analysis, edit planning, rendering, music, jobs
- `python/` - transcription (mlx-whisper) and beat detection (librosa), called by the worker
- `config/` - presets, export formats, models, paths and other constants

Footage is used in place and never copied. Everything the app creates lives under `STUDIO_DATA_DIR`.

## Requirements

- Apple Silicon Mac, Node 22+, pnpm, [uv](https://docs.astral.sh/uv/), FFmpeg 7 with libass (`brew install ffmpeg`)
- A Claude API key for edit plans

## Setup

```bash
pnpm install
cd python && uv sync && cd ..     # about 1.1 GB of Python packages
cp .env.example .env.local        # then add ANTHROPIC_API_KEY
pnpm luts                         # writes starter colour grades to data/luts
```

The first transcription downloads the Whisper model (about 1.6 GB for large-v3-turbo). On a low-disk machine set `WHISPER_MODEL=mlx-community/whisper-base-mlx` in `.env.local`.

## Running

Two terminals:

```bash
pnpm worker     # processing
pnpm dev        # dashboard on http://127.0.0.1:3000
```

Both bind to `127.0.0.1` only, because the dashboard can read any path on the machine.

Add footage by pasting a file or folder path in the dashboard, or by dropping files into `data/inbox`. Add music to `data/music`.

## Testing

```bash
pnpm test                          # unit tests
pnpm typecheck && pnpm lint
./scripts/make-sample-media.sh     # synthetic 32 s clip and a 120 BPM click track
pnpm render:test club-recap reels  # render the newest analysed clip without calling Claude
```

## Replacing the starter grades

`pnpm luts` writes simple generated `.cube` files. Drop professional LUTs with the same file names into `data/luts` to replace them (`club-neon.cube`, `concert-warm.cube`, `event-clean.cube`, `brand-neutral.cube`).
