# Scope completion: edit look, job progress, uploads, ad and WhatsApp limits, usage, rate limits

Date: 2026-12-04

## Context

A check against the scope document (AI Content Creation & Marketing Platform, Times Developers) found these gaps in the local build: Claude did not choose transitions, colour grade or caption style (only the preset did); long jobs showed no progress and the queue could not be paused; footage could only be added by path or inbox, not uploaded from the browser; ads needed the creative picked by hand and the optimiser only worked at campaign level; WhatsApp sending ignored Meta's per-number messaging tiers; there was no view of usage or costs; and the tunnel endpoints had no rate limit.

Still out of scope by earlier decision (single business, local only): SaaS billing, payments, SMS OTP, teams and roles, an admin panel and cloud hosting.

## Decision

- **Edit look.** The plan schema asks Claude for a transition into each shot (cut or crossfade), a grade (one of the `.cube` files in the LUT folder, or none) and a caption style. Code still decides everything that can break: an unknown grade falls back to the preset's, the first shot is always a cut, and the crossfade length comes from the preset (default 0.3 s for cut-only presets). Older plans without these fields use the preset as before. The shot editor lets the user change all three before re-rendering.
- **Mixed transitions in FFmpeg.** Clips are joined one by one: `concat` for a cut, `xfade` at the next clip's timeline slot for a crossfade, so captions and music stay in sync. Every clip is set to the `AVTB` time base, because `xfade` refuses a `concat` output otherwise (found in testing).
- **Job progress.** Jobs have a nullable `progress` column. The worker runs each handler inside an `AsyncLocalStorage` context, and FFmpeg's `-progress pipe:1` output (`out_time_us`) is turned into a fraction for proxy and render jobs. Writes are throttled to one per second and at least 1%.
- **Queue pause.** A `queue.isPaused` setting. The worker checks it before claiming a job, so the running job finishes and nothing new starts. Pausing and resuming are recorded in the audit log.
- **Browser upload.** `POST /api/uploads` starts or resumes an upload, and `PUT /api/uploads/:id?offset=` appends 8 MB chunks (under the 10 MB body that `proxy.ts` buffers). The upload id is a hash of name, size and modified time, so picking the same file again resumes it. The server checks free disk space before every chunk (2 GB must stay free) and refuses non-video names. Finished files move to `data/uploaded`, which the inbox scan does not read, and are imported at once. Removing such a video deletes that copy, since Studio made it; files imported by path or put in the inbox are never deleted. Unfinished uploads older than a week are removed by the daily maintenance job. The routes refuse cross-site browser requests (`Sec-Fetch-Site`) and, like the rest of the dashboard, are unreachable through the tunnel.
- **Ad creative.** The brief form offers "Let Claude choose" when there are at least two final edits or images. Claude sees up to eight candidates (description plus a preview frame) and picks one when the plan job runs; YouTube only considers edits already on YouTube. The choice is audited.
- **Ad set optimisation (Meta).** Sync fetches ad set insights. Claude may now recommend `rebalance_ad_sets`: a share per ad set, 0 to pause one. Code drops a split for the wrong number of ad sets or one that pauses everything, and normalises the rest. It goes through the existing recommendation flow, so it waits for the user's Apply unless auto-optimise is on, and it never changes the daily total.
- **WhatsApp tiers.** Each number's tier (`TIER_250`, `TIER_2K` ... `TIER_UNLIMITED`, 250 if unknown) caps unique recipients per rolling 24 hours at 90% of the tier, counted from Studio's own sent messages. Sending rotates across numbers with room left. When all are full the campaign waits for the earliest reset and says so on its page. Quality rating, tier and use in the last 24 hours show in the Account tab.
- **Usage.** A `usage_events` table records every Claude call (feature label, the model that answered, tokens) and every FLUX image (megapixels), with the estimated cost at the prices in `config/usage.ts` (checked 2026-12-04). The Usage page adds WhatsApp messages and render time from existing tables. Costs are labelled estimates; invoices are the real numbers.
- **Rate limits.** `proxy.ts` limits tunnel requests per client address (`cf-connecting-ip`): 120 a minute for public media and 1,200 a minute for webhooks, which receive bursts of WhatsApp receipts. An in-memory fixed window is enough for one local process.

## Consequences

- Two migrations: `0007_job_progress` (jobs.progress) and `0008_usage_events`.
- Prices change: update `config/usage.ts`. Past rows keep the cost they were recorded with.
- Meta's messaging limit now applies per business portfolio rather than per number. Studio still counts per number, which can over-estimate the room left when several numbers share a portfolio; the 10% margin and Meta's own throttling (error 130429, which backs off) cover the gap.
- Rebalancing only exists for Meta. Google campaigns keep one budget.
