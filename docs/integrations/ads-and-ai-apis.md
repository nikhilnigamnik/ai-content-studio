# Google Ads, Workers AI, Apple Vision and AcoustID notes (checked 2026-12-04)

## Google Ads API (REST)
- Base `https://googleads.googleapis.com/v26`. Developer tokens were sunset on 2026-09-09: send none. Access level (Test, Explorer, Basic, Standard) belongs to the Google Cloud project that owns the OAuth client. Test can only reach test accounts. Explorer allows production accounts with 2,880 ops/day.
- Headers: `Authorization: Bearer`, scope `https://www.googleapis.com/auth/adwords`, plus `login-customer-id` when going through a manager account. Customer IDs have no hyphens.
- Reporting: `POST /customers/{cid}/googleAds:search` with `{query}` (GAQL). int64 values come back as strings; costs are in micros.
- Updates: `campaigns:mutate`, `adGroupAds:mutate` and `campaignBudgets:mutate` with `{operations:[{update:{resourceName,...},updateMask:"status"}]}`.
- Campaign dates are `startDateTime` / `endDateTime` as `yyyy-MM-dd HH:mm:ss` in the account's time zone. Studio always sends the end date and sends a start date only when it is in the future.
- YouTube video ads use Demand Gen (`features/ads/google-video-ads.ts`). One `POST /customers/{cid}/googleAds:mutate` with temporary IDs creates, in order:
  - a budget (`explicitlyShared:false`; Demand Gen cannot share budgets)
  - a campaign (`advertisingChannelType:DEMAND_GEN`, no sub type, `status:PAUSED`, `containsEuPoliticalAdvertising`)
  - an ad group with no `type` and `demandGenAdGroupSettings.channelControls.selectedChannels` (YouTube In-feed, In-stream and Shorts on; Gmail, Discover, Display off)
  - location targeting as ad group criteria: Demand Gen sets locations on the ad group
  - `youtubeVideoAsset.youtubeVideoId` (the edit must be published to YouTube first) and a logo `imageAsset.data` (base64)
  - an adGroupAd with `demandGenVideoResponsiveAd` (`videos`, `logoImages`, `headlines`, `longHeadlines`, `descriptions`, `businessName`; `finalUrls` on the ad)
- Demand Gen limits: logo 1:1, at least 144 px, JPG or PNG, under 150 KB; video at least 5 s (under 10 s cannot run In-stream). Text limits used (unconfirmed, not on the pages we could read): headline 40, long headline 90, description 90, business name 25 characters, up to 5 of each.
- Unconfirmed: Studio bids with `targetSpend` (Maximize clicks) because Target CPA and Maximize conversions need conversion tracking. The Demand Gen page lists Maximize clicks but its samples use `targetCpa`. If Google rejects it, switch to `maximizeConversions` after setting up conversion goals.
- Search campaigns: a responsive search ad (3-15 headlines of up to 30 chars, 2-4 descriptions of up to 90 chars) and phrase-match keywords.

## Cloudflare Workers AI
- `POST https://api.cloudflare.com/client/v4/accounts/{id}/ai/run/{model}`. The token needs Workers AI Read and Edit.
- FLUX.2 models are `@cf/black-forest-labs/flux-2-klein-9b`, `flux-2-klein-4b` and `flux-2-dev`.
- The request is always multipart: `prompt`, `width`, `height` (256-1920), optional `steps` (dev only), and `input_image_0`..`3` (each under 512x512).
  - Refer to the images in the prompt as "image 0", "image 1" and so on.
  - Do not set Content-Type yourself.
- The response is `{result:{image:<base64>}}`.
- Prices: klein-4b is about $0.001 per 1 MP image, klein-9b about $0.015, dev about $0.04.
- No native background-removal or upscale model; SD inpainting was removed on 2026-11-20.

## Apple Vision (local, free)
- `VNGenerateForegroundInstanceMaskRequest` and `generateMaskedImage(ofInstances:from:croppedToInstancesExtent:)` produce a transparent PNG.
- Compile the CLI with `swiftc -O tools/vision/remove-bg.swift -o bin/remove-bg`. It needs no entitlements.

## AcoustID
- `POST https://api.acoustid.org/v2/lookup` with `client`, `duration` (integer), `fingerprint` and `meta=recordings`. About 3 requests/s.
- The free application key is for non-commercial use only. From 2027-01-01 a user key is also needed (`Acoustid-User-Key` header).
