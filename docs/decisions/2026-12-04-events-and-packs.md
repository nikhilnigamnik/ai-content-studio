# Events (multi-clip edits) and event packs

Date: 2026-12-04

## Context

Real events are filmed as many short clips, often on several phones, but an edit could only be cut from one video. Turning an event into posts also took many separate steps per format: edit, final render, thumbnails, post copy, scheduling.

## Decision

- **Events.** A new `events` table groups library videos (`media_assets.event_id`, one event per video). Clips are ordered by `media_assets.recorded_at`, read at import from the file's metadata (`com.apple.quicktime.creationdate`, which phones write with the local offset, then `creation_time`), falling back to the file's modified time. Dates before 2000 are treated as an unset camera clock. Videos imported before this change have no recording time and sort by import time.
- **Edits from many clips.** An event edit has `edits.event_id` set, and every clip in its plan carries the `assetId` of its video. `edits.asset_id` stays required and points at the clip the edit opens with, so existing code that reads one video per edit (ad creative picker, ad planner) keeps working. We did not make `asset_id` nullable: SQLite needs a table rebuild for that, and Drizzle's migrator runs inside a transaction where `PRAGMA foreign_keys=OFF` has no effect, so dropping `edits` would have cascaded into thumbnails and unlinked posts.
- **Planning.** Claude gets every analysed clip in recording order (scenes, transcript, recording time) and a shared budget of 60 keyframes and 40,000 transcript characters, spread evenly across clips. Each shot names its clip with `sourceIndex`; code drops shots that name a clip that does not exist and checks for overlap only between shots from the same clip. Events hold at most 40 videos.
- **Rendering.** Each shot is already its own FFmpeg input, so it now reads its own file (proxy for previews, original for final). A clip without sound gets silence of its length (`anullsrc`) so the joined audio stays in sync. Captions read each shot's words from its own video's transcript.
- **Not matched by sound.** We order clips by recording time only. Syncing overlapping clips by their audio (multi-camera alignment) is not built; Claude picks distinct moments instead and is told not to put two near-identical shots of one moment back to back.
- **Removing videos.** Removing a video from an event keeps it in the library, and edits already cut from it keep rendering. Deleting a video from the library deletes the event edits that use it; the others get a new opening clip. Deleting an event deletes its edits but not its videos.
- **Event packs.** `event_packs` stores the choices (style, music, formats, first post day, notes). Making a pack creates one final-quality event edit per format. When a pack edit finishes rendering, a `packStep` job makes thumbnails (if none) and a draft post for that format's platform: Reels to Instagram, Shorts and 16:9 to YouTube, 4:5 to LinkedIn (`config/events.ts`). Drafts get the first thumbnail Claude chose and a proposed time: one post a day at 18:30 local, starting on the chosen day, in the order Reels, Shorts, LinkedIn, YouTube. The step is safe to repeat: a re-render keeps the thumbnails and posts already made.
- **Nothing posts on its own.** A proposed time is stored on the draft (`posts.scheduled_at` with status `draft`). The publish job only runs for `scheduled` posts, so a draft goes out only after the user presses Schedule (the time is pre-filled) or Publish now. The calendar marks drafts as proposed.
- **Deleting an edit** now also deletes its unsent drafts (status draft or failed), which would otherwise be left with no video. Published and scheduled posts are kept.

## Consequences

- Migration `0009_events`. Drizzle generated the added foreign key columns without their `ON DELETE` rules; they were added by hand (cascade for `edits.event_id`, set null for the others).
- A pack of four formats costs four Opus edit plans plus Sonnet calls for thumbnails and copy (about 12 Claude calls), and four final renders from the original footage.
- Posting time and order are defaults in `config/events.ts`; change them there.
