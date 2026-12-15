"use client";

import { useState } from "react";
import { Info, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { fromLocalInputValue, slugifyTitle, toLocalInputValue } from "../post-utils";
import type { PostForm, PostStatus } from "../types";

type SetForm = (update: (prev: PostForm) => PostForm) => void;

type Props = {
  form: PostForm;
  setForm: SetForm;
  /** Slug the post had when it was loaded; null for a new post. */
  savedSlug: string | null;
  /** Whether the post has been public, so a slug change will add a redirect. */
  wasPublic: boolean;
  previousSlugs: string[];
  onSlugEdited: () => void;
  tagSuggestions: string[];
  onPickOgImage: () => void;
};

const counterClass = (count: number, good: number, max: number) =>
  count > max ? "text-destructive font-medium" : count >= good ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground";

const SITE_NAME = "Nhan Ho";

export default function PostSidebar({
  form,
  setForm,
  savedSlug,
  wasPublic,
  previousSlugs,
  onSlugEdited,
  tagSuggestions,
  onPickOgImage,
}: Props) {
  const [tagInput, setTagInput] = useState("");
  const resolvedSlug = form.slug.trim() || slugifyTitle(form.title) || "post-slug";
  const slugChanged = savedSlug !== null && resolvedSlug !== savedSlug;

  const effectiveTitle = form.seoTitle.trim() || `${form.title.trim() || "Your post title"} | ${SITE_NAME}`;
  const effectiveDescription =
    form.seoDescription.trim() || form.excerpt.trim() || "Write an excerpt or meta description to control this text.";

  const addTag = (raw: string) => {
    const clean = raw.trim().replace(/,+$/, "");
    if (!clean) return;
    setForm((prev) =>
      prev.tags.some((t) => t.toLowerCase() === clean.toLowerCase()) ? prev : { ...prev, tags: [...prev.tags, clean] },
    );
  };

  const suggestions = tagSuggestions.filter((t) => !form.tags.some((p) => p.toLowerCase() === t.toLowerCase())).slice(0, 8);

  return (
    <aside className="space-y-4 xl:sticky xl:top-20">
      <Card className="border-border bg-card admin-surface">
        <CardHeader className="pb-3">
          <CardTitle className="font-display text-sm uppercase tracking-wider text-muted-foreground">Post settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="post-slug">Slug (URL)</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs gap-1"
                disabled={!form.title.trim()}
                onClick={() => setForm((prev) => ({ ...prev, slug: slugifyTitle(prev.title) }))}
              >
                <Sparkles className="h-3 w-3" />
                From title
              </Button>
            </div>
            <Input
              id="post-slug"
              value={form.slug}
              onChange={(e) => {
                onSlugEdited();
                setForm((prev) => ({ ...prev, slug: e.target.value }));
              }}
              placeholder={slugifyTitle(form.title) || "my-post"}
            />
            <p className="text-[11px] text-muted-foreground truncate">/blog/{resolvedSlug}</p>
            {slugChanged && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 flex gap-1">
                <Info className="h-3 w-3 shrink-0 mt-0.5" />
                {wasPublic
                  ? `After saving, /blog/${savedSlug} redirects to the new URL.`
                  : "The URL changes when you save."}
              </p>
            )}
            {previousSlugs.length > 0 && (
              <p className="text-[11px] text-muted-foreground">
                Old URLs that redirect here: {previousSlugs.map((s) => `/blog/${s}`).join(", ")}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="post-tag-input">Tags</Label>
            {form.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {form.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1 pr-1">
                    <span>{tag}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${tag}`}
                      onClick={() => setForm((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }))}
                      className="rounded-full p-0.5 hover:bg-muted"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            <div className="flex gap-1.5">
              <Input
                id="post-tag-input"
                value={tagInput}
                placeholder="Type a tag, then Enter"
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addTag(tagInput);
                    setTagInput("");
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  addTag(tagInput);
                  setTagInput("");
                }}
              >
                Add
              </Button>
            </div>
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {suggestions.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => addTag(tag)}
                    className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="post-excerpt">Excerpt</Label>
            <Textarea
              id="post-excerpt"
              rows={3}
              value={form.excerpt}
              onChange={(e) => setForm((prev) => ({ ...prev, excerpt: e.target.value }))}
              placeholder="2–3 sentences shown on blog cards"
            />
          </div>

          <div className="flex h-10 items-center justify-between rounded-lg border border-border/60 px-3">
            <span className="text-sm text-muted-foreground">Featured (pin on top)</span>
            <Switch checked={form.featured} onCheckedChange={(checked) => setForm((prev) => ({ ...prev, featured: checked }))} />
          </div>

          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v: PostStatus) => setForm((prev) => ({ ...prev, status: v }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="PUBLISHED">Published</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="post-published-at">Publish date</Label>
            <Input
              id="post-published-at"
              type="datetime-local"
              value={toLocalInputValue(form.publishedAt)}
              onChange={(e) => setForm((prev) => ({ ...prev, publishedAt: fromLocalInputValue(e.target.value) }))}
            />
            <p className="text-[11px] text-muted-foreground">
              Empty: the time you publish. A future date schedules the post; it appears on the site at that time.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border bg-card admin-surface">
        <CardHeader className="pb-3">
          <CardTitle className="font-display text-sm uppercase tracking-wider text-muted-foreground">SEO</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <Label htmlFor="seo-title">Meta title</Label>
              <span className={counterClass(effectiveTitle.length, 35, 60)}>{effectiveTitle.length}/60</span>
            </div>
            <Input
              id="seo-title"
              value={form.seoTitle}
              onChange={(e) => setForm((prev) => ({ ...prev, seoTitle: e.target.value }))}
              placeholder={`${form.title.trim() || "Post title"} | ${SITE_NAME}`}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <Label htmlFor="seo-desc">Meta description</Label>
              <span className={counterClass(effectiveDescription.length, 110, 160)}>{effectiveDescription.length}/160</span>
            </div>
            <Textarea
              id="seo-desc"
              rows={3}
              value={form.seoDescription}
              onChange={(e) => setForm((prev) => ({ ...prev, seoDescription: e.target.value }))}
              placeholder={form.excerpt.trim() || "Defaults to the excerpt"}
            />
          </div>

          <div className="rounded-xl border border-border/70 bg-background/80 p-3 space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Search result preview</p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
              {form.canonicalUrl.trim() || `hohoangnhan.cv › blog › ${resolvedSlug}`}
            </p>
            <p className="text-sm font-medium text-blue-600 dark:text-blue-400 leading-snug line-clamp-1">{effectiveTitle}</p>
            <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{effectiveDescription}</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="og-image">Social image (Open Graph)</Label>
            {(form.ogImageUrl || form.heroImageUrl) && (
              <img
                src={form.ogImageUrl || form.heroImageUrl}
                alt=""
                className="w-full aspect-[1200/630] object-cover rounded-lg border border-border/60"
              />
            )}
            <div className="flex gap-1.5">
              <Input
                id="og-image"
                value={form.ogImageUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, ogImageUrl: e.target.value }))}
                placeholder="Defaults to the cover image"
              />
              <Button type="button" variant="outline" size="sm" onClick={onPickOgImage}>
                Library
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">Shown when the post is shared. Best at 1200×630.</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="canonical-url">Canonical URL</Label>
            <Input
              id="canonical-url"
              value={form.canonicalUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, canonicalUrl: e.target.value }))}
              placeholder="Leave empty unless this post first appeared elsewhere"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cover-url-input">Cover image URL</Label>
            <Input
              id="cover-url-input"
              value={form.heroImageUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, heroImageUrl: e.target.value, heroImagePath: "" }))}
              placeholder="https://…"
            />
          </div>
        </CardContent>
      </Card>
    </aside>
  );
}
