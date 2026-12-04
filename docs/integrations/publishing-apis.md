# Publishing API notes (checked against official docs 2026-12-04)

Re-check these before relying on them; platform rules change often.

## YouTube Data API v3
- OAuth: Web application client with redirect `http://127.0.0.1:3000/api/oauth/google/callback` (localhost IPs are exempt from the HTTPS rule). Use PKCE, `access_type=offline`, `prompt=consent`.
- Token endpoint `https://oauth2.googleapis.com/token`. In "Testing" publishing status refresh tokens expire after 7 days: publish the consent screen to Production.
- Scopes: `youtube.upload`, `youtube.readonly`, `yt-analytics.readonly`, `adwords` (Google Ads).
- Upload: `POST https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status` with `X-Upload-Content-Length`, `X-Upload-Content-Type`, JSON metadata. Then `PUT` the bytes to the `Location` URL.
  - Title 100 chars (no `<` `>`), description 5,000, tags 500 chars total.
  - `privacyStatus` defaults to public. `publishAt` only with `private`.
  - Set `selfDeclaredMadeForKids` and `paidProductPlacementDetails.hasPaidProductPlacement` explicitly.
  - Shorts: vertical or square, up to 3 minutes. There is no API flag.
- Thumbnail: `POST https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=` with JPEG/PNG bytes, max 50 MiB, costs 50 units. Shorts only after processing succeeds.
- Stats: `GET https://youtube.googleapis.com/youtube/v3/videos?part=statistics,status,processingDetails&id=`
- Analytics: `GET https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&metrics=views,likes,comments,shares,averageViewDuration&dimensions=video&filters=video==ID`
- Quota: 100 uploads per day (own bucket). 10,000 units for everything else. The private lock for unverified projects was removed 2026-11-02.

## LinkedIn
- OAuth: authorize at `https://www.linkedin.com/oauth/v2/authorization`, token at `https://www.linkedin.com/oauth/v2/accessToken`. Scopes `openid profile w_member_social` (plus `w_organization_social r_organization_social` for a page).
- Tokens last 60 days. Refresh tokens are only for approved partners. The docs ask for HTTPS redirects, so Studio also accepts a token pasted from the LinkedIn token generator.
- Member URN: `urn:li:person:{sub}` from `GET https://api.linkedin.com/v2/userinfo`.
- Headers: `Linkedin-Version: 202611`, `X-Restli-Protocol-Version: 2.0.0`.
- Video:
  - `POST /rest/videos?action=initializeUpload` with `{initializeUploadRequest:{owner,fileSizeBytes,uploadCaptions:false,uploadThumbnail:true}}`.
  - PUT each part from `uploadInstructions` and keep each ETag in order.
  - `POST /rest/videos?action=finalizeUpload` with `{finalizeUploadRequest:{video,uploadToken,uploadedPartIds}}`.
  - Poll `GET /rest/videos/{urn}` until status is `AVAILABLE`.
- Image: `POST /rest/images?action=initializeUpload`, then PUT the bytes.
- Post: `POST /rest/posts` with `{author, commentary, visibility:"PUBLIC", distribution:{feedDistribution:"MAIN_FEED",targetEntities:[],thirdPartyDistributionChannels:[]}, content:{media:{id,title}}, lifecycleState:"PUBLISHED", isReshareDisabledByAuthor:false}`.
  - The post URN comes back in the `x-restli-id` header.
  - Escape these characters in commentary: ``| { } @ [ ] ( ) < > # \ * _ ~``.
- Stats:
  - Organisation: `organizationalEntityShareStatistics`.
  - Member: `memberCreatorPostAnalytics` (needs `r_member_postAnalytics`).

## Threads
- Host `https://graph.threads.com/v1.0`.
- Long-lived tokens last 60 days. Refresh with `GET /refresh_access_token?grant_type=th_refresh_token&access_token=` (the token must be over 24h old).
- Post:
  - `POST /{user-id}/threads` with `media_type=VIDEO|IMAGE|TEXT`, `video_url`/`image_url` (must be public HTTPS), and `text` (up to 500 chars).
  - Poll `GET /{container}?fields=status,error_message` until `FINISHED`.
  - `POST /{user-id}/threads_publish?creation_id=`, then `GET /{media-id}?fields=permalink`.
- Limits: 250 posts per 24h. Video up to 300 s, 1 GB, max width 1920, with the moov atom at the front.
- Insights: `GET /{media-id}/insights?metric=views,likes,replies,reposts,quotes,shares`
