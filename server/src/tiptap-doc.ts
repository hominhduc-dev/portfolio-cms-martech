// Helpers for the Tiptap JSON stored in Post.body, used by MCP edit tools.

export type TiptapMark = { type?: string; attrs?: Record<string, unknown> };
export type TiptapNode = {
  type?: string;
  attrs?: Record<string, unknown>;
  marks?: TiptapMark[];
  content?: TiptapNode[];
  text?: string;
};

export function parseDoc(body: string): TiptapNode | null {
  try {
    const doc = JSON.parse(body) as TiptapNode;
    return doc && typeof doc === "object" && doc.type === "doc" ? doc : null;
  } catch {
    return null;
  }
}

function walk(node: TiptapNode, visit: (node: TiptapNode) => void) {
  visit(node);
  for (const child of node.content ?? []) walk(child, visit);
}

// What markdownBody() can produce (StarterKit + Link + Image from Markdown).
// Anything else in a stored body would be lost by a Markdown round trip.
const MARKDOWN_NODES = new Set([
  "doc", "paragraph", "text", "heading", "bulletList", "orderedList", "listItem",
  "blockquote", "codeBlock", "horizontalRule", "hardBreak", "image",
]);
const MARKDOWN_MARKS = new Set(["bold", "italic", "strike", "code", "link"]);

/** Features of a stored body that replacing it with Markdown would drop. */
export function markdownLosses(doc: TiptapNode) {
  const losses = new Set<string>();
  walk(doc, node => {
    const type = node.type ?? "unknown";
    if (!MARKDOWN_NODES.has(type)) losses.add(type);
    if (type === "heading" && Number(node.attrs?.level) > 3) losses.add("heading level " + node.attrs?.level);
    if (type === "image" && (node.attrs?.width != null || node.attrs?.height != null)) losses.add("resized image");
    for (const mark of node.marks ?? []) {
      if (!MARKDOWN_MARKS.has(mark.type ?? "")) losses.add((mark.type ?? "unknown") + " formatting");
    }
  });
  return [...losses];
}

const linkMarks = (doc: TiptapNode) => {
  const marks: TiptapMark[] = [];
  walk(doc, node => {
    for (const mark of node.marks ?? []) if (mark.type === "link") marks.push(mark);
  });
  return marks;
};

/** Distinct link URLs in the body, in document order. */
export function linkHrefs(doc: TiptapNode) {
  return [...new Set(linkMarks(doc).map(mark => String(mark.attrs?.href ?? "")).filter(Boolean))];
}

/** Rewrites link marks whose href equals `from`. Returns how many text runs changed. */
export function replaceLinkHref(doc: TiptapNode, from: string, to: string) {
  let count = 0;
  for (const mark of linkMarks(doc)) {
    if (mark.attrs?.href === from) {
      mark.attrs = { ...mark.attrs, href: to };
      count++;
    }
  }
  return count;
}
