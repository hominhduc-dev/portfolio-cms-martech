/**
 * Reading-time estimate shared by the Next app and the API server (which copies
 * this file into its Docker image), so it imports nothing.
 */

type TextNode = { text?: unknown; content?: unknown };

const WORDS_PER_MINUTE = 200;

/** Plain text of a Tiptap document, its text nodes joined by spaces. */
export function docText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const { text, content } = node as TextNode;
  if (typeof text === "string") return text;
  return Array.isArray(content) ? content.map(docText).join(" ") : "";
}

export function readingMinutesForText(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words > 0 ? Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)) : 0;
}

/** Minutes to read a post body: Tiptap JSON, or legacy HTML / Markdown. */
export function estimatePostReadingMinutes(body: string | null | undefined) {
  if (!body) return 0;
  try {
    const parsed = JSON.parse(body) as { type?: unknown };
    if (parsed?.type === "doc") return readingMinutesForText(docText(parsed));
  } catch {
    // Not JSON: legacy HTML or Markdown.
  }
  return readingMinutesForText(body.replace(/<[^>]+>/g, " "));
}
