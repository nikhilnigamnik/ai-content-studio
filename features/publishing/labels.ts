import { ROUTES } from "@/config/routes";
import { getEdit } from "@/features/edit-plan/service";
import { getImage } from "@/features/images/service";
import type { Post } from "@/lib/db-schema-platform";

export function postSourceLink(post: Post): { label: string; href: string | null } {
  try {
    if (post.editId) return { label: getEdit(post.editId).plan?.title ?? "Video edit", href: ROUTES.editDetail(post.editId) };
    if (post.imageId) return { label: getImage(post.imageId).title, href: ROUTES.imageDetail(post.imageId) };
  } catch {
    // the source was deleted after the post went out
  }
  return { label: "Removed source", href: null };
}
