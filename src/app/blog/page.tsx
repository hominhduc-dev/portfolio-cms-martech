import Blog, { type PostsResponse } from "@/components/BlogPage";
import JsonLd from "@/components/JsonLd";
import { content } from "@/lib/content";
import { estimatePostReadingMinutes } from "@/lib/reading-time";
import { SITE_NAME, breadcrumbSchema, graph, metadataFor, personId, toAbsoluteUrl, websiteId } from "@/lib/seo";

const TITLE = "Email Marketing, CRM & Automation Guides";
const DESCRIPTION =
  "Practical guides on email marketing, CRM systems, n8n automation and software engineering for marketers and growing businesses.";

export const metadata = metadataFor({ title: TITLE, description: DESCRIPTION, path: "/blog" });

export default async function BlogPage() {
  // 50 is the API's largest page: every recent article is linked from the
  // server-rendered list, so crawlers reach it without running the search.
  const posts = await content<PostsResponse>("/posts?pageSize=50");
  const schema = graph(
    {
      "@type": "Blog",
      "@id": toAbsoluteUrl("/blog#blog"),
      name: `${SITE_NAME} — ${TITLE}`,
      description: DESCRIPTION,
      url: toAbsoluteUrl("/blog"),
      inLanguage: "en",
      isPartOf: { "@id": websiteId() },
      author: { "@id": personId() },
      blogPost: posts.data.map((post) => ({
        "@type": "BlogPosting",
        headline: post.title,
        url: toAbsoluteUrl(`/blog/${post.slug}`),
        datePublished: post.publishedAt || undefined,
        image: post.heroImageUrl ? toAbsoluteUrl(post.heroImageUrl) : undefined,
        keywords: post.tags.length ? post.tags.join(", ") : undefined,
      })),
    },
    breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Insights", path: "/blog" },
    ]),
  );
  return (
    <>
      <JsonLd value={schema} />
      <Blog
        initial={{
          ...posts,
          data: posts.data.map(
            ({ id, title, slug, excerpt, body, readingMinutes, tags, heroImageUrl, status, featured, publishedAt, createdAt }) => ({
              id,
              title,
              slug,
              excerpt,
              tags,
              heroImageUrl,
              status,
              featured,
              publishedAt,
              createdAt,
              // The API sends readingMinutes; an older API sends the body instead.
              readingMinutes: readingMinutes ?? estimatePostReadingMinutes(body || ""),
            }),
          ),
        }}
      />
    </>
  );
}
