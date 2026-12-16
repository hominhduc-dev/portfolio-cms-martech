/** URL slug of a tag, matching how post slugs treat Vietnamese text: "Email Marketing" → "email-marketing". */
export function tagSlug(tag: string): string {
  return tag
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

export const tagPath = (tag: string) => `/blog/tag/${tagSlug(tag)}`;

export type TagInfo = {
  slug: string;
  /** The spelling used most often, for headings. */
  name: string;
  /** Every spelling that maps to this slug ("CRM", "crm"), to query the API with. */
  variants: string[];
  count: number;
  /** Newest updatedAt among the tag's posts. */
  lastModified?: string;
};

/** A tag page is indexed once it gathers this many posts; thinner ones answer noindex. */
export const MIN_INDEXED_TAG_POSTS = 2;

/** Tags of the given posts grouped by slug, most used first. */
export function collectTags(posts: { tags: string[]; updatedAt?: string | null }[]): TagInfo[] {
  type Entry = { spellings: Map<string, number>; count: number; lastModified?: string };
  const bySlug = new Map<string, Entry>();
  for (const post of posts) {
    const seen = new Set<string>();
    for (const tag of post.tags) {
      const slug = tagSlug(tag);
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      const entry: Entry = bySlug.get(slug) ?? { spellings: new Map(), count: 0 };
      entry.count++;
      entry.spellings.set(tag, (entry.spellings.get(tag) ?? 0) + 1);
      if (post.updatedAt && (!entry.lastModified || post.updatedAt > entry.lastModified)) entry.lastModified = post.updatedAt;
      bySlug.set(slug, entry);
    }
  }
  return [...bySlug.entries()]
    .map(([slug, { spellings, count, lastModified }]) => {
      const variants = [...spellings.entries()].sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
      return { slug, name: variants[0], variants, count, lastModified };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
