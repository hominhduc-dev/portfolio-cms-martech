"use client";

import { useEffect, useState, useRef } from "react";
import { ArrowDown, ArrowUp, GripVertical, Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  landingSchema,
  themeSchema,
  names,
  normalizeLanding,
  tools,
  type Draft,
  type Landing,
  type Section,
  type ClientReview,
} from "@/lib/landing";
import LandingPage, { type Highlight } from "./LandingPage";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Button } from "./ui/button";

type Field = Exclude<keyof Landing["content"], "clientReviews">;
type Panel = Section | "identity" | "footer" | "seo";
const fields: Record<Panel, Field[]> = {
  identity: ["brand", "logoUrl", "contactButton"],
  hero: [
    "greeting",
    "firstName",
    "lastName",
    "discipline",
    "specialty",
    "heroSubtitle",
    "aboutImageUrl",
    "signature",
    "caption",
    "experienceText",
    "experienceLink",
    "freelanceText",
    "freelanceLink",
  ],
  toolkit: ["toolkitLabel"],
  about: [
    "aboutBadge",
    "aboutTitle",
    "aboutDescription",
    "aboutJobTitle",
    "heroPrimaryText",
    "heroPrimaryLink",
    "heroSecondaryText",
    "heroSecondaryLink",
  ],
  services: [
    "servicesLabel",
    "servicesTitle",
    "servicesAccent",
    "servicesIntro",
    "workflowUrl",
  ],
  journey: ["journeyLabel", "journeyTitle", "journeyIntro"],
  insights: [
    "insightsLabel",
    "insightsTitle",
    "insightsAccent",
    "articlesText",
  ],
  cta: [
    "ctaTitle",
    "ctaSubtitle",
    "ctaPrimaryText",
    "ctaPrimaryLink",
    "ctaSecondaryText",
    "ctaSecondaryLink",
  ],
  contact: [
    "contactLabel",
    "contactTitle",
    "contactAccent",
    "contactIntro",
    "nameLabel",
    "nameHint",
    "emailLabel",
    "emailHint",
    "messageLabel",
    "messageHint",
    "submitText",
  ],
  footer: ["footerLine", "copyright"],
  seo: ["heroTitle", "heroHighlight", "seoDescription"],
};
const labels: Partial<Record<Field, string>> = {
  heroTitle: "Home page title · e.g. Nhan Ho",
  heroHighlight: "Home page title, continued · e.g. — AI Automation Engineer",
  seoDescription: "Meta description (optional)",
  aboutImageUrl: "Portrait URL",
  aboutDescription: "Biography · one paragraph per line",
  workflowUrl: "Illustration URL (optional)",
  heroPrimaryText: "Primary button",
  heroSecondaryText: "Secondary button",
  heroPrimaryLink: "Primary link",
  heroSecondaryLink: "Secondary link",
  aboutJobTitle: "Job title · caption, hidden H1 text and schema",
  logoUrl: "Logo URL (optional)",
  heroSubtitle: "Introduction",
};
const label = (key: string) =>
  labels[key as Field] ||
  (key[0].toUpperCase() + key.slice(1))
    .replace(/(\w)([A-Z])/g, "$1 $2")
    .replace(/Url$/, "URL");
const message = (error: unknown) =>
  error instanceof Error ? error.message : "Request failed";
export const storageKey = "landing-draft-v1";

function move<T>(list: T[], from: number, to: number) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
function Controls({
  index,
  size,
  reorder,
  remove,
}: {
  index: number;
  size: number;
  reorder: (to: number) => void;
  remove?: () => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        size="icon"
        variant="ghost"
        aria-label="Move up"
        disabled={!index}
        onClick={() => reorder(index - 1)}
      >
        <ArrowUp size={16} />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Move down"
        disabled={index === size - 1}
        onClick={() => reorder(index + 1)}
      >
        <ArrowDown size={16} />
      </Button>
      {remove && (
        <Button
          size="icon"
          variant="ghost"
          aria-label="Remove"
          onClick={remove}
        >
          <Trash2 size={16} />
        </Button>
      )}
    </div>
  );
}

