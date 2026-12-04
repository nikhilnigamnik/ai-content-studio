import { connection } from "next/server";

import { Section } from "@/components/layout/section";
import type { PlatformId } from "@/config/platforms";
import { getConnection } from "@/features/connections/service";
import { listThumbnails } from "@/features/thumbnails/service";

import { listPostsForSource } from "../service";
import type { PostSource } from "../types";
import { PostComposer } from "./post-composer";
import { PostEditor } from "./post-editor";

export function connectedPlatforms(): PlatformId[] {
  const platforms: PlatformId[] = [];
  if (getConnection("google")) platforms.push("youtube");
  if (getConnection("meta")) platforms.push("instagram");
  if (getConnection("linkedin")) platforms.push("linkedin");
  if (getConnection("threads")) platforms.push("threads");
  return platforms;
}

interface PublishPanelProps {
  source: PostSource;
}

export async function PublishPanel({ source }: PublishPanelProps) {
  await connection();
  const posts = listPostsForSource(source);
  const thumbnails = source.kind === "edit" ? listThumbnails(source.id).map(({ id, headline }) => ({ id, headline })) : [];
  return (
    <Section title="Publish">
      <PostComposer source={source} connectedPlatforms={connectedPlatforms()} />
      <div className="grid gap-4 xl:grid-cols-2">
        {posts.map((post) => (
          <PostEditor key={`${post.id}-${post.updatedAt.getTime()}`} post={post} thumbnails={thumbnails} />
        ))}
      </div>
    </Section>
  );
}
