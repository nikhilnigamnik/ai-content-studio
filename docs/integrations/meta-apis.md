# Meta API notes: Instagram, Marketing API, WhatsApp (checked 2026-12-04)

Pinned version: `v27.0` (`META_GRAPH_VERSION` in `config/platforms.ts`). Items marked (unconfirmed) were not on an official page we could fetch: test them first.

## Token and IDs
- One system user token from Business Settings. It never expires unless the business is forced into 60-day tokens. It stops working (error 190) when assets or permissions are removed.
- Assign the system user the Page, Instagram account, ad account and WhatsApp Business account.
- Permissions: `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement`, `ads_management`, `ads_read`, `business_management`, `whatsapp_business_management`, `whatsapp_business_messaging`.
- Instagram user ID: `GET /{page_id}?fields=instagram_business_account`.
- Header `Authorization: Bearer <token>` on graph.facebook.com; `Authorization: OAuth <token>` on rupload.facebook.com.

## Instagram Reels from a local file
1. `POST /{ig_user_id}/media` with `media_type=REELS`, `upload_type=resumable`, `caption` (2,200 chars, 30 hashtags), `share_to_feed=true`, `thumb_offset` (ms).
2. `POST https://rupload.facebook.com/ig-api-upload/v27.0/{container_id}` with headers `offset: 0`, `file_size`, and the raw bytes.
3. Poll `GET /{container_id}?fields=status_code,status` until `FINISHED` (`ERROR`, `EXPIRED` fail). Containers expire after 24h.
4. `POST /{ig_user_id}/media_publish` with `creation_id`, then `GET /{media_id}?fields=permalink`.
- Reels: MP4/MOV, H.264/HEVC, AAC up to 48 kHz, 23-60 fps, up to 1920 wide, 3 s to 15 min, 300 MB. `cover_url` needs a public URL.
- Single images need a public `image_url` (JPEG only). Studio posts images to Instagram only when a public base URL is set.
- Quota: `GET /{ig_user_id}/content_publishing_limit?fields=config,quota_usage`. The docs say both 100 and 50 per 24h, so read it.
- Insights: `GET /{media_id}/insights?metric=views,reach,likes,comments,shares,saved,total_interactions`. Data can lag 48h; missing data is an empty list.

## Marketing API
- Video: `POST /act_{id}/advideos` multipart `source`, or chunked with `upload_phase=start|transfer|finish`. Wait for `GET /{video_id}?fields=status` to report `video_status: ready`.
- Image: `POST /act_{id}/adimages` with `bytes=<base64>` returns `images.{name}.hash`.
- Campaign: `POST /act_{id}/campaigns` with `name`, `objective` (`OUTCOME_AWARENESS|TRAFFIC|ENGAGEMENT|LEADS|SALES`), `status=PAUSED`, `special_ad_categories=[]`, `buying_type=AUCTION`, and `is_adset_budget_sharing_enabled=false` when the budget is on the ad set (v24+, else error 4834011).
- Ad set: `POST /act_{id}/adsets` with `campaign_id`, `daily_budget` (minor units, integer), `billing_event=IMPRESSIONS`, `optimization_goal`, `bid_strategy=LOWEST_COST_WITHOUT_CAP`, `status=PAUSED`, `targeting` with `geo_locations`, `age_min`, `genders`, `flexible_spec[].interests`, and `targeting_automation.advantage_audience` 0 or 1 (required since v23).
- Optimisation goals: Traffic `LINK_CLICKS`/`LANDING_PAGE_VIEWS`, Awareness `REACH`/`THRUPLAY`, Engagement `POST_ENGAGEMENT`/`THRUPLAY`.
- Targeting search: `GET /search?type=adinterest&q=` and `GET /search?type=adgeolocation&q=&location_types=["city"]` (use `key`).
- Creative: `POST /act_{id}/adcreatives` with `object_story_spec {page_id, instagram_user_id, video_data {video_id, image_hash, message, title, call_to_action {type, value {link}}}}`. `instagram_actor_id` is deprecated.
- Ad: `POST /act_{id}/ads` with `adset_id`, `creative={"creative_id"}`, `status=PAUSED`. New ads go through review.
- Update: `POST /{id}` with `status=ACTIVE|PAUSED` or `daily_budget`. Read `effective_status`.
- Insights: `GET /{campaign_id}/insights?fields=spend,impressions,clicks,ctr,cpc,cpm,reach,actions&date_preset=maximum`. Numbers are strings.
- Account: `GET /act_{id}?fields=currency,amount_spent,spend_cap,account_status`.

## WhatsApp Cloud API
- Send a template: `POST /{phone_number_id}/messages` with `{messaging_product:"whatsapp", to, type:"template", template:{name, language:{code}, components:[{type:"body", parameters:[{type:"text", text}]}]}}`. Returns `messages[0].id` (wamid).
- Media: `POST /{phone_number_id}/media` multipart (`messaging_product`, `type`, `file`), ids last 30 days. Header parameter `{type:"image", image:{id}}`.
- Templates: `GET /{waba_id}/message_templates?fields=id,name,status,language,category,components`.
- Numbers: `GET /{waba_id}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,whatsapp_business_manager_messaging_limit`.
- Limits: 80 messages/s per number; the daily unique-recipient tier is shared by the whole business portfolio (250, 2K, 10K, 100K, unlimited). Error 131056 means too many messages to one recipient; 130429 throughput; 131049 Meta held a marketing message; 131047 outside the 24h window.
- Webhook: GET verify (`hub.mode`, `hub.verify_token`, echo `hub.challenge`). POST signed with `X-Hub-Signature-256: sha256=<hmac of raw body with the app secret>`. Retries for 7 days, so dedupe. Statuses: `sent|delivered|read|failed` with `errors[]`. Subscribe with `POST /{waba_id}/subscribed_apps`.
- Pricing: per delivered template message by recipient country. Opt-in is required, naming the business, with a way to opt out.
