import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import BlogPost, { type Post, type RelatedPost } from "@/components/BlogPost";
import JsonLd from "@/components/JsonLd";
import { metadataFor, toAbsoluteUrl } from "@/lib/seo";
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
  return metadataFor(
    data.seoTitle || data.title + " | Nhan Ho",
    data.seoDescription || data.excerpt || data.title,
    "/blog/" + data.slug,
    data.ogImageUrl || data.heroImageUrl,
    data.publishedAt,
    data.canonicalUrl,
  );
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

  const schema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: data.title,
    description: seoDescription || data.excerpt || undefined,
    datePublished: data.publishedAt || undefined,
    dateModified: data.updatedAt || data.publishedAt || undefined,
    image: ogImageUrl || data.heroImageUrl ? [toAbsoluteUrl((ogImageUrl || data.heroImageUrl)!)] : undefined,
    author: {
      "@type": "Person",
      name: "Nhan Ho",
    },
    mainEntityOfPage: canonicalUrl || toAbsoluteUrl(`/blog/${data.slug}`),
  };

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
