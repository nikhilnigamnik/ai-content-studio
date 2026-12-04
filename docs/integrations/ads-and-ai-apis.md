# Google Ads, Workers AI, Apple Vision and AcoustID notes (checked 2026-12-04)

## Google Ads API (REST)
- Base `https://googleads.googleapis.com/v26`. Developer tokens were sunset on 2026-09-09: send none. Access level (Test, Explorer, Basic, Standard) belongs to the Google Cloud project that owns the OAuth client. Test can only reach test accounts. Explorer allows production accounts with 2,880 ops/day.
- Headers: `Authorization: Bearer`, scope `https://www.googleapis.com/auth/adwords`, plus `login-customer-id` when going through a manager account. Customer IDs have no hyphens.
- Reporting: `POST /customers/{cid}/googleAds:search` with `{query}` (GAQL). int64 values come back as strings; costs are in micros.
- Updates: `campaigns:mutate`, `adGroupAds:mutate` and `campaignBudgets:mutate` with `{operations:[{update:{resourceName,...},updateMask:"status"}]}`.
- YouTube video ads use Demand Gen. One `POST /customers/{cid}/googleAds:mutate` with temporary IDs creates, in order:
  - a budget (`explicitlyShared:false`)
  - a campaign (`advertisingChannelType:DEMAND_GEN`, `status:PAUSED`, `targetCpa` or `maximizeConversions`, `containsEuPoliticalAdvertising:"DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING"`)
  - an ad group with `demandGenAdGroupSettings.channelControls`
  - `youtubeVideoAsset` and logo `imageAsset` (1:1, at least 128 px, base64)
  - an adGroupAd with `demandGenVideoResponsiveAd` (`businessName`, `videos`, `logoImages`, `headlines`, `longHeadlines`, `descriptions`, `finalUrls`)
- Fallback: a Search campaign with a responsive search ad (3-15 headlines of up to 30 chars, 2-4 descriptions of up to 90 chars).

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
