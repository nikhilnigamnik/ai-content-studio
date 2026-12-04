// Shared by the server and the editor's live character count
export function composeCaptionPreview(body: string, hashtags: string[]): string {
  const tags = hashtags.map((tag) => `#${tag}`).join(" ");
  return tags ? `${body.trim()}\n\n${tags}` : body.trim();
}
