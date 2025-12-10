import { Link, useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { JSONContent } from "@tiptap/react";
import { getHtmlFromJson } from "@/components/RichTextEditor";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

interface Post {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  body: string;
  tags: string[];
  heroImageUrl?: string | null;
  featured: boolean;
  publishedAt?: string | null;
}

const formatDate = (value?: string | null) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const nodeText = (node?: JSONContent): string => {
  if (!node) return "";
  if (typeof node.text === "string") return node.text;
  if (Array.isArray(node.content)) return node.content.map((child) => nodeText(child)).join("");
  return "";
};

const stripHeroImages = (node: JSONContent, heroImageUrl?: string | null): JSONContent | null => {
  if (node.type === "image" && heroImageUrl && (node as any).attrs?.src === heroImageUrl) {
    return null;
  }
  if (Array.isArray(node.content)) {
    const nextContent = node.content
      .map((child) => stripHeroImages(child as JSONContent, heroImageUrl))
      .filter(Boolean) as JSONContent[];
    return { ...node, content: nextContent };
  }
  return node;
};

const stripMetaFromDoc = (doc: JSONContent, heroImageUrl?: string | null) => {
  const content = Array.isArray(doc.content) ? [...doc.content] : [];
  let skipped = 0;
  const cleaned: JSONContent[] = [];

  for (const node of content) {
    const text = nodeText(node).trim();
    if (text.length > 0 && skipped < 2) {
      skipped += 1; // skip title + excerpt blocks in body rendering
      continue;
    }

    const maybeCleaned = stripHeroImages(node, heroImageUrl);
    if (maybeCleaned) cleaned.push(maybeCleaned);
  }

  return { ...doc, content: cleaned };
};

type BodyContent = { __html: string } | JSX.Element | null;

const BlogPost = () => {
  const params = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const slug = params.slug || "";

  const { data, isLoading, isError } = useQuery<Post>({
    queryKey: ["post", slug],
    queryFn: () => apiFetch<Post>(`/posts/${slug}`),
    enabled: Boolean(slug),
  });

  const bodyContent = useMemo<BodyContent>(() => {
    if (!data?.body) return null;
    try {
      const parsed = JSON.parse(data.body) as JSONContent;
      const cleaned = stripMetaFromDoc(parsed, data.heroImageUrl);
      return { __html: getHtmlFromJson(cleaned) };
    } catch {
      const bodyIsHtml = /<[^>]+>/.test(data.body || "");
      if (bodyIsHtml) {
        return { __html: data.body };
      }
      return <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.body}</ReactMarkdown>;
    }
  }, [data?.body]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pt-28 pb-16">
        <div className="container mx-auto px-6">
          <div className="mx-auto w-full max-w-3xl">
            <div className="mb-6">
              <Button variant="outline" onClick={() => navigate(-1)} size="sm">
                {"< Back"}
              </Button>
            </div>

            {isLoading && <p className="text-muted-foreground">Loading article...</p>}
            {isError && <p className="text-destructive">Article not found.</p>}

            {data && (
              <>
                <div className="space-y-4 mb-10">
                  <div className="flex items-center gap-2 flex-wrap">
                    {data.tags.map((tag) => (
                      <Badge key={tag} variant="outline" className="uppercase text-[11px] tracking-wider">
                        {tag}
                      </Badge>
                    ))}
                    {data.publishedAt && (
                      <span className="text-xs text-muted-foreground">{formatDate(data.publishedAt)}</span>
                    )}
                  </div>
                  <h1 className="font-display text-4xl md:text-5xl font-semibold leading-tight text-foreground">
                    {data.title}
                  </h1>
                  {data.excerpt && <p className="text-[17px] leading-[1.65] text-foreground/80">{data.excerpt}</p>}
                </div>

                <div className="prose prose-lg max-w-none text-foreground">
                  {bodyContent && !("__html" in bodyContent) && bodyContent}
                  {bodyContent && "__html" in bodyContent && (
                    <div dangerouslySetInnerHTML={{ __html: bodyContent.__html }} />
                  )}
                </div>

                <div className="mt-10 flex items-center justify-between text-sm text-muted-foreground">
                  <Link to="/blog" className="text-primary hover:underline">
                    {"< More articles"}
                  </Link>
                  <span>Nhan Ho Blog</span>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default BlogPost;
