import { beforeEach, describe, expect, it } from "vitest";

import { SECRET_KEYS } from "@/config/settings-fields";
import { fakeFetch, formBody, jsonBody } from "@/lib/testing/fake-fetch";
import { mockKeychain, createTempDataDir, writeFakeFile } from "@/lib/testing/temp-data";

const dataDir = createTempDataDir();
mockKeychain({
  [SECRET_KEYS.googleClientSecret]: "google-secret",
  [SECRET_KEYS.googleRefreshToken]: "google-refresh",
  [SECRET_KEYS.linkedinAccessToken]: "linkedin-token",
  [SECRET_KEYS.metaSystemUserToken]: "meta-token",
  [SECRET_KEYS.threadsAccessToken]: "threads-token",
});

const { getSettings, saveSettings } = await import("@/features/settings/service");
const { setConnection } = await import("@/features/connections/service");
const { clearGoogleTokenCache } = await import("@/features/connections/google");
const { publishToYouTube } = await import("./youtube");
const { publishToInstagram } = await import("./instagram");
const { publishToLinkedIn } = await import("./linkedin");
const { publishToThreads } = await import("./threads");

const integrations = getSettings("integrations");
saveSettings("integrations", {
  ...integrations,
  publicBaseUrl: "https://studio.example.test",
  google: { ...integrations.google, clientId: "google-client" },
  meta: { ...integrations.meta, instagramUserId: "17840000" },
  threads: { userId: "threads-user" },
});
setConnection("linkedin", { account: "LinkedIn: Test", expiresAt: null, externalId: "urn:li:person:abc" });

const video = writeFakeFile(dataDir, "renders/edit.mp4", 5000);
const thumbnail = writeFakeFile(dataDir, "thumbnails/thumb.jpg", 300);
const post = {
  id: "post-1",
  platform: "youtube" as const,
  status: "scheduled" as const,
  editId: "edit-1",
  imageId: null,
  thumbnailId: "thumb-1",
  title: "Launch night recap",
  body: "The collection is here.",
  hashtags: ["launch", "#pune"],
  scheduledAt: null,
  publishedAt: null,
  remoteId: null,
  remoteUrl: null,
  error: null,
  stats: null,
  statsUpdatedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};
const verticalVideo = { kind: "video" as const, path: video, durationSec: 30, width: 1080, height: 1920, thumbnailPath: thumbnail, thumbnailSec: 4.2 };

beforeEach(() => clearGoogleTokenCache());

describe("YouTube", () => {
  it("refreshes the token, uploads resumably and sets the thumbnail", async () => {
    const api = fakeFetch()
      .json("POST", /oauth2\.googleapis\.com\/token/, { access_token: "ya29", expires_in: 3600 })
      .on("POST", /upload\/youtube\/v3\/videos/, () => new Response(null, { headers: { Location: "https://upload.example/session-1" } }))
      .json("PUT", /session-1/, { id: "vid123" })
      .json("POST", /thumbnails\/set\?videoId=vid123/, {});

    const result = await publishToYouTube(post, verticalVideo);

    expect(result).toEqual({ remoteId: "vid123", remoteUrl: "https://www.youtube.com/shorts/vid123", warning: undefined });
    expect(formBody(api.find("POST", /token/)[0])).toMatchObject({ grant_type: "refresh_token", refresh_token: "google-refresh", client_id: "google-client" });
    const init = api.find("POST", /upload\/youtube/)[0];
    expect(init.headers["x-upload-content-length"]).toBe("5000");
    const metadata = jsonBody<{ snippet: { title: string; tags: string[]; description: string }; status: { privacyStatus: string } }>(init);
    expect(metadata.snippet.title).toBe("Launch night recap");
    expect(metadata.snippet.tags).toEqual(["launch", "pune"]);
    expect(metadata.snippet.description).toContain("#launch #pune");
    expect(metadata.status.privacyStatus).toBe("public");
    expect(api.find("PUT", /session-1/)[0].headers.authorization).toBe("Bearer ya29");
  });

  it("still succeeds with a warning when the thumbnail is refused", async () => {
    fakeFetch()
      .json("POST", /oauth2\.googleapis\.com\/token/, { access_token: "ya29", expires_in: 3600 })
      .on("POST", /upload\/youtube\/v3\/videos/, () => new Response(null, { headers: { Location: "https://upload.example/session-2" } }))
      .json("PUT", /session-2/, { id: "vid456" })
      .json("POST", /thumbnails\/set/, { error: { message: "processing" } }, { status: 400 });

    const result = await publishToYouTube(post, verticalVideo);
    expect(result.remoteId).toBe("vid456");
    expect(result.warning).toMatch(/thumbnail was not set/);
  });
});

