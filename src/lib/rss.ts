export type FeedItem = {
  title: string;
  url: string;
  description?: string | null;
  publishedAt?: string | null;
  categories?: string[];
  imageUrl?: string | null;
};

export type FeedChannel = {
  title: string;
  description: string;
  siteUrl: string;
  feedUrl: string;
  language?: string;
  items: FeedItem[];
};

export const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Control characters other than tab and newlines are invalid in XML 1.0.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

const rfc822 = (value?: string | null) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toUTCString() : undefined;
};

const tag = (name: string, value?: string | null) => (value ? `<${name}>${escapeXml(value)}</${name}>` : "");

/** An RSS 2.0 document. */
export function renderRss(channel: FeedChannel): string {
  const lastBuild = channel.items.map((i) => i.publishedAt).filter(Boolean).sort().at(-1);
  const items = channel.items
    .map((item) =>
      [
        "<item>",
        tag("title", item.title),
        tag("link", item.url),
        `<guid isPermaLink="true">${escapeXml(item.url)}</guid>`,
        tag("description", item.description),
        tag("pubDate", rfc822(item.publishedAt)),
        ...(item.categories ?? []).map((c) => tag("category", c)),
        item.imageUrl ? `<media:content url="${escapeXml(item.imageUrl)}" medium="image"/>` : "",
        "</item>",
      ].join(""),
    )
    .join("\n    ");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    ${tag("title", channel.title)}
    ${tag("link", channel.siteUrl)}
    ${tag("description", channel.description)}
    ${tag("language", channel.language || "en")}
    ${tag("lastBuildDate", rfc822(lastBuild))}
    <atom:link href="${escapeXml(channel.feedUrl)}" rel="self" type="application/rss+xml"/>
    ${items}
  </channel>
</rss>
`;
}
