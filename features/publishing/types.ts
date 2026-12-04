export interface PostStats {
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  reach: number | null;
}

export type PostSourceKind = "edit" | "image";

export interface PostSource {
  kind: PostSourceKind;
  id: string;
}
