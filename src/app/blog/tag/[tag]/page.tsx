import { notFound } from "next/navigation";
import Blog from "@/components/BlogPage";
import JsonLd from "@/components/JsonLd";
import { toListResponse } from "@/lib/blog-list";
import { allPublishedPosts } from "@/lib/content";
import { breadcrumbSchema, graph, metadataFor, ogImagePath, personId, toAbsoluteUrl } from "@/lib/seo";
import { MIN_INDEXED_TAG_POSTS, collectTags, tagSlug } from "@/lib/tags";

type Props = { params: Promise<{ tag: string }> };

// Tags are prerendered at build; a tag added later renders on its first visit
// and is cached from then on, like the posts.
export async function generateStaticParams() {
  const posts = await allPublishedPosts().catch(() => []);
  return collectTags(posts).map(({ slug }) => ({ tag: slug }));
}

async function load(params: Props["params"]) {
  const slug = decodeURIComponent((await params).tag);
  const all = await allPublishedPosts();
  const tag = collectTags(all).find((t) => t.slug === slug);
  if (!tag) notFound();
  const posts = all.filter((post) => post.tags.some((t) => tagSlug(t) === slug));
  return { tag, posts, tags: collectTags(all) };
}

const describe = (name: string, titles: string[]) =>
  `Practical guides about ${name} for builders, operators, and growing businesses: ${titles.slice(0, 3).join("; ")}.`;

export async function generateMetadata({ params }: Props) {
  const { tag, posts } = await load(params);
  return {
    ...metadataFor({
      title: `${tag.name}: Guides & Articles`,
      description: describe(tag.name, posts.map((p) => p.title)),
      path: `/blog/tag/${tag.slug}`,
      image: ogImagePath.tag(tag.slug),
    }),
    // A tag with a single post would only repeat that post: keep it out of
    // the index, but let crawlers follow its links.
    ...(tag.count < MIN_INDEXED_TAG_POSTS ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function TagPage({ params }: Props) {
  const { tag, posts, tags } = await load(params);
  const url = toAbsoluteUrl(`/blog/tag/${tag.slug}`);
  const schema = graph(
    {
      "@type": "CollectionPage",
      "@id": url,
      name: `${tag.name}: Guides & Articles`,
      url,
      about: { "@type": "Thing", name: tag.name },
      isPartOf: { "@id": toAbsoluteUrl("/blog#blog") },
      author: { "@id": personId() },
      mainEntity: {
        "@type": "ItemList",
        itemListElement: posts.map((post, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: toAbsoluteUrl(`/blog/${post.slug}`),
          name: post.title,
        })),
      },
    },
    breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Insights", path: "/blog" },
      { name: tag.name, path: `/blog/tag/${tag.slug}` },
    ]),
  );
  return (
    <>
      <JsonLd value={schema} />
      <Blog
        initial={toListResponse(posts)}
        tags={tags.map(({ slug, name }) => ({ slug, name }))}
        tag={{ slug: tag.slug, name: tag.name, variants: tag.variants }}
        kicker={`Topic · ${tag.count} article${tag.count === 1 ? "" : "s"}`}
        heading={<><span className="text-primary">{tag.name}</span> guides</>}
        intro={`Everything I have written about ${tag.name}: step-by-step guides, real examples and the systems behind them.`}
      />
    </>
  );
}
