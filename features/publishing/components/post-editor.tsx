"use client";

import { useState } from "react";

import { format } from "date-fns";

import { ActionButton } from "@/components/common/action-button";
import { FormField } from "@/components/forms/form-field";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PLATFORM_RULES } from "@/config/platforms";
import type { Post } from "@/lib/db-schema-platform";

import { deletePostAction, savePostAction, schedulePostAction, unschedulePostAction } from "../actions";
import { parseHashtags } from "../schema";
import { composeCaptionPreview } from "../caption";

const NO_THUMBNAIL = "none";
const DATETIME_INPUT_FORMAT = "yyyy-MM-dd'T'HH:mm";

interface ThumbnailOption {
  id: string;
  headline: string;
}

interface PostEditorProps {
  post: Post;
  thumbnails: ThumbnailOption[];
}

export function PostEditor({ post, thumbnails }: PostEditorProps) {
  const rules = PLATFORM_RULES[post.platform];
  const isEditable = post.status === "draft" || post.status === "failed";
  const [title, setTitle] = useState(post.title ?? "");
  const [body, setBody] = useState(post.body);
  const [hashtagText, setHashtagText] = useState(post.hashtags.join(" "));
  const [thumbnailId, setThumbnailId] = useState(post.thumbnailId ?? NO_THUMBNAIL);
  // A draft may carry a proposed time (event packs); it only goes out once the user schedules it
  const proposedAt = post.status === "draft" && post.scheduledAt ? post.scheduledAt : null;
  const [scheduleAt, setScheduleAt] = useState(proposedAt ? format(proposedAt, DATETIME_INPUT_FORMAT) : "");

  const hashtags = parseHashtags(hashtagText);
  const captionLength = composeCaptionPreview(body, hashtags).length;
  const values = { postId: post.id, title: rules.titleLimit ? title : null, body, hashtags, thumbnailId: thumbnailId === NO_THUMBNAIL ? null : thumbnailId };

  async function saveThen(next: () => ReturnType<typeof schedulePostAction>) {
    const saved = await savePostAction(values);
    return saved.success ? next() : saved;
  }

  return (
    <article className="space-y-3 rounded-xl border border-line bg-surface shadow-card p-4">
      <header className="flex items-center justify-between gap-3">
        <h3 className="font-medium">{rules.label}</h3>
        <div className="flex items-center gap-2 text-xs text-muted">
          {post.scheduledAt && post.status === "scheduled" && <span>{format(post.scheduledAt, "d MMM, HH:mm")}</span>}
          {proposedAt && <span>Proposed for {format(proposedAt, "d MMM, HH:mm")}</span>}
          <Badge status={post.status} />
        </div>
      </header>

      {rules.titleLimit && (
        <FormField label={`Title (${title.length}/${rules.titleLimit})`} htmlFor={`title-${post.id}`}>
          <Input id={`title-${post.id}`} value={title} maxLength={rules.titleLimit} disabled={!isEditable} onChange={(event) => setTitle(event.target.value)} />
        </FormField>
      )}
      <FormField label={`Caption (${captionLength}/${rules.captionLimit} with hashtags)`} htmlFor={`body-${post.id}`}>
        <Textarea id={`body-${post.id}`} rows={6} value={body} disabled={!isEditable} onChange={(event) => setBody(event.target.value)} />
      </FormField>
      <FormField label={`Hashtags (${hashtags.length}/${rules.maxHashtags})`} htmlFor={`tags-${post.id}`} hint="Separate with spaces or commas">
        <Input id={`tags-${post.id}`} value={hashtagText} disabled={!isEditable} onChange={(event) => setHashtagText(event.target.value)} />
      </FormField>
      {thumbnails.length > 0 && post.platform !== "threads" && (
        <FormField label="Thumbnail" htmlFor={`thumb-${post.id}`}>
          <Select
            id={`thumb-${post.id}`}
            ariaLabel="Thumbnail"
            value={thumbnailId}
            isDisabled={!isEditable}
            onValueChange={setThumbnailId}
            options={[{ value: NO_THUMBNAIL, label: "Platform default" }, ...thumbnails.map((thumbnail) => ({ value: thumbnail.id, label: thumbnail.headline }))]}
          />
        </FormField>
      )}

      {post.error && <p className={`text-sm ${post.status === "published" ? "text-warning" : "text-danger"}`}>{post.error}</p>}
      {post.remoteUrl && (
        <a href={post.remoteUrl} target="_blank" rel="noreferrer" className="text-sm text-accent hover:underline">
          View on {rules.label}
        </a>
      )}

      {isEditable && (
        <div className="flex flex-wrap items-end gap-2">
          <ActionButton label="Save" action={() => savePostAction(values)} successMessage="Saved" />
          <ActionButton
            label="Publish now"
            variant="primary"
            action={() => saveThen(() => schedulePostAction({ postId: post.id, scheduledAt: null }))}
            confirm={{ title: `Post to ${rules.label} now?`, description: "This publishes publicly from your connected account.", confirmLabel: "Publish" }}
          />
          <Input type="datetime-local" aria-label="Schedule time" className="w-auto" value={scheduleAt} onChange={(event) => setScheduleAt(event.target.value)} />
          <ActionButton
            label="Schedule"
            isDisabled={!scheduleAt}
            action={() => saveThen(() => schedulePostAction({ postId: post.id, scheduledAt: new Date(scheduleAt).toISOString() }))}
            confirm={{ title: `Schedule this ${rules.label} post?`, description: "Studio will publish it publicly at that time, as long as the worker is running.", confirmLabel: "Schedule" }}
          />
          <ActionButton label="Delete" variant="danger" action={() => deletePostAction(post.id)} confirm={{ title: "Delete this draft?", description: "The text is removed. Nothing is posted.", confirmLabel: "Delete" }} />
        </div>
      )}
      {post.status === "scheduled" && <ActionButton label="Back to draft" action={() => unschedulePostAction(post.id)} />}
    </article>
  );
}
