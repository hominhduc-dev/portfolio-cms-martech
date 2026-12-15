import { generateHTML } from "@tiptap/html";
import type { JSONContent } from "@tiptap/core";
import sanitize from "sanitize-html";
import { load } from "cheerio";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Youtube from "@tiptap/extension-youtube";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import TextAlign from "@tiptap/extension-text-align";
const nodeText = (node?: JSONContent): string => {
  if (!node) return "";
  if (typeof node.text === "string") return node.text;
  if (Array.isArray(node.content)) return node.content.map((child) => nodeText(child)).join("");
  return "";
};

const stripHeroImages = (node: JSONContent, heroImageUrl?: string | null): JSONContent | null => {
  if (
    node.type === "image" &&
    heroImageUrl &&
    (node as { attrs?: { src?: string } }).attrs?.src === heroImageUrl
  ) {
    return null;
  }
  if (Array.isArray(node.content)) {
    const nextContent = node.content
      .map((child) => stripHeroImages(child as JSONContent, heroImageUrl))
      .filter(Boolean) as JSONContent[];
    return { ...node, content: nextContent };
  }
  return node;
};

const stripMetaFromDoc = (doc: JSONContent, heroImageUrl?: string | null) => {
  const content = Array.isArray(doc.content) ? [...doc.content] : [];
  let skipped = 0;
  const cleaned: JSONContent[] = [];

  for (const node of content) {
    const text = nodeText(node).trim();
    if (text.length > 0 && skipped < 2) {
      skipped += 1; // skip title + excerpt blocks in body rendering
      continue;
    }

    const maybeCleaned = stripHeroImages(node, heroImageUrl);
    if (maybeCleaned) cleaned.push(maybeCleaned);
  }

  return { ...doc, content: cleaned };
};

export type TocItem = { id: string; text: string; level: 2 | 3 };

const slugify = (value: string, used: Set<string>, index: number) => {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  const safeBase = base || `section-${index + 1}`;
  let slug = safeBase;
  let count = 1;
  while (used.has(slug)) {
    count += 1;
    slug = `${safeBase}-${count}`;
  }
  used.add(slug);
  return slug;
};


export function renderPost(body: string, hero?: string) {
  let html = body;
  const toc: TocItem[] = [];
  let parsed: JSONContent | undefined;
  try {
    parsed = JSON.parse(body);
  } catch {
    // Legacy articles use HTML or Markdown.
  }
  if (parsed?.type === "doc") {
    html = generateHTML(stripMetaFromDoc(parsed, hero), [
      StarterKit.configure({ heading: false }),
      Heading.configure({ levels: [1, 2, 3] }),
      Underline,
      Link,
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Image,
      Youtube.configure({}),
    ]);
  }
  if (!/<[a-z][^>]*>/i.test(html)) return { markdown: body, toc, html: "" };
  const clean = sanitize(html, {
    allowedTags: [...sanitize.defaults.allowedTags, "img", "iframe", "input", "label", "s", "u", "mark"],
    allowedAttributes: { ...sanitize.defaults.allowedAttributes,
      "*": ["class", "data-type", "data-checked", "style"],
      iframe: ["src", "width", "height", "allowfullscreen", "title"],
      input: ["type", "disabled", "checked"],
    },
    allowedStyles: { "*": { "text-align": [/^(left|center|right|justify)$/] } },
    allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com"],
  });
  const $ = load(clean, {}, false);
  const used = new Set<string>();
  $("h2,h3").each((index, element) => {
    const text = $(element).text().trim();
    if (!text) return;
    const id = slugify(text, used, index);
    $(element).attr("id", id);
    toc.push({ text, id, level: $(element).is("h3") ? 3 : 2 });
  });
  return { html: $.html(), toc, markdown: "" };
}
