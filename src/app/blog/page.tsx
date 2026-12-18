import Blog from "@/components/BlogPage";
import JsonLd from "@/components/JsonLd";
import { toListResponse } from "@/lib/blog-list";
import { allPublishedPosts, content, type PostCard } from "@/lib/content";
import { PAGES, SITE_NAME, breadcrumbSchema, graph, metadataFor, ogImagePath, personId, toAbsoluteUrl, websiteId } from "@/lib/seo";
import { collectTags } from "@/lib/tags";

const page = PAGES.blog;

export const metadata = metadataFor({
  title: page.title,
  description: page.description,
  path: "/blog",
  image: ogImagePath.page("blog"),
});

export default async function BlogPage() {
  // 50 is the API's largest page: every recent article is linked from the
  // server-rendered list, so crawlers reach it without running the search.
  const [posts, all] = await Promise.all([
    content<{ data: PostCard[]; meta: { page: number; pageSize: number; total: number } }>("/posts?pageSize=50"),
    allPublishedPosts().catch(() => []),
  ]);
  const tags = collectTags(all.length ? all : posts.data).map(({ slug, name }) => ({ slug, name }));
  const schema = graph(
    {
      "@type": "Blog",
      "@id": toAbsoluteUrl("/blog#blog"),
      name: `${SITE_NAME} — ${page.title}`,
      description: page.description,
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
        initial={toListResponse(posts.data, posts.meta)}
        tags={tags}
        kicker="Field notes"
        heading={<>Guides & <span className="text-primary">Insights</span></>}
        intro="Practical guides on n8n workflows, AI agents, CRM architecture, and technical marketing operations."
      />
    </>
  );
}
