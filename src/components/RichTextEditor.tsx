import { useEffect, useMemo, useState } from "react";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Youtube from "@tiptap/extension-youtube";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import TextAlign from "@tiptap/extension-text-align";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  ChevronDown,
  Code,
  Code2,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Plus,
  Quote,
  Redo2,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
  Youtube as YoutubeIcon,
} from "lucide-react";

type RichTextEditorProps = {
  value?: JSONContent | null;
  onChange: (json: JSONContent) => void;
  placeholder?: string;
  onImageUpload?: (file: File) => Promise<string>;
};

const debounce = (fn: (...args: any[]) => void, delay: number) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...args: any[]) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

export const getHtmlFromJson = (json: JSONContent) => {
  const temp = new Editor({
    extensions: [
      StarterKit.configure({ heading: false }),
      Heading.configure({ levels: [1, 2, 3] }),
      Underline,
      Link,
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Image,
      Youtube.configure({}),
    ],
    content: json,
    editable: false,
  });
  const html = temp.getHTML();
  temp.destroy();
  return html;
};

const RichTextEditor = ({ value, onChange, placeholder, onImageUpload }: RichTextEditorProps) => {
  const debouncedOnChange = useMemo(() => debounce(onChange, 600), [onChange]);
  const [linkInput, setLinkInput] = useState("");
  const [youtubeInput, setYoutubeInput] = useState("");
  const [imageInput, setImageInput] = useState("");
  const [showLinkMenu, setShowLinkMenu] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showHeadingMenu, setShowHeadingMenu] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: false }),
      Heading.configure({ levels: [1, 2, 3] }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Image.configure({ allowBase64: false }),
      Youtube.configure({
        HTMLAttributes: { class: "rounded-lg my-4 w-full aspect-video" },
      }),
    ],
    content: value || { type: "doc", content: [] },
    autofocus: true,
    editorProps: {
      attributes: {
        class: "prose prose-sm md:prose-lg max-w-none min-h-[240px] focus:outline-none rte-content",
      },
      handlePaste: (view, event) => {
        const text = event.clipboardData?.getData("text/plain") || "";
        const html = event.clipboardData?.getData("text/html") || "";
        const ytRegex = /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i;
        const imageRegex = /^https?:\/\/\S+\.(png|jpe?g|gif|webp|avif|svg)(\?\S*)?$/i;
        if (ytRegex.test(text)) {
          editor?.chain().focus().setYoutubeVideo({ src: text }).run();
          return true;
        }
        if (imageRegex.test(text.trim())) {
          editor?.chain().focus().setImage({ src: text.trim() }).run();
          return true;
        }
        if (html) {
          const match = html.match(/<img[^>]*src=["']([^"']+)["']/i);
          const src = match?.[1];
          if (src && imageRegex.test(src)) {
            editor?.chain().focus().setImage({ src }).run();
            return true;
          }
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      debouncedOnChange(editor.getJSON());
    },
  });

  useEffect(() => {
    if (!editor || !value) return;
    if (editor.isFocused) return;
    const current = editor.getJSON();
    if (JSON.stringify(current) === JSON.stringify(value)) return;
    editor.commands.setContent(value);
  }, [editor, value]);

  if (!editor) return null;

  const iconButtonClasses = (active?: boolean) =>
    cn("h-8 w-8", active && "bg-primary/15 text-primary");

  const applyLink = () => {
    const url = linkInput.trim();
    if (!url) {
      editor.chain().focus().unsetLink().run();
      setShowLinkMenu(false);
      return;
    }
    editor.chain().focus().setLink({ href: url }).run();
    setLinkInput("");
    setShowLinkMenu(false);
  };

  const applyHeading = (level: 1 | 2 | 3 | "paragraph") => {
    if (level === "paragraph") {
      editor.chain().focus().setParagraph().run();
    } else {
      editor.chain().focus().toggleHeading({ level }).run();
    }
    setShowHeadingMenu(false);
  };

  const currentHeadingLabel = () => {
    if (editor.isActive("heading", { level: 1 })) return "H1";
    if (editor.isActive("heading", { level: 2 })) return "H2";
    if (editor.isActive("heading", { level: 3 })) return "H3";
    return "Body";
  };

  const insertImageFromUrl = () => {
    const url = imageInput.trim();
    if (!url) return;
    editor.chain().focus().setImage({ src: url }).run();
    setImageInput("");
    setShowAddMenu(false);
  };

  const uploadImageFromDevice = () => {
    if (!onImageUpload) return;
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = "image/*";
    picker.onchange = async () => {
      const file = picker.files?.[0];
      if (file) {
        const url = await onImageUpload(file);
        editor.chain().focus().setImage({ src: url }).run();
        setShowAddMenu(false);
      }
    };
    picker.click();
  };

  const addYoutube = () => {
    const url = youtubeInput.trim();
    if (!url) return;
    editor.chain().focus().setYoutubeVideo({ src: url }).run();
    setYoutubeInput("");
    setShowAddMenu(false);
  };

  return (
    <div className="rounded-xl border border-border/60 bg-card shadow-card">
      <div className="rte-toolbar sticky top-20 z-20 flex flex-wrap items-center gap-1 border-b border-border/60 bg-secondary/80 backdrop-blur px-2 py-2">
        <div className="flex items-center gap-1 pr-2 border-r border-border/50">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses()}
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            aria-label="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses()}
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            aria-label="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </Button>
        </div>

        <div className="relative flex items-center gap-1 pr-2 border-r border-border/50">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs"
            onClick={() => setShowHeadingMenu((v) => !v)}
          >
            {currentHeadingLabel()}
            <ChevronDown className="h-3 w-3" />
          </Button>
          {showHeadingMenu && (
            <div
              className="absolute left-0 top-full z-30 mt-2 w-32 rounded-lg border border-border bg-card p-1 shadow-card"
              onMouseLeave={() => setShowHeadingMenu(false)}
            >
              {[
                { label: "Body", level: "paragraph" as const },
                { label: "H1", level: 1 as const },
                { label: "H2", level: 2 as const },
                { label: "H3", level: 3 as const },
              ].map((item) => (
                <Button
                  key={item.label}
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start"
                  onClick={() => applyHeading(item.level)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 pr-2 border-r border-border/50">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive("bold"))}
            onClick={() => editor.chain().focus().toggleBold().run()}
            aria-label="Bold"
          >
            <Bold className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive("italic"))}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            aria-label="Italic"
          >
            <Italic className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive("underline"))}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            aria-label="Underline"
          >
            <UnderlineIcon className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive("strike"))}
            onClick={() => editor.chain().focus().toggleStrike().run()}
            aria-label="Strikethrough"
          >
            <Strikethrough className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive("code"))}
            onClick={() => editor.chain().focus().toggleCode().run()}
            aria-label="Inline code"
          >
            <Code className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive("codeBlock"))}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            aria-label="Code block"
          >
            <Code2 className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-1 pr-2 border-r border-border/50">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive("bulletList"))}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            aria-label="Bullet list"
          >
            <List className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive("orderedList"))}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            aria-label="Ordered list"
          >
            <ListOrdered className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive("taskList"))}
            onClick={() => editor.chain().focus().toggleTaskList().run()}
            aria-label="Checklist"
          >
            <CheckSquare className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive("blockquote"))}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            aria-label="Quote"
          >
            <Quote className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-1 pr-2 border-r border-border/50">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive({ textAlign: "left" }))}
            onClick={() => editor.chain().focus().setTextAlign("left").run()}
            aria-label="Align left"
          >
            <AlignLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive({ textAlign: "center" }))}
            onClick={() => editor.chain().focus().setTextAlign("center").run()}
            aria-label="Align center"
          >
            <AlignCenter className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive({ textAlign: "right" }))}
            onClick={() => editor.chain().focus().setTextAlign("right").run()}
            aria-label="Align right"
          >
            <AlignRight className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive({ textAlign: "justify" }))}
            onClick={() => editor.chain().focus().setTextAlign("justify").run()}
            aria-label="Justify"
          >
            <AlignJustify className="h-4 w-4" />
          </Button>
        </div>

        <div className="relative flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={iconButtonClasses(editor.isActive("link"))}
            onClick={() => setShowLinkMenu((v) => !v)}
            aria-label="Link"
          >
            <Link2 className="h-4 w-4" />
          </Button>
          {showLinkMenu && (
            <div className="absolute left-0 top-full z-30 mt-2 w-60 rounded-lg border border-border bg-card p-2 shadow-card">
              <Input
                className="h-8 text-xs"
                placeholder="https://"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
              />
              <div className="mt-2 flex gap-2">
                <Button type="button" size="sm" onClick={applyLink} className="flex-1">
                  Apply
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    editor.chain().focus().unsetLink().run();
                    setLinkInput("");
                    setShowLinkMenu(false);
                  }}
                >
                  Clear
                </Button>
              </div>
            </div>
          )}
          <div className="relative">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs"
              onClick={() => setShowAddMenu((v) => !v)}
            >
              <Plus className="h-4 w-4" />
              Add
            </Button>
            {showAddMenu && (
              <div className="absolute right-0 top-full z-30 mt-2 w-72 rounded-lg border border-border bg-card p-3 shadow-card">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                    <ImageIcon className="h-4 w-4 text-primary" />
                    Image
                  </div>
                  <Input
                    className="h-8 text-xs"
                    placeholder="https://image-url"
                    value={imageInput}
                    onChange={(e) => setImageInput(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <Button type="button" size="sm" onClick={insertImageFromUrl} className="flex-1">
                      Insert
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setImageInput("");
                        setShowAddMenu(false);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                  {onImageUpload && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={uploadImageFromDevice}
                    >
                      Upload from device
                    </Button>
                  )}
                </div>
                <div className="mt-3 border-t border-border/60 pt-3 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                    <YoutubeIcon className="h-4 w-4 text-primary" />
                    YouTube
                  </div>
                  <Input
                    className="h-8 text-xs"
                    placeholder="YouTube URL"
                    value={youtubeInput}
                    onChange={(e) => setYoutubeInput(e.target.value)}
                  />
                  <Button type="button" size="sm" onClick={addYoutube} className="w-full">
                    Embed
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="rte-surface px-4 py-3 relative">
        <EditorContent editor={editor} />
        {placeholder && !editor.getText().length && (
          <div
            className="absolute top-3 left-4 text-muted-foreground/60 select-none pointer-events-none space-y-2"
            aria-hidden="true"
          >
            <p className="text-2xl font-semibold">Post title…</p>
            <p className="text-base">Subtitle or excerpt…</p>
          </div>
        )}
      </div>

    </div>
  );
};

export default RichTextEditor;
