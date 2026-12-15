import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import BlogPost, { type Post } from "@/components/BlogPost";
import JsonLd from "@/components/JsonLd";
import { metadataFor, toAbsoluteUrl } from "@/lib/seo";
import { content } from "@/lib/content";
import { renderPost } from "@/lib/render-post";

type Props = { params: Promise<{ slug: string }> };
const post = async (params: Props["params"]) => content<Post>("/posts/" + encodeURIComponent((await params).slug));

export async function generateMetadata({ params }: Props) {
  const data = await post(params);
  return metadataFor(data.title + " | Nhan Ho", data.excerpt || data.title, "/blog/" + data.slug, data.heroImageUrl, data.publishedAt);
}

export default async function Article({ params }: Props) {
  const { body, ...data } = await post(params);
  const { html, markdown, toc } = renderPost(body, data.heroImageUrl);
  const schema = {
                "@context": "https://schema.org",
                "@type": "BlogPosting",
                headline: data.title,
                description: data.excerpt || undefined,
                datePublished: data.publishedAt || undefined,
                dateModified: data.updatedAt || data.publishedAt || undefined,
                image: data.heroImageUrl ? [toAbsoluteUrl(data.heroImageUrl)] : undefined,
                author: {
                  "@type": "Person",
                  name: "Nhan Ho",
                },
                mainEntityOfPage: toAbsoluteUrl(`/blog/${data.slug}`),
              };
  return <BlogPost data={data} toc={toc}>
    <JsonLd value={schema} />
    {html ? <div dangerouslySetInnerHTML={{ __html: html }} /> : <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>}
  </BlogPost>;
}
