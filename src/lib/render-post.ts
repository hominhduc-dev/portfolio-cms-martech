import { generateHTML } from "@tiptap/html";
import type { JSONContent } from "@tiptap/core";
import sanitize from "sanitize-html";
import { load } from "cheerio";
import hljs from "highlight.js/lib/common";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Youtube from "@tiptap/extension-youtube";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import TextAlign from "@tiptap/extension-text-align";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";

const PostImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: { default: null },
      height: { default: null },
    };
  },
});

const nodeText = (node?: JSONContent): string => {
  if (!node) return "";
  if (typeof node.text === "string") return node.text;
  if (Array.isArray(node.content)) return node.content.map((child) => nodeText(child)).join(" ");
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

const normalizeComparable = (value?: string | null) =>
  (value || "").replace(/\s+/g, " ").trim().toLowerCase();

const stripMetaFromDoc = (
  doc: JSONContent,
  heroImageUrl?: string | null,
  title?: string | null,
  excerpt?: string | null,
) => {
  const content = Array.isArray(doc.content) ? [...doc.content] : [];
  const normTitle = normalizeComparable(title);
  const normExcerpt = normalizeComparable(excerpt);
  let titleMatched = false;
  let excerptChecked = false;
  const cleaned: JSONContent[] = [];

  for (const node of content) {
    const text = normalizeComparable(nodeText(node));
    if (text.length > 0) {
      if (!titleMatched && normTitle && text === normTitle && cleaned.length === 0) {
        titleMatched = true;
        continue;
      }
      if (titleMatched && !excerptChecked) {
        excerptChecked = true;
        if (normExcerpt && text === normExcerpt) {
          continue;
        }
      }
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

const calcReadingMinutes = (text: string) => {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words > 0 ? Math.max(1, Math.ceil(words / 200)) : 0;
};

export function estimatePostReadingMinutes(body: string) {
  if (!body) return 0;
  try {
    const parsed = JSON.parse(body) as JSONContent;
    if (parsed?.type === "doc") {
      return calcReadingMinutes(nodeText(parsed));
    }
  } catch {
    // Fall back to plain text / HTML stripping
  }
  const plain = body.replace(/<[^>]+>/g, " ");
  return calcReadingMinutes(plain);
}

export function renderPost(body: string, hero?: string, title?: string | null, excerpt?: string | null) {
  let html = body;
  const toc: TocItem[] = [];
  let parsed: JSONContent | undefined;
  try {
    parsed = JSON.parse(body);
  } catch {
    // Legacy articles use HTML or Markdown.
  }
  if (parsed?.type === "doc") {
    html = generateHTML(stripMetaFromDoc(parsed, hero, title, excerpt), [
      StarterKit.configure({ heading: false }),
      Heading.configure({ levels: [1, 2, 3] }),
      Underline,
      Link,
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      PostImage,
      Youtube.configure({}),
    ]);
  }
  if (!/<[a-z][^>]*>/i.test(html)) {
    return {
      markdown: body,
      toc,
      html: "",
      readingMinutes: calcReadingMinutes(body),
    };
  }
  const clean = sanitize(html, {
    allowedTags: [...sanitize.defaults.allowedTags, "img", "iframe", "input", "label", "s", "u", "mark"],
    allowedAttributes: {
      ...sanitize.defaults.allowedAttributes,
      "*": ["class", "data-type", "data-checked", "data-color", "style"],
      img: ["src", "alt", "title", "width", "height", "class", "style"],
      iframe: ["src", "width", "height", "allowfullscreen", "title"],
      input: ["type", "disabled", "checked"],
    },
    allowedStyles: {
      "*": {
        "text-align": [/^(left|center|right|justify)$/],
        color: [/^#[0-9a-fA-F]{3,8}$/, /^rgb\(/, /^hsl\(/],
        "background-color": [/^#[0-9a-fA-F]{3,8}$/, /^rgb\(/, /^hsl\(/],
      },
    },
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

  $("pre code").each((_, element) => {
    const codeEl = $(element);
    const rawCode = codeEl.text();
    const className = codeEl.attr("class") || "";
    const langMatch = className.match(/language-([a-z0-9_-]+)/i);
    const requestedLang = langMatch?.[1]?.toLowerCase();

    try {
      const highlighted =
        requestedLang && hljs.getLanguage(requestedLang)
          ? hljs.highlight(rawCode, { language: requestedLang })
          : hljs.highlightAuto(rawCode);
      codeEl.html(highlighted.value);
      codeEl.addClass("hljs");
      const detectedLang = requestedLang || highlighted.language;
      if (detectedLang) {
        codeEl.parent("pre").attr("data-language", detectedLang);
      }
    } catch {
      // Leave unhighlighted code intact if highlight.js throws
    }
  });

  return {
    html: $.html(),
    toc,
    markdown: "",
    readingMinutes: calcReadingMinutes($.text()),
  };
}
