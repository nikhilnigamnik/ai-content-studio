"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PLATFORM_IDS, PLATFORM_RULES, type PlatformId } from "@/config/platforms";

import { generateDraftsAction } from "../actions";
import type { PostSource } from "../types";

interface PostComposerProps {
  source: PostSource;
  connectedPlatforms: PlatformId[];
}

export function PostComposer({ source, connectedPlatforms }: PostComposerProps) {
  const available = PLATFORM_IDS.filter((platform) => source.kind === "edit" || PLATFORM_RULES[platform].supportsImages);
  const [platforms, setPlatforms] = useState<PlatformId[]>(available.filter((platform) => connectedPlatforms.includes(platform)));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggle(platform: PlatformId, isChecked: boolean) {
    setPlatforms((current) => (isChecked ? [...current, platform] : current.filter((item) => item !== platform)));
  }

  function generate() {
    setError(null);
    startTransition(async () => {
      const result = await generateDraftsAction({ source, platforms, note });
      if (!result.success) setError(result.error ?? "Could not write the posts");
    });
  }

  return (
    <div className="space-y-3 rounded-lg border border-dashed border-neutral-700 p-4">
      <div className="flex flex-wrap gap-4">
        {available.map((platform) => (
          <Checkbox
            key={platform}
            id={`platform-${source.id}-${platform}`}
            label={`${PLATFORM_RULES[platform].label}${connectedPlatforms.includes(platform) ? "" : " (not connected)"}`}
            isChecked={platforms.includes(platform)}
            onCheckedChange={(isChecked) => toggle(platform, isChecked)}
          />
        ))}
      </div>
      <Input aria-label="Direction for Claude" placeholder="Optional direction, e.g. announce next Friday's show, mention early-bird tickets" value={note} onChange={(event) => setNote(event.target.value)} />
      <Button type="button" disabled={isPending || platforms.length === 0} onClick={generate}>
        {isPending ? "Claude is writing..." : "Write posts with Claude"}
      </Button>
      <p className="text-xs text-neutral-500">Creates editable drafts with SEO titles, captions and hashtags in your brand voice. Nothing is posted until you approve it.</p>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}
