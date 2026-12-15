"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CharacterCount,
  CodeBlockLowlight,
  Color,
  Command,
  CustomKeymap,
  EditorBubble,
  EditorBubbleItem,
  EditorCommand,
  EditorCommandEmpty,
  EditorCommandItem,
  EditorCommandList,
  EditorContent,
  EditorRoot,
  GlobalDragHandle,
  HighlightExtension,
  HorizontalRule,
  ImageResizer,
  Mathematics,
  Placeholder,
  StarterKit,
  TaskItem,
  TaskList,
  TextStyle,
  TiptapLink,
  TiptapUnderline,
  Twitter,
  UpdatedImage,
  UploadImagesPlugin,
  Youtube,
  createImageUpload,
  createSuggestionItems,
  getUrlFromString,
  handleCommandNavigation,
  handleImageDrop,
  handleImagePaste,
  renderItems,
  useEditor,
  type EditorInstance,
  type JSONContent,
} from "novel";
import "katex/dist/katex.min.css";
import { common, createLowlight } from "lowlight";
import {
  Bold,
  Check,
  CheckSquare,
  ChevronDown,
  Code,
  Code2,
  FolderOpen,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Sigma,
  Strikethrough,
  Text,
  Trash2,
  Twitter as TwitterIcon,
  Underline as UnderlineIcon,
  Youtube as YoutubeIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const lowlight = createLowlight(common);

const TEXT_COLORS = [
  { name: "Default", color: "" },
  { name: "Purple", color: "#9333EA" },
  { name: "Red", color: "#E00000" },
  { name: "Yellow", color: "#EAB308" },
  { name: "Blue", color: "#2563EB" },
  { name: "Green", color: "#008A00" },
  { name: "Orange", color: "#FFA500" },
  { name: "Pink", color: "#BA4081" },
  { name: "Gray", color: "#A8A29E" },
];

const HIGHLIGHT_COLORS = [
  { name: "Default", color: "" },
  { name: "Purple", color: "#F3E8FF" },
  { name: "Red", color: "#FEE2E2" },
  { name: "Yellow", color: "#FEF9C3" },
  { name: "Blue", color: "#DBEAFE" },
  { name: "Green", color: "#DCFCE7" },
  { name: "Orange", color: "#FFEDD5" },
  { name: "Pink", color: "#FCE7F3" },
  { name: "Gray", color: "#F5F5F4" },
];

type NovelEditorProps = {
  initialContent?: JSONContent | null;
  onChange: (json: JSONContent) => void;
  onImageUpload?: (file: File) => Promise<string>;
  onOpenMediaLibrary?: (onSelect: (url: string, alt?: string) => void) => void;
  onEditorReady?: (editor: EditorInstance) => void;
  onWordCountChange?: (counts: { words: number; chars: number }) => void;
};

function BubbleToolbar() {
  const { editor } = useEditor();
  const [openMenu, setOpenMenu] = useState<"none" | "node" | "link" | "color">("none");
  const [url, setUrl] = useState("");

  if (!editor) return null;

  const nodeOptions = [
    {
      name: "Text",
      icon: Text,
      isActive: () =>
        editor.isActive("paragraph") &&
        !editor.isActive("bulletList") &&
        !editor.isActive("orderedList"),
      command: () => editor.chain().focus().clearNodes().run(),
    },
    {
      name: "Heading 1",
      icon: Heading1,
      isActive: () => editor.isActive("heading", { level: 1 }),
      command: () => editor.chain().focus().clearNodes().toggleHeading({ level: 1 }).run(),
    },
    {
      name: "Heading 2",
      icon: Heading2,
      isActive: () => editor.isActive("heading", { level: 2 }),
      command: () => editor.chain().focus().clearNodes().toggleHeading({ level: 2 }).run(),
    },
    {
      name: "Heading 3",
      icon: Heading3,
      isActive: () => editor.isActive("heading", { level: 3 }),
      command: () => editor.chain().focus().clearNodes().toggleHeading({ level: 3 }).run(),
    },
    {
      name: "To-do List",
      icon: CheckSquare,
      isActive: () => editor.isActive("taskItem"),
      command: () => editor.chain().focus().clearNodes().toggleTaskList().run(),
    },
    {
      name: "Bullet List",
      icon: List,
      isActive: () => editor.isActive("bulletList"),
      command: () => editor.chain().focus().clearNodes().toggleBulletList().run(),
    },
    {
      name: "Numbered List",
      icon: ListOrdered,
      isActive: () => editor.isActive("orderedList"),
      command: () => editor.chain().focus().clearNodes().toggleOrderedList().run(),
    },
    {
      name: "Quote",
      icon: Quote,
      isActive: () => editor.isActive("blockquote"),
      command: () => editor.chain().focus().clearNodes().toggleBlockquote().run(),
    },
    {
      name: "Code",
      icon: Code2,
      isActive: () => editor.isActive("codeBlock"),
      command: () => editor.chain().focus().clearNodes().toggleCodeBlock().run(),
    },
  ];

  const activeNode = nodeOptions.find((item) => item.isActive()) || { name: "Multiple" };

  return (
    <EditorBubble
      tippyOptions={{
        placement: "top",
        appendTo: () => document.body,
        onHidden: () => setOpenMenu("none"),
      }}
      className="relative flex w-fit max-w-[92vw] items-center rounded-lg border border-border bg-popover shadow-elevated"
    >
      {/* Node Selector */}
      <div className="relative border-r border-border/70">
        <button
          type="button"
          onClick={() => setOpenMenu((m) => (m === "node" ? "none" : "node"))}
          className="flex h-9 items-center gap-1.5 px-2.5 text-xs font-medium text-foreground hover:bg-accent rounded-l-lg"
        >
          <span>{activeNode.name}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
        {openMenu === "node" && (
          <div className="absolute left-0 top-full z-50 mt-1.5 w-48 rounded-lg border border-border bg-popover p-1 shadow-elevated">
            {nodeOptions.map((item) => {
              const Icon = item.icon;
              const active = item.isActive();
              return (
                <EditorBubbleItem
                  key={item.name}
                  onSelect={() => {
                    item.command();
                    setOpenMenu("none");
                  }}
                  className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs hover:bg-accent"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                    {item.name}
                  </span>
                  {active && <Check className="h-3.5 w-3.5 text-primary" />}
                </EditorBubbleItem>
              );
            })}
          </div>
        )}
      </div>

      {/* Link Selector */}
      <div className="relative border-r border-border/70">
        <button
          type="button"
          onClick={() => {
            setUrl(editor.getAttributes("link").href || "");
            setOpenMenu((m) => (m === "link" ? "none" : "link"));
          }}
          className={`flex h-9 items-center gap-1 px-2.5 text-xs font-medium hover:bg-accent ${
            editor.isActive("link") ? "text-primary" : "text-foreground"
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
          <span>Link</span>
        </button>
        {openMenu === "link" && (
          <div className="absolute left-0 top-full z-50 mt-1.5 flex w-64 items-center gap-1 rounded-lg border border-border bg-popover p-1.5 shadow-elevated">
            <Input
              className="h-7 text-xs"
              placeholder="Paste a link..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const valid = getUrlFromString(url.trim());
                  if (valid) {
                    editor.chain().focus().extendMarkRange("link").setLink({ href: valid }).run();
                  }
                  setOpenMenu("none");
                } else if (e.key === "Escape") {
                  setOpenMenu("none");
                }
              }}
              autoFocus
            />
            {editor.getAttributes("link").href ? (
              <Button
                type="button"
                size="icon"
                variant="destructive"
                className="h-7 w-7 shrink-0"
                title="Remove link"
                onClick={() => {
                  editor.chain().focus().unsetLink().run();
                  setOpenMenu("none");
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                className="h-7 px-2 text-xs shrink-0"
                onClick={() => {
                  const valid = getUrlFromString(url.trim());
                  if (valid) {
                    editor.chain().focus().extendMarkRange("link").setLink({ href: valid }).run();
                  }
                  setOpenMenu("none");
                }}
              >
                <Check className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Text formatting buttons */}
      <div className="flex items-center px-1 border-r border-border/70">
        <EditorBubbleItem
          onSelect={(ed) => ed.chain().focus().toggleBold().run()}
          className={`rounded p-1.5 cursor-pointer hover:bg-accent ${
            editor.isActive("bold") ? "text-primary font-bold" : "text-foreground"
          }`}
        >
          <Bold className="h-3.5 w-3.5" />
        </EditorBubbleItem>
        <EditorBubbleItem
          onSelect={(ed) => ed.chain().focus().toggleItalic().run()}
          className={`rounded p-1.5 cursor-pointer hover:bg-accent ${
            editor.isActive("italic") ? "text-primary" : "text-foreground"
          }`}
        >
          <Italic className="h-3.5 w-3.5" />
        </EditorBubbleItem>
        <EditorBubbleItem
          onSelect={(ed) => ed.chain().focus().toggleUnderline().run()}
          className={`rounded p-1.5 cursor-pointer hover:bg-accent ${
            editor.isActive("underline") ? "text-primary" : "text-foreground"
          }`}
        >
          <UnderlineIcon className="h-3.5 w-3.5" />
        </EditorBubbleItem>
        <EditorBubbleItem
          onSelect={(ed) => ed.chain().focus().toggleStrike().run()}
          className={`rounded p-1.5 cursor-pointer hover:bg-accent ${
            editor.isActive("strike") ? "text-primary" : "text-foreground"
          }`}
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </EditorBubbleItem>
        <EditorBubbleItem
          onSelect={(ed) => ed.chain().focus().toggleCode().run()}
          className={`rounded p-1.5 cursor-pointer hover:bg-accent ${
            editor.isActive("code") ? "text-primary" : "text-foreground"
          }`}
        >
          <Code className="h-3.5 w-3.5" />
        </EditorBubbleItem>
      </div>

      {/* Color & Highlight Selector */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu((m) => (m === "color" ? "none" : "color"))}
          className="flex h-9 items-center gap-1 px-2.5 text-xs font-medium hover:bg-accent rounded-r-lg"
          title="Text & highlight color"
        >
          <span
            className="rounded px-1 text-xs font-semibold"
            style={{
              color: (editor.getAttributes("textStyle").color as string) || undefined,
              backgroundColor: (editor.getAttributes("highlight").color as string) || undefined,
            }}
          >
            A
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
        {openMenu === "color" && (
          <div className="absolute right-0 top-full z-50 mt-1.5 max-h-72 w-48 overflow-y-auto rounded-lg border border-border bg-popover p-1.5 shadow-elevated">
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Text color
            </p>
            {TEXT_COLORS.map(({ name, color }) => (
              <EditorBubbleItem
                key={`text-${name}`}
                onSelect={() => {
                  editor.commands.unsetColor();
                  if (color) editor.chain().focus().setColor(color).run();
                  setOpenMenu("none");
                }}
                className="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs hover:bg-accent"
              >
                <span className="flex items-center gap-2">
                  <span
                    className="inline-flex h-5 w-5 items-center justify-center rounded border border-border font-semibold"
                    style={{ color: color || "inherit" }}
                  >
                    A
                  </span>
                  {name}
                </span>
                {editor.isActive("textStyle", { color }) && <Check className="h-3 w-3 text-primary" />}
              </EditorBubbleItem>
            ))}
            <p className="mt-2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground border-t border-border/60 pt-2">
              Background
            </p>
            {HIGHLIGHT_COLORS.map(({ name, color }) => (
              <EditorBubbleItem
                key={`bg-${name}`}
                onSelect={() => {
                  editor.commands.unsetHighlight();
                  if (color) editor.chain().focus().setHighlight({ color }).run();
                  setOpenMenu("none");
                }}
                className="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs hover:bg-accent"
              >
                <span className="flex items-center gap-2">
                  <span
                    className="inline-flex h-5 w-5 items-center justify-center rounded border border-border font-semibold text-foreground"
                    style={{ backgroundColor: color || "transparent" }}
                  >
                    A
                  </span>
                  {name}
                </span>
                {editor.isActive("highlight", { color }) && <Check className="h-3 w-3 text-primary" />}
              </EditorBubbleItem>
            ))}
          </div>
        )}
      </div>
    </EditorBubble>
  );
}

function SelectedImageAltBar() {
  const { editor } = useEditor();
  if (!editor || !editor.isActive("image")) return null;
  const currentAlt = (editor.getAttributes("image").alt as string) || "";
  return (
    <div className="mt-3 flex items-center gap-2 rounded-lg border border-border/70 bg-muted/40 px-3 py-2">
      <span className="text-xs font-medium text-muted-foreground shrink-0">Image alt:</span>
      <Input
        className="h-7 text-xs bg-background"
        placeholder="Describe this image for SEO & accessibility..."
        value={currentAlt}
        onChange={(e) => {
          editor.chain().updateAttributes("image", { alt: e.target.value }).run();
        }}
      />
    </div>
  );
}

function EditorBridge({
  onReady,
  onWordCountChange,
}: {
  onReady?: (editor: EditorInstance) => void;
  onWordCountChange?: (counts: { words: number; chars: number }) => void;
}) {
  const { editor } = useEditor();
  const onReadyRef = useRef(onReady);
  const onWordCountRef = useRef(onWordCountChange);
  onReadyRef.current = onReady;
  onWordCountRef.current = onWordCountChange;

  useEffect(() => {
    if (!editor) return;
    onReadyRef.current?.(editor);
    const syncCounts = () => {
      const words = editor.storage.characterCount?.words?.() ?? 0;
      const chars = editor.storage.characterCount?.characters?.() ?? 0;
      onWordCountRef.current?.({ words, chars });
    };
    syncCounts();
    editor.on("update", syncCounts);
    return () => {
      editor.off("update", syncCounts);
    };
  }, [editor]);
  return null;
}

export default function NovelEditor({
  initialContent,
  onChange,
  onImageUpload,
  onOpenMediaLibrary,
  onEditorReady,
  onWordCountChange,
}: NovelEditorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const editorInstanceRef = useRef<EditorInstance | null>(null);
  const pendingEditorRef = useRef<{ editor: EditorInstance; from: number; to: number } | null>(null);

  const uploadFn = useMemo(
    () =>
      createImageUpload({
        validateFn: (file) => file.type.startsWith("image/") && file.size / 1024 / 1024 <= 8,
        onUpload: async (file) => {
          if (!onImageUpload) throw new Error("Image upload is not configured");
          return onImageUpload(file);
        },
      }),
    [onImageUpload],
  );

  const suggestionItems = useMemo(
    () =>
      createSuggestionItems([
        {
          title: "Text",
          description: "Just start typing with plain text.",
          searchTerms: ["p", "paragraph", "text"],
          icon: <Text className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).toggleNode("paragraph", "paragraph").run();
          },
        },
        {
          title: "To-do List",
          description: "Track tasks with a to-do list.",
          searchTerms: ["todo", "task", "list", "check", "checkbox"],
          icon: <CheckSquare className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).toggleTaskList().run();
          },
        },
        {
          title: "Heading 1",
          description: "Big section heading.",
          searchTerms: ["title", "big", "large", "h1"],
          icon: <Heading1 className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).setNode("heading", { level: 1 }).run();
          },
        },
        {
          title: "Heading 2",
          description: "Medium section heading.",
          searchTerms: ["subtitle", "medium", "h2"],
          icon: <Heading2 className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).setNode("heading", { level: 2 }).run();
          },
        },
        {
          title: "Heading 3",
          description: "Small section heading.",
          searchTerms: ["subtitle", "small", "h3"],
          icon: <Heading3 className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).setNode("heading", { level: 3 }).run();
          },
        },
        {
          title: "Bullet List",
          description: "Create a simple bullet list.",
          searchTerms: ["unordered", "point", "ul"],
          icon: <List className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).toggleBulletList().run();
          },
        },
        {
          title: "Numbered List",
          description: "Create a list with numbering.",
          searchTerms: ["ordered", "ol"],
          icon: <ListOrdered className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).toggleOrderedList().run();
          },
        },
        {
          title: "Quote",
          description: "Capture a quote.",
          searchTerms: ["blockquote", "quote"],
          icon: <Quote className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor
              .chain()
              .focus()
              .deleteRange(range)
              .toggleNode("paragraph", "paragraph")
              .toggleBlockquote()
              .run();
          },
        },
        {
          title: "Code",
          description: "Capture a code snippet.",
          searchTerms: ["codeblock", "pre", "snippet"],
          icon: <Code2 className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
          },
        },
        {
          title: "Image",
          description: "Upload an image from your computer.",
          searchTerms: ["photo", "picture", "media", "img", "upload"],
          icon: <ImageIcon className="h-4 w-4" />,
          command: ({ editor, range }) => {
            pendingEditorRef.current = { editor, from: range.from, to: range.to };
            editor.chain().focus().deleteRange(range).run();
            fileInputRef.current?.click();
          },
        },
        ...(onOpenMediaLibrary
          ? [
              {
                title: "Media Library",
                description: "Pick an existing image from library.",
                searchTerms: ["media", "library", "gallery", "image"],
                icon: <FolderOpen className="h-4 w-4" />,
                command: ({
                  editor,
                  range,
                }: {
                  editor: EditorInstance;
                  range: { from: number; to: number };
                }) => {
                  editor.chain().focus().deleteRange(range).run();
                  onOpenMediaLibrary((url, alt) => {
                    editor
                      .chain()
                      .focus()
                      .setImage({ src: url, alt: alt || "" })
                      .run();
                  });
                },
              },
            ]
          : []),
        {
          title: "Youtube",
          description: "Embed a Youtube video.",
          searchTerms: ["video", "youtube", "embed"],
          icon: <YoutubeIcon className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).run();
            const videoLink = window.prompt("Please enter YouTube Video Link");
            if (videoLink?.trim()) {
              editor.chain().focus().setYoutubeVideo({ src: videoLink.trim() }).run();
            }
          },
        },
        {
          title: "Twitter",
          description: "Embed a Tweet / X post.",
          searchTerms: ["twitter", "x", "tweet"],
          icon: <TwitterIcon className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).run();
            const tweetLink = window.prompt("Please enter X/Twitter status URL");
            if (tweetLink?.trim()) {
              editor.chain().focus().setTweet({ src: tweetLink.trim() }).run();
            }
          },
        },
        {
          title: "Math",
          description: "Insert inline LaTeX formula.",
          searchTerms: ["math", "latex", "katex", "formula"],
          icon: <Sigma className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).run();
            const latex = window.prompt("Enter LaTeX expression (e.g. E = mc^2)");
            if (latex?.trim()) {
              editor.chain().focus().setLatex({ latex: latex.trim() }).run();
            }
          },
        },
        {
          title: "Divider",
          description: "Insert a horizontal rule.",
          searchTerms: ["hr", "divider", "line", "separator"],
          icon: <Minus className="h-4 w-4" />,
          command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).setHorizontalRule().run();
          },
        },
      ]),
    [onOpenMediaLibrary],
  );

  const extensions = useMemo(
    () => [
      StarterKit.configure({
        horizontalRule: false,
        codeBlock: false,
        bulletList: { HTMLAttributes: { class: "list-disc list-outside leading-3 -mt-2" } },
        orderedList: { HTMLAttributes: { class: "list-decimal list-outside leading-3 -mt-2" } },
        listItem: { HTMLAttributes: { class: "leading-normal -mb-2" } },
        blockquote: { HTMLAttributes: { class: "border-l-4 border-primary pl-4" } },
        code: { HTMLAttributes: { class: "rounded-md bg-muted px-1.5 py-0.5 font-mono font-medium", spellcheck: "false" } },
        dropcursor: { color: "#DBEAFE", width: 4 },
        gapcursor: false,
      }),
      HorizontalRule,
      CodeBlockLowlight.configure({ lowlight }),
      Placeholder,
      TextStyle,
      Color,
      HighlightExtension,
      TiptapUnderline,
      TiptapLink.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { class: "text-primary underline underline-offset-4 cursor-pointer" },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      UpdatedImage.extend({
        addProseMirrorPlugins() {
          return [UploadImagesPlugin({ imageClass: "opacity-40 rounded-xl border border-border" })];
        },
      }).configure({
        allowBase64: false,
        HTMLAttributes: { class: "rounded-xl border border-border/60" },
      }),
      Youtube.configure({
        HTMLAttributes: { class: "w-full aspect-video rounded-xl" },
      }),
      Twitter.configure({
        HTMLAttributes: { class: "not-prose" },
      }),
      Mathematics.configure({
        HTMLAttributes: { class: "text-foreground rounded p-1 hover:bg-accent cursor-pointer" },
        katexOptions: { throwOnError: false },
      }),
      CharacterCount,
      GlobalDragHandle,
      CustomKeymap,
      Command.configure({
        suggestion: {
          items: () => suggestionItems,
          render: renderItems,
        },
      }),
    ],
    [suggestionItems],
  );

  const handleManualImagePick = async (file: File) => {
    if (!onImageUpload) return;
    const activeEditor = pendingEditorRef.current?.editor ?? editorInstanceRef.current;
    try {
      const url = await onImageUpload(file);
      const alt = window.prompt("Optional alt text for this image (SEO):", file.name.replace(/\.[^.]+$/, "")) ?? "";
      if (activeEditor) {
        activeEditor.chain().focus().setImage({ src: url, alt: alt.trim() }).run();
      }
    } finally {
      pendingEditorRef.current = null;
    }
  };

  return (
    <div className="relative novel-editor-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleManualImagePick(file);
          e.target.value = "";
        }}
      />

      <EditorRoot>
        <EditorContent
          immediatelyRender={false}
          initialContent={initialContent || undefined}
          extensions={extensions}
          className="min-h-[420px] w-full"
          slotAfter={<ImageResizer />}
          editorProps={{
            handleDOMEvents: {
              keydown: (_view, event) => handleCommandNavigation(event),
            },
            handlePaste: (view, event) => handleImagePaste(view, event, uploadFn),
            handleDrop: (view, event, _slice, moved) => handleImageDrop(view, event, moved, uploadFn),
            attributes: {
              class:
                "novel-prose prose prose-lg max-w-none text-foreground focus:outline-none min-h-[380px] py-1",
            },
          }}
          onUpdate={({ editor }) => {
            onChange(editor.getJSON());
          }}
        >
          <EditorBridge
            onReady={(ed) => {
              editorInstanceRef.current = ed;
              onEditorReady?.(ed);
            }}
            onWordCountChange={onWordCountChange}
          />
          <SelectedImageAltBar />
          <BubbleToolbar />
          <EditorCommand className="z-50 h-auto max-h-[340px] w-72 overflow-y-auto rounded-xl border border-border bg-popover p-1.5 shadow-elevated transition-all">
            <EditorCommandEmpty className="px-2 py-3 text-center text-xs text-muted-foreground">
              No results
            </EditorCommandEmpty>
            <EditorCommandList>
              {suggestionItems.map((item) => (
                <EditorCommandItem
                  key={item.title}
                  value={item.title}
                  keywords={item.searchTerms}
                  onCommand={(val) => item.command?.(val)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-accent aria-selected:bg-accent cursor-pointer"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-background">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium leading-none text-foreground">{item.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground truncate">{item.description}</p>
                  </div>
                </EditorCommandItem>
              ))}
            </EditorCommandList>
          </EditorCommand>
        </EditorContent>
      </EditorRoot>
    </div>
  );
}
