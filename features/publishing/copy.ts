import { z } from "zod";

import { CLAUDE_TASKS } from "@/config/ai";
import { PLATFORM_RULES, type PlatformId } from "@/config/platforms";
import { getEdit } from "@/features/edit-plan/service";
import { claudePreview, getImage } from "@/features/images/service";
import { usedAssets } from "@/features/edit-plan/sources";
import { brandVoicePrompt, getSettings } from "@/features/settings/service";
import { imageBlock, requestStructured, textBlock, type ContentBlock } from "@/lib/claude";

import type { PostCopy } from "./service";
import type { PostSource } from "./types";

const MAX_KEYFRAMES = 4;
const MAX_TRANSCRIPT_CHARS = 3000;
const MAX_DESCRIBED_VIDEOS = 6;

const COPY_SYSTEM_PROMPT = `You write social media posts for a small business. Each platform gets its own version, written natively for it.
Search and answer-engine optimisation:
- Put the main keyword and the place or event name in the first line, phrased the way people search or ask.
- The first line must work on its own as the preview: a hook or a direct answer, no clickbait.
- Use specific nouns (venue, city, artist, product) rather than vague hype. Never invent facts that are not in the material.
- Hashtags: a mix of specific and broad ones that people actually follow, no spaces, no # sign in the list.
Platform norms:
- YouTube: a searchable title under 70 characters, a description whose first two lines summarise the video, then details and a call to action.
- Instagram: a short punchy caption, line breaks, a call to action, then hashtags (the list, not in the body).
- LinkedIn: professional and story-led, 3 to 6 short paragraphs, what happened and what it means for the audience; at most 3 hashtags.
- Threads: conversational, under 400 characters, one hashtag at most.
Follow the brand voice exactly. Respect every character limit given.`;

const copySchema = z.object({
  posts: z.array(
    z.object({
      platform: z.enum(["youtube", "instagram", "linkedin", "threads"]),
      title: z.string().nullable().describe("YouTube and LinkedIn title, null for Instagram and Threads"),
      body: z.string().describe("The caption or description, without the hashtags"),
      hashtags: z.array(z.string()),
    }),
  ),
});

async function sourceContent(source: PostSource): Promise<ContentBlock[]> {
  if (source.kind === "image") {
    const image = getImage(source.id);
    const lines = [
      `An image titled "${image.title}".`,
      image.insights && `Summary: ${image.insights.summary}`,
      image.insights && `Mood: ${image.insights.mood.join(", ")}`,
      image.insights && `Subjects: ${image.insights.subjects.join(", ")}`,
    ];
    return [textBlock(lines.filter(Boolean).join("\n")), await imageBlock(await claudePreview(image))];
  }
  const edit = getEdit(source.id);
  const assets = usedAssets(edit).slice(0, MAX_DESCRIBED_VIDEOS);
  const lines = [
    `Edited video: ${edit.plan?.title ?? assets[0]?.fileName ?? "untitled"}`,
    edit.plan && `Edit summary: ${edit.plan.summary}`,
    edit.plan?.hookText && `On-screen hook: ${edit.plan.hookText}`,
    edit.plan && `Length: ${Math.round(edit.plan.durationSec)} seconds`,
    assets.length > 1 && `Cut from ${assets.length} clips filmed at one event.`,
  ];
  const transcriptShare = Math.floor(MAX_TRANSCRIPT_CHARS / Math.max(1, assets.length));
  for (const asset of assets) {
    const prefix = assets.length > 1 ? `${asset.fileName}: ` : "";
    lines.push(
      asset.insights && `${prefix}Footage summary: ${asset.insights.summary}`,
      asset.insights && `${prefix}Mood: ${asset.insights.mood.join(", ")}`,
      asset.insights && `${prefix}Subjects: ${asset.insights.subjects.join(", ")}`,
      asset.musicId?.matches[0] && `${prefix}Music detected: ${asset.musicId.matches[0].title} by ${asset.musicId.matches[0].artist}`,
    );
    const transcript = asset.analysis?.transcript.segments.map((segment) => segment.text.trim()).join(" ") ?? "";
    if (transcript) lines.push(`${prefix}Speech in the footage: ${transcript.slice(0, transcriptShare)}`);
  }

  const content: ContentBlock[] = [textBlock(lines.filter(Boolean).join("\n"))];
  // Spread the few frames across the videos the edit uses
  const keyframes = assets.flatMap((asset) => asset.analysis?.keyframes ?? []);
  const step = Math.max(1, Math.floor(keyframes.length / MAX_KEYFRAMES));
  for (const keyframe of keyframes.filter((_, index) => index % step === 0).slice(0, MAX_KEYFRAMES)) {
    content.push(await imageBlock(keyframe.path));
  }
  return content;
}

export async function generatePostCopy(source: PostSource, platforms: PlatformId[], note: string): Promise<Record<PlatformId, PostCopy>> {
  const limits = platforms
    .map((platform) => {
      const rules = PLATFORM_RULES[platform];
      return `- ${platform}: caption with hashtags under ${rules.captionLimit} characters, at most ${rules.maxHashtags} hashtags${rules.titleLimit ? `, title under ${rules.titleLimit} characters` : ""}`;
    })
    .join("\n");
  const voice = getSettings("brandVoice");
  const content = [
    textBlock(
      [
        `Write one post for each of: ${platforms.join(", ")}.`,
        limits,
        "",
        "Brand voice:",
        brandVoicePrompt(),
        note ? `\nExtra direction from the user: ${note}` : "",
      ].join("\n"),
    ),
    ...(await sourceContent(source)),
  ];
  const result = await requestStructured({
    task: CLAUDE_TASKS.postCopy,
    label: "post copy",
    system: COPY_SYSTEM_PROMPT,
    content,
    schema: copySchema,
  });

  const copies = {} as Record<PlatformId, PostCopy>;
  for (const platform of platforms) {
    const generated = result.posts.find((post) => post.platform === platform);
    const rules = PLATFORM_RULES[platform];
    const hashtags = [...new Set([...(generated?.hashtags ?? []), ...voice.defaultHashtags].map((tag) => tag.replace(/^#/, "").replace(/\s+/g, "")))]
      .filter(Boolean)
      .slice(0, rules.maxHashtags);
    copies[platform] = {
      title: rules.titleLimit ? (generated?.title ?? "").slice(0, rules.titleLimit) || null : null,
      body: generated?.body ?? "",
      hashtags,
    };
  }
  return copies;
}
