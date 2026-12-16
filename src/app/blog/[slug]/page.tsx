import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import BlogPost, { type Post, type RelatedPost } from "@/components/BlogPost";
import JsonLd from "@/components/JsonLd";
import { AUTHOR_NAME, breadcrumbSchema, graph, metadataFor, ogImagePath, personId, toAbsoluteUrl, toDescription } from "@/lib/seo";
import { tagPath } from "@/lib/tags";
import { content, postBySlug, publishedSlugs } from "@/lib/content";
import { estimatePostReadingMinutes, renderPost } from "@/lib/render-post";

type Props = { params: Promise<{ slug: string }> };
type PostsListResponse = {
  data: (Omit<Post, "body"> & { body?: string; readingMinutes?: number; createdAt?: string })[];
};

type PostWithSeo = Post & {
  seoTitle?: string | null;
  seoDescription?: string | null;
  ogImageUrl?: string | null;
  canonicalUrl?: string | null;
};

// Without generateStaticParams this dynamic route renders on every request.
// With it, published posts are prerendered at build, and any other slug is
// rendered on its first visit and then served from the cache (ISR); the fetch
// revalidate times and the admin's on-demand revalidation keep them fresh.
export async function generateStaticParams() {
  return (await publishedSlugs()).map((slug) => ({ slug }));
}

const post = async (params: Props["params"]) => postBySlug<PostWithSeo>((await params).slug);

export async function generateMetadata({ params }: Props) {
  const data = await post(params);
  return metadataFor({
    title: data.seoTitle || data.title,
    exactTitle: Boolean(data.seoTitle),
    description: data.seoDescription || data.excerpt || data.title,
    path: "/blog/" + data.slug,
    // An OG image set in the editor wins; otherwise a generated 1200×630 title card.
    image: data.ogImageUrl || ogImagePath.post(data.slug, data.updatedAt),
    imageAlt: data.title,
    canonical: data.canonicalUrl,
    article: { publishedTime: data.publishedAt, modifiedTime: data.updatedAt, tags: data.tags },
  });
}

export default async function Article({ params }: Props) {
  const [article, listRes] = await Promise.all([
    post(params),
    content<PostsListResponse>("/posts?pageSize=12").catch(() => null),
  ]);
  const { body, seoTitle: _seoTitle, seoDescription, ogImageUrl, canonicalUrl, ...data } = article;
  const { html, markdown, toc, readingMinutes } = renderPost(
    body,
    data.heroImageUrl,
    data.title,
    data.excerpt,
  );

  const currentTags = new Set(data.tags.map((t) => t.toLowerCase()));
  const relatedPosts: RelatedPost[] = (listRes?.data ?? [])
    .filter((item) => item.id !== data.id)
    .map((item) => ({
      id: item.id,
      title: item.title,
      slug: item.slug,
      excerpt: item.excerpt,
      tags: item.tags,
      heroImageUrl: item.heroImageUrl,
      publishedAt: item.publishedAt,
      readingMinutes: item.readingMinutes ?? (item.body ? estimatePostReadingMinutes(item.body) : undefined),
      score: item.tags.reduce((acc, tag) => acc + (currentTags.has(tag.toLowerCase()) ? 1 : 0), 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ score: _score, ...rest }) => rest);

  const url = toAbsoluteUrl(`/blog/${data.slug}`);
  const images = [ogImageUrl || ogImagePath.post(data.slug, data.updatedAt), data.heroImageUrl]
    .filter((src): src is string => Boolean(src))
    .map((src) => toAbsoluteUrl(src));
  const schema = graph(
    {
      "@type": "BlogPosting",
      "@id": url + "#article",
      headline: data.title,
      description: toDescription(seoDescription || data.excerpt) || undefined,
      url,
      mainEntityOfPage: { "@type": "WebPage", "@id": canonicalUrl || url },
      datePublished: data.publishedAt || undefined,
      dateModified: data.updatedAt || data.publishedAt || undefined,
      image: images,
      keywords: data.tags.length ? data.tags.join(", ") : undefined,
      articleSection: data.tags[0] || undefined,
      timeRequired: readingMinutes ? `PT${readingMinutes}M` : undefined,
      inLanguage: "en",
      isPartOf: { "@id": toAbsoluteUrl("/blog#blog") },
      author: { "@type": "Person", "@id": personId(), name: AUTHOR_NAME, url: toAbsoluteUrl("/") },
      publisher: { "@id": personId() },
    },
    breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Insights", path: "/blog" },
      ...(data.tags[0] ? [{ name: data.tags[0], path: tagPath(data.tags[0]) }] : []),
      { name: data.title, path: `/blog/${data.slug}` },
    ]),
  );

  return (
    <BlogPost data={data} toc={toc} readingMinutes={readingMinutes} relatedPosts={relatedPosts}>
      <JsonLd value={schema} />
      {html ? (
        <div dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
      )}
    </BlogPost>
  );
}