describe("Instagram", () => {
  it("checks the quota, uploads the Reel to rupload and publishes when finished", async () => {
    const api = fakeFetch()
      .json("GET", /content_publishing_limit/, { data: [{ quota_usage: 3, config: { quota_total: 100 } }] })
      .json("POST", /17840000\/media$/, { id: "container-1" })
      .json("POST", /rupload\.facebook\.com\/ig-api-upload\/v27\.0\/container-1/, { success: true })
      .json("GET", /container-1\?/, { status_code: "FINISHED" })
      .json("POST", /17840000\/media_publish/, { id: "media-9" })
      .json("GET", /media-9\?/, { permalink: "https://www.instagram.com/reel/abc/" });

    const result = await publishToInstagram({ ...post, platform: "instagram" }, verticalVideo);

    expect(result).toEqual({ remoteId: "media-9", remoteUrl: "https://www.instagram.com/reel/abc/" });
    const create = formBody(api.find("POST", /17840000\/media$/)[0]);
    expect(create).toMatchObject({ media_type: "REELS", upload_type: "resumable", share_to_feed: "true", thumb_offset: "4200" });
    expect(create.caption).toBe("The collection is here.\n\n#launch #pune");
    const upload = api.find("POST", /rupload/)[0];
    expect(upload.headers).toMatchObject({ authorization: "OAuth meta-token", offset: "0", file_size: "5000" });
    expect(formBody(api.find("POST", /media_publish/)[0]).creation_id).toBe("container-1");
  });

  it("stops before uploading when the daily limit is used up", async () => {
    const api = fakeFetch().json("GET", /content_publishing_limit/, { data: [{ quota_usage: 50, config: { quota_total: 50 } }] });
    await expect(publishToInstagram({ ...post, platform: "instagram" }, verticalVideo)).rejects.toThrow(/limit of 50/);
    expect(api.requests).toHaveLength(1);
  });

  it("reports a processing error", async () => {
    fakeFetch()
      .json("GET", /content_publishing_limit/, { data: [] })
      .json("POST", /17840000\/media$/, { id: "container-2" })
      .json("POST", /rupload/, { success: true })
      .json("GET", /container-2\?/, { status_code: "ERROR", status: "Unsupported codec" });
    await expect(publishToInstagram({ ...post, platform: "instagram" }, verticalVideo)).rejects.toThrow(/Unsupported codec/);
  });
});

describe("LinkedIn", () => {
  it("uploads parts in order, finalises with their ETags and posts", async () => {
    let part = 0;
    const api = fakeFetch()
      .json("POST", /rest\/videos\?action=initializeUpload/, {
        value: {
          video: "urn:li:video:v1",
          uploadToken: "tok",
          thumbnailUploadUrl: "https://upload.linkedin.example/thumb",
          uploadInstructions: [
            { uploadUrl: "https://upload.linkedin.example/p1", firstByte: 0, lastByte: 2499 },
            { uploadUrl: "https://upload.linkedin.example/p2", firstByte: 2500, lastByte: 4999 },
          ],
        },
      })
      .on("PUT", /upload\.linkedin\.example\/p\d/, () => new Response(null, { headers: { ETag: `etag-${++part}` } }))
      .on("PUT", /upload\.linkedin\.example\/thumb/, () => new Response(null))
      .json("POST", /finalizeUpload/, {})
      .json("GET", /rest\/videos\/urn%3Ali%3Avideo%3Av1/, { status: "AVAILABLE" })
      .on("POST", /rest\/posts/, () => new Response(null, { status: 201, headers: { "x-restli-id": "urn:li:share:77" } }));

    const result = await publishToLinkedIn({ ...post, platform: "linkedin" }, verticalVideo);

    expect(result.remoteId).toBe("urn:li:share:77");
    const parts = api.find("PUT", /p\d$/);
    expect(parts.map((request) => (request.body as Blob).size)).toEqual([2500, 2500]);
    expect(jsonBody<{ finalizeUploadRequest: { uploadedPartIds: string[] } }>(api.find("POST", /finalizeUpload/)[0]).finalizeUploadRequest.uploadedPartIds).toEqual(["etag-1", "etag-2"]);
    const body = jsonBody<{ author: string; commentary: string; content: { media: { id: string } } }>(api.find("POST", /rest\/posts/)[0]);
    expect(body.author).toBe("urn:li:person:abc");
    expect(body.content.media.id).toBe("urn:li:video:v1");
    expect(body.commentary).toContain("{hashtag|\\#|launch}");
    expect(api.find("POST", /rest\/posts/)[0].headers["linkedin-version"]).toBe("202611");
  });
});

describe("Threads", () => {
  it("sends a signed public media URL and publishes the finished container", async () => {
    const api = fakeFetch()
      .json("POST", /threads-user\/threads\?/, { id: "th-container" })
      .json("GET", /th-container\?/, { status: "FINISHED" })
      .json("POST", /threads_publish/, { id: "th-post" })
      .json("GET", /th-post\?/, { permalink: "https://www.threads.com/@test/post/1" });

    const result = await publishToThreads({ ...post, platform: "threads" }, verticalVideo);

    expect(result.remoteUrl).toBe("https://www.threads.com/@test/post/1");
    const params = new URL(api.find("POST", /threads-user\/threads\?/)[0].url).searchParams;
    expect(params.get("media_type")).toBe("VIDEO");
    expect(params.get("video_url")).toMatch(/^https:\/\/studio\.example\.test\/api\/public\/media\/.+\.mp4$/);
  });
});