export default function LandingEditor({
  onDirtyChange,
  onOpenMediaPicker,
}: {
  onDirtyChange?: (dirty: boolean) => void;
  onOpenMediaPicker?: (onPick: (url: string) => void) => void;
} = {}) {
  const [draft, setDraft] = useState<Draft>();
  const [saved, setSaved] = useState<Draft>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [posts, setPosts] = useState<Highlight[]>([]);
  const [preview, setPreview] = useState<Landing>();
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<number | null>(null);
  const saveRef = useRef<() => void>(() => {});

  async function load() {
    setBusy(true);
    setError("");
    try {
      const raw = await apiFetch<Draft>("/admin/site/studio", {
        cache: "no-store",
      });
      const next = { ...normalizeLanding(raw), revision: raw.revision };
      setConflict(false);
      setSaved(next);
      setDraft(next);
      const local = sessionStorage.getItem(storageKey);
      if (local) {
        const value = JSON.parse(local);
        if (value.revision === next.revision) {
          setDraft({ ...value, design: { ...next.design, ...value.design } });
          setNotice("Restored your unpublished changes from this tab.");
        } else
          setNotice(
            "Another version has been published. Showing the current page.",
          );
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (!preview) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.showModal();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [preview]);
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  useEffect(() => {
    if (!draft || !saved) return;
    try {
      if (dirty) sessionStorage.setItem(storageKey, JSON.stringify(draft));
      else sessionStorage.removeItem(storageKey);
    } catch {
      setError(
        "Browser storage is unavailable. Keep this page open until you publish.",
      );
    }
  }, [draft, saved, dirty]);

  if (!draft)
    return (
      <div role="status">
        {error || "Loading landing content…"}{" "}
        {error && <Button onClick={load}>Retry</Button>}
      </div>
    );
  const { content, design } = draft;
  const reviews = content.clientReviews ?? [];
  const updateReviews = (clientReviews: ClientReview[]) =>
    change({ content: { ...content, clientReviews } });
  function change(patch: Partial<Draft>) {
    setNotice("");
    setError("");
    setDraft((prev) => ({ ...prev!, ...patch }));
  }
  const layout = (patch: Partial<Landing["design"]>) =>
    change({ design: { ...design, ...patch } });
  function toggle(list: "hidden" | "still", id: Section) {
    layout({
      [list]: design[list].includes(id)
        ? design[list].filter((k) => k !== id)
        : [...design[list], id],
    });
  }
  function checked() {
    const parsed = landingSchema.safeParse(draft);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(issue.path.join(" / ") + " — " + issue.message);
      return;
    }
    setError("");
    return { ...parsed.data, revision: draft!.revision };
  }
  async function openPreview() {
    const validated = checked();
    if (!validated) return;
    setBusy(true);
    try {
      if (!design.hidden.includes("insights")) {
        const result = await apiFetch<{ data: Highlight[] }>(
          "/posts?summary=1&pageSize=" + design.postCount,
        );
        setPosts(result.data);
      }
      setPreview(validated);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function publish() {
    const payload = checked();
    if (
      !payload ||
      !confirm(
        "Publish all changes, including removed cards, to the live site?",
      )
    )
      return;
    setBusy(true);
    try {
      const result = await apiFetch<Draft>("/admin/site/studio", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      const next = { revision: result.revision, ...normalizeLanding(result) };
      setSaved(next);
      setDraft(next);
      setNotice("Published. Open the homepage to see your changes.");
    } catch (e) {
      setError(message(e));
      setConflict(/Reload before publishing/.test(message(e)));
    } finally {
      setBusy(false);
    }
  }
  saveRef.current = () => {
    if (!busy && dirty) {
      void publish();
    } else if (!busy && !dirty) {
      setNotice("No unpublished changes.");
    }
  };
  async function upload(key: Field, file: File) {
    const body = new FormData();
    body.append("file", file);
    setBusy(true);
    try {
      const { url } = await apiFetch<{ url: string }>("/admin/upload", {
        method: "POST",
        body,
      });
      change({ content: { ...content, [key]: url } });
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  function inputs(id: Panel) {
    return (
      <div className="grid sm:grid-cols-2 gap-4 mt-4">
        {fields[id].map((key) => {
          const long = /Description|Intro|Subtitle/.test(key);
          const value = content[key];
          const props = {
            value: Array.isArray(value) ? value.join("\n") : value,
            onChange: (
              event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
            ) => {
              const v = event.target.value;
              change({
                content: {
                  ...content,
                  [key]: key === "aboutDescription" ? v.split("\n") : v,
                },
              });
            },
          };
          return (
            <div key={key} className={long ? "sm:col-span-2" : ""}>
              <label className="text-sm font-medium">
                {label(key)}
                {long ? (
                  <Textarea
                    {...props}
                    rows={key === "aboutDescription" ? 6 : 3}
                  />
                ) : (
                  <Input {...props} />
                )}
              </label>
              {key.endsWith("Url") && (
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <input
                    className="text-xs max-w-full"
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
                    aria-label={"Upload " + key}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void upload(key, f);
                    }}
                  />
                  {onOpenMediaPicker && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onOpenMediaPicker((url) =>
                          change({ content: { ...content, [key]: url } }),
                        )
                      }
                    >
                      Media library
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }
  function links(list: "menu" | "footer") {
    const rows = design[list];
    return (
      <div className="space-y-2 mt-4">
        {rows.map((row, i) => (
          <div className="flex flex-wrap gap-2 items-center" key={i}>
            {(["label", "href"] as const).map((key) => (
              <Input
                className="flex-1 min-w-28"
                key={key}
                aria-label={list + " " + key + " " + (i + 1)}
                value={row[key]}
                onChange={(e) =>
                  layout({
                    [list]: rows.map((r, j) =>
                      i === j ? { ...r, [key]: e.target.value } : r,
                    ),
                  })
                }
              />
            ))}
            <Controls
              index={i}
              size={rows.length}
              reorder={(to) => layout({ [list]: move(rows, i, to) })}
              remove={() => layout({ [list]: rows.filter((_, j) => j !== i) })}
            />
          </div>
        ))}
        <Button
          variant="outline"
          disabled={rows.length >= 10}
          onClick={() =>
            layout({ [list]: [...rows, { label: "New link", href: "/" }] })
          }
        >
          Add link
        </Button>
      </div>
    );
  }
  function cards(list: "services" | "journey") {
    const rows = draft![list];
    return (
      <div className="space-y-3 mt-5">
        {rows.map((row, i) => {
          const patch = (value: object) =>
            change({
              [list]: rows.map((r, j) => (j === i ? { ...r, ...value } : r)),
            });
          return (
            <div
              key={row.id ?? "new" + i}
              className="bg-background border rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <label>
                  <input
                    type="checkbox"
                    checked={row.published}
                    onChange={() => patch({ published: !row.published })}
                  />{" "}
                  Published
                </label>
                <Controls
                  index={i}
                  size={rows.length}
                  reorder={(to) => change({ [list]: move([...rows], i, to) })}
                  remove={() =>
                    change({ [list]: rows.filter((_, j) => i !== j) })
                  }
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {(list === "services"
                  ? ["title", "icon"]
                  : ["title", "category", "subtitle"]
                ).map((key) => (
                  <label key={key}>
                    {label(key)}
                    <Input
                      list={key === "icon" ? "services-icons" : undefined}
                      value={row[key] ?? ""}
                      onChange={(e) => patch({ [key]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
              <label>
                Description
                <Textarea
                  value={row.description ?? ""}
                  onChange={(e) => patch({ description: e.target.value })}
                />
              </label>
            </div>
          );
        })}
        <datalist id={list + "-icons"}>
          {["workflow", "ai", "database", "code", "mail"].map((icon) => (
            <option key={icon}>{icon}</option>
          ))}
        </datalist>
        <Button
          variant="outline"
          onClick={() =>
            change({
              [list]: [
                ...rows,
                { title: "", description: "", published: true },
              ],
            })
          }
        >
          Add {list === "services" ? "service" : "milestone"}
        </Button>
      </div>
    );
  }
  return (
    <section className="space-y-4 min-w-0">
      <div className="md:sticky top-24 z-20 bg-card border shadow-sm p-4 rounded-xl space-y-2">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="flex-1 min-w-36">
            <h2 className="font-bold text-xl">Landing content</h2>
            <p className="text-xs text-muted-foreground">
              {busy
                ? "Working…"
                : dirty
                  ? "Unpublished changes"
                  : "Published version"}
            </p>
          </div>
          <Button
            variant="ghost"
            disabled={busy || !dirty}
            onClick={() => {
              if (confirm("Discard your draft?")) {
                setDraft(saved);
                setError("");
                setNotice("");
              }
            }}
          >
            Discard
          </Button>
          <Button variant="outline" disabled={busy} onClick={openPreview}>
            Preview
          </Button>
          <Button disabled={busy || !dirty} onClick={publish}>
            Publish
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        {conflict && (
          <Button
            variant="outline"
            onClick={() => {
              if (
                confirm(
                  "Discard this draft and load the latest published version?",
                )
              ) {
                sessionStorage.removeItem(storageKey);
                void load();
              }
            }}
          >
            Reload published version
          </Button>
        )}
        {notice && (
          <p role="status" className="text-sm">
            {notice}{" "}
            <a className="underline" href="/" target="_blank" rel="noreferrer">
              Open homepage ↗
            </a>
          </p>
        )}
      </div>
      <fieldset disabled={busy} className="space-y-3 min-w-0 text-sm">
        <details className="rounded-xl border p-4 bg-card">
          <summary className="cursor-pointer font-semibold">
            Appearance & navigation
          </summary>
          <div className="mt-5 space-y-2">
            <label htmlFor="default-theme" className="block font-medium">Default theme</label>
            <select
              id="default-theme"
              className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-foreground"
              value={design.defaultTheme}
              onChange={(e) => layout({ defaultTheme: themeSchema.parse(e.target.value) })}
              aria-describedby="theme-hint"
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System (match device)</option>
            </select>
            <p id="theme-hint" className="text-xs text-muted-foreground">
              Applies across the site after publishing. Visitors who chose a theme keep their preference.
            </p>
          </div>
          <div className="flex flex-wrap gap-5 my-5 items-center">
            {(["light", "dark"] as const).map((k) => (
              <label key={k} className="flex items-center gap-2">
                {label(k)} accent
                <input
                  type="color"
                  value={design[k]}
                  onChange={(e) => layout({ [k]: e.target.value })}
                />
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={design.motion}
                onChange={() => layout({ motion: !design.motion })}
              />{" "}
              Animations
            </label>
            <label>
              <input
                type="checkbox"
                checked={design.showHeader}
                onChange={() => layout({ showHeader: !design.showHeader })}
              />{" "}
              Show header
            </label>
          </div>
          {inputs("identity")}
          {links("menu")}
          <p className="text-xs text-muted-foreground mt-3">
            Uploaded images enter the media library immediately. The page
            changes only when published.
          </p>
        </details>
        <details className="rounded-xl border p-4 bg-card">
          <summary className="cursor-pointer font-semibold">
            Search & social metadata
          </summary>
          {inputs("seo")}
        </details>
        <h3 className="font-semibold text-lg pt-3">Page sections</h3>
        <p className="text-muted-foreground">
          Drag the grip or use the arrows to reorder. Open a section to edit its
          content.
        </p>
        {design.order.map((id, i) => (
          <div
            key={id}
            className="bg-card rounded-xl border p-4"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (drag.current !== null)
                layout({ order: move(design.order, drag.current, i) });
              drag.current = null;
            }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <span
                draggable
                className="cursor-grab p-1"
                onDragStart={(e) => {
                  drag.current = i;
                  e.dataTransfer.setData("text/plain", id);
                }}
                onDragEnd={() => {
                  drag.current = null;
                }}
              >
                <GripVertical size={17} />
              </span>
              <span className="text-muted-foreground font-mono">
                {String(i + 1).padStart(2, "0")}
              </span>
              <label className="ml-auto">
                <input
                  type="checkbox"
                  checked={!design.hidden.includes(id)}
                  onChange={() => toggle("hidden", id)}
                />{" "}
                Visible
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={design.motion && !design.still.includes(id)}
                  disabled={!design.motion}
                  onChange={() => toggle("still", id)}
                />{" "}
                Animate
              </label>
              <Controls
                index={i}
                size={design.order.length}
                reorder={(to) => layout({ order: move(design.order, i, to) })}
              />
            </div>
            <details>
              <summary className="cursor-pointer text-base font-semibold">
                {names[id]}
              </summary>
              {inputs(id)}
              {id === "contact" && (
                <fieldset className="mt-6 space-y-4 rounded-xl border p-4">
                  <legend className="px-2 font-semibold">What clients say</legend>
                  <p className="text-sm text-muted-foreground">
                    Paste the original Upwork, X, Facebook, or other public review link and enter the quote.
                  </p>
                  {reviews.map((review, index) => (
                    <fieldset key={index} className="space-y-3 rounded-lg border p-3">
                      <legend className="px-2">Review {index + 1}</legend>
                      {([
                        ["name", "Client name"],
                        ["url", "Original review link"],
                        ["quote", "Review text"],
                      ] as const).map(([field, title]) => {
                        const Control = field === "quote" ? Textarea : Input;
                        return (
                          <label key={field} className="block text-sm font-medium">
                            {title}
                            <Control
                              value={review[field]}
                              onChange={(event) => updateReviews(reviews.map((row, i) =>
                                i === index ? { ...row, [field]: event.target.value } : row,
                              ))}
                            />
                          </label>
                        );
                      })}
                      <Button type="button" variant="outline" onClick={() => updateReviews(reviews.filter((_, i) => i !== index))}>
                        Remove review
                      </Button>
                    </fieldset>
                  ))}
                  <Button type="button" variant="outline" disabled={reviews.length >= 20}
                    onClick={() => updateReviews([...reviews, { name: "", quote: "", url: "" }])}>
                    Add review
                  </Button>
                </fieldset>
              )}
              {(id === "services" || id === "journey") && cards(id)}
              {id === "insights" && (
                <label>
                  Article limit · {design.postCount}
                  <input
                    className="block w-full"
                    type="range"
                    min="1"
                    max="10"
                    value={design.postCount}
                    onChange={(e) =>
                      layout({ postCount: e.target.valueAsNumber })
                    }
                  />
                </label>
              )}
              {id === "toolkit" && (
                <div className="mt-4 space-y-2">
                  <label>
                    Seconds per loop · {design.speed}
                    <input
                      className="block w-full"
                      type="range"
                      min="8"
                      max="90"
                      value={design.speed}
                      onChange={(e) =>
                        layout({ speed: e.target.valueAsNumber })
                      }
                    />
                  </label>
                  {design.tools.map((tool, j) => (
                    <div
                      key={tool}
                      className="flex justify-between items-center"
                    >
                      {tool}
                      <Controls
                        index={j}
                        size={design.tools.length}
                        reorder={(to) =>
                          layout({ tools: move(design.tools, j, to) })
                        }
                        remove={() =>
                          layout({
                            tools: design.tools.filter((t) => t !== tool),
                          })
                        }
                      />
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2">
                    {tools
                      .filter((t) => !design.tools.includes(t))
                      .map((tool) => (
                        <Button
                          key={tool}
                          variant="outline"
                          onClick={() =>
                            layout({ tools: [...design.tools, tool] })
                          }
                        >
                          + {tool}
                        </Button>
                      ))}
                  </div>
                </div>
              )}
            </details>
          </div>
        ))}
        <details className="rounded-xl border p-4 bg-card">
          <summary className="cursor-pointer font-semibold">Footer</summary>
          <label>
            <input
              type="checkbox"
              checked={design.showFooter}
              onChange={() => layout({ showFooter: !design.showFooter })}
            />{" "}
            Show footer
          </label>
          {inputs("footer")}
          {links("footer")}
        </details>
      </fieldset>
      {preview && (
        <dialog
          ref={dialog}
          aria-label="Draft preview"
          onClose={() => setPreview(undefined)}
          className="m-0 h-dvh w-screen max-h-none max-w-none bg-background text-foreground"
        >
          <Button
            className="fixed bottom-5 left-5 z-[100] shadow-lg"
            onClick={() => dialog.current?.close()}
          >
            <X size={16} /> Close preview
          </Button>
          <div
            onClickCapture={(e) => {
              if ((e.target as HTMLElement).closest("a,button")) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            <LandingPage data={preview} posts={posts} preview />
          </div>
        </dialog>
      )}
    </section>
  );
}
