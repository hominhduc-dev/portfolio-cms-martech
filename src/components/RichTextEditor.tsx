import { useEffect, useMemo, useState } from "react";
import { EditorContent, BubbleMenu, useEditor, type JSONContent } from "@tiptap/react";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Youtube from "@tiptap/extension-youtube";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
    extensions: [StarterKit, Heading.configure({ levels: [2, 3] }), Underline, Link, Image, Youtube.configure({})],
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
  const [showYoutubeMenu, setShowYoutubeMenu] = useState(false);
  const [showImageMenu, setShowImageMenu] = useState(false);
  const [bubbleLinkOpen, setBubbleLinkOpen] = useState(false);
  const [bubbleLinkValue, setBubbleLinkValue] = useState("");
  const [showHeadingMenu, setShowHeadingMenu] = useState(false);
  const [showBubbleHeadingMenu, setShowBubbleHeadingMenu] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: false }),
      Heading.configure({ levels: [1, 2, 3] }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true }),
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
        const ytRegex = /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i;
        if (ytRegex.test(text)) {
          editor?.chain().focus().setYoutubeVideo({ src: text }).run();
          return true;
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
    editor.commands.setContent(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  if (!editor) return null;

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

  const applyBubbleLink = () => {
    const url = bubbleLinkValue.trim();
    if (!url) {
      editor.chain().focus().unsetLink().run();
    } else {
      editor.chain().focus().setLink({ href: url }).run();
    }
    setBubbleLinkOpen(false);
    setBubbleLinkValue("");
  };

  const insertImageFromUrl = () => {
    const url = imageInput.trim();
    if (!url) return;
    editor.chain().focus().setImage({ src: url }).run();
    setImageInput("");
    setShowImageMenu(false);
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
        setShowImageMenu(false);
      }
    };
    picker.click();
  };

  const addYoutube = () => {
    const url = youtubeInput.trim();
    if (!url) return;
    editor.chain().focus().setYoutubeVideo({ src: url }).run();
    setYoutubeInput("");
    setShowYoutubeMenu(false);
  };

  return (
    <div className="rounded-xl border border-border/60 bg-card shadow-card">
      <div className="flex items-center flex-wrap gap-2 border-b border-border/60 px-3 py-2">
        <div className="relative">
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowHeadingMenu((v) => !v)}>
            {currentHeadingLabel()}
          </Button>
          {showHeadingMenu && (
            <div className="absolute z-30 mt-1 w-32 rounded-lg border border-border bg-card p-1 shadow-card">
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
        <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleBold().run()}>
          Bold
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleItalic().run()}>
          Italic
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleUnderline().run()}>
          Underline
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleStrike().run()}>
          Strike
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleCode().run()}>
          Code
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
          Code block
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleBulletList().run()}>
          Bullets
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          Numbered
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleBlockquote().run()}>
          Quote
        </Button>
        <div className="relative">
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowLinkMenu((v) => !v)}>
            Link
          </Button>
          {showLinkMenu && (
            <div className="absolute z-30 mt-1 w-56 rounded-lg border border-border bg-card p-2 shadow-card">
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
        </div>
        <div className="relative">
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowImageMenu((v) => !v)}>
            Image
          </Button>
          {showImageMenu && (
            <div className="absolute z-30 mt-1 w-64 rounded-lg border border-border bg-card p-2 shadow-card">
              <Input
                className="h-8 text-xs"
                placeholder="https://image-url"
                value={imageInput}
                onChange={(e) => setImageInput(e.target.value)}
              />
              <div className="mt-2 flex gap-2">
                <Button type="button" size="sm" onClick={insertImageFromUrl} className="flex-1">
                  Insert
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setImageInput("");
                    setShowImageMenu(false);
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
                  className="mt-2 w-full"
                  onClick={uploadImageFromDevice}
                >
                  Upload from device
                </Button>
              )}
            </div>
          )}
        </div>
        <div className="relative">
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowYoutubeMenu((v) => !v)}>
            YouTube
          </Button>
          {showYoutubeMenu && (
            <div className="absolute z-30 mt-1 w-64 rounded-lg border border-border bg-card p-2 shadow-card">
              <Input
                className="h-8 text-xs"
                placeholder="YouTube URL"
                value={youtubeInput}
                onChange={(e) => setYoutubeInput(e.target.value)}
              />
              <div className="mt-2 flex gap-2">
                <Button type="button" size="sm" onClick={addYoutube} className="flex-1">
                  Embed
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setYoutubeInput("");
                    setShowYoutubeMenu(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="px-4 py-3 relative">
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

      <BubbleMenu editor={editor} tippyOptions={{ duration: 150 }}>
        <div className="flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 shadow-sm relative">
          <div className="relative">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowBubbleHeadingMenu((v) => !v)}>
              {currentHeadingLabel()}
            </Button>
            {showBubbleHeadingMenu && (
              <div className="absolute z-40 mt-1 w-32 rounded-lg border border-border bg-card p-1 shadow-card">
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
                    onClick={() => {
                      applyHeading(item.level as any);
                      setShowBubbleHeadingMenu(false);
                    }}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            )}
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleBold().run()}>
            Bold
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleItalic().run()}>
            Italic
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            Underline
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleStrike().run()}>
            Strike
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setBubbleLinkOpen((v) => !v)}>
            Link
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleBlockquote().run()}>
            Quote
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleCode().run()}>
            Code
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
            Code block
          </Button>
          {bubbleLinkOpen && (
            <div className="absolute -bottom-14 left-0 z-40 w-56 rounded-lg border border-border bg-card p-2 shadow-card">
              <Input
                className="h-8 text-xs"
                placeholder="https://"
                value={bubbleLinkValue}
                onChange={(e) => setBubbleLinkValue(e.target.value)}
              />
              <div className="mt-2 flex gap-2">
                <Button type="button" size="sm" onClick={applyBubbleLink} className="flex-1">
                  Apply
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    editor.chain().focus().unsetLink().run();
                    setBubbleLinkValue("");
                    setBubbleLinkOpen(false);
                  }}
                >
                  Clear
                </Button>
              </div>
            </div>
          )}
        </div>
      </BubbleMenu>
    </div>
  );
};

export default RichTextEditor;
