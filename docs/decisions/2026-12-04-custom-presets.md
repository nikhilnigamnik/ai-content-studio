# Custom style presets

Date: 2026-12-04

## Context

The four built-in presets live in `config/presets.ts`. The business needs its own styles (for example a wedding teaser) without code changes.

## Decision

- Custom presets are rows in `style_presets`: label, brief, and a JSON `settings` column with the same fields as a built-in preset. JSON keeps new preset fields from needing a migration each time.
- Built-in presets stay in code and are read-only. To change one, duplicate it.
- Deleting a custom preset archives it (`archived_at`). Edits keep a `preset_id` and are re-rendered from the live preset, so a hard delete would break re-rendering older edits. Archived presets still resolve by id but are hidden from the preset picker and the presets page.
- Editing a preset changes how existing edits that use it look the next time they are rendered. This is intended: tweak a grade or mix, then re-render.
- Custom preset ids are `custom-<uuid>` so they never clash with built-in ids.
- `getPreset` moved from config to `features/presets/service.ts`, since it now reads the database.
- UI form controls use Radix UI primitives (the user's request), styled with Tailwind and wrapped in `components/ui`.
