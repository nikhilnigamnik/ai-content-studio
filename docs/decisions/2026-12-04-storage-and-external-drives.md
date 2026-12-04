# Storage and external drives

Date: 2026-12-04

## Context

The Mac has an 8 GB RAM, 228 GB disk with about 5 GB free. Footage and music will live on an external SSD that is not always connected.

## Decision

- Footage and music are referenced by path and never copied. Removing a video or track from Studio never touches the original file.
- Jobs check that source files exist first and fail with "connect the drive and retry" instead of an FFmpeg error.
- Proxy and render jobs need 2 GB free (`config/storage.ts`). Below that they fail with a retryable error, so a few minutes after space is freed they continue on their own.
- `data/work` holds only rebuildable files (frame thumbnails, captions, scratch audio) and can be cleared when no jobs are queued.
- The database stores absolute paths. Moving `STUDIO_DATA_DIR` is done with `pnpm data:relocate <old dir>`, which rewrites paths inside the old folder, including keyframe paths in the analysis JSON. Switching to relative paths was considered, but it would touch every handler for a one-time move.
