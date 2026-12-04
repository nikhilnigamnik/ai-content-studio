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

## Testing

```bash
pnpm test                          # unit tests
pnpm typecheck && pnpm lint
./scripts/make-sample-media.sh     # synthetic 32 s clip and a 120 BPM click track
pnpm render:test club-recap reels  # render the newest analysed clip without calling Claude
```

## Replacing the starter grades

`pnpm luts` writes simple generated `.cube` files. Drop professional LUTs with the same file names into `data/luts` to replace them (`club-neon.cube`, `concert-warm.cube`, `event-clean.cube`, `brand-neutral.cube`).
