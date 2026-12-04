<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Studio project notes

- Local-only app for one business on an 8 GB M2 Mac. Read `docs/progress.md` and `docs/decisions/` first.
- Two processes share `data/studio.db`: the Next.js app and `pnpm worker`. Jobs run one at a time on purpose.
- External tools are called through `lib/process.ts` with argument arrays, never a shell.
- FFmpeg filtergraph file references (LUT, ASS) are relative to the job's work directory to avoid escaping.
- Checks before finishing: `pnpm test`, `pnpm typecheck`, `pnpm lint`.
