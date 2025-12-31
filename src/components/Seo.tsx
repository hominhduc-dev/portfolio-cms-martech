import { Helmet } from "react-helmet-async";
import { defaultOgImage, toAbsoluteUrl } from "@/lib/seo";

type SeoProps = {
  title: string;
  description: string;
  canonicalPath?: string;
  image?: string;
  type?: "website" | "article";
  noIndex?: boolean;
  jsonLd?: Record<string, unknown>;
  publishedTime?: string;
};

const Seo = ({
  title,
  description,
  canonicalPath = "/",
  image,
  type = "website",
  noIndex = false,
  jsonLd,
  publishedTime,
}: SeoProps) => {
  const canonical = toAbsoluteUrl(canonicalPath);
  const ogImage = image ? toAbsoluteUrl(image) : defaultOgImage();

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />

      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={ogImage} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImage} />

      {publishedTime && <meta property="article:published_time" content={publishedTime} />}
      {noIndex && <meta name="robots" content="noindex,nofollow" />}
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </Helmet>
  );
};

export default Seo;
