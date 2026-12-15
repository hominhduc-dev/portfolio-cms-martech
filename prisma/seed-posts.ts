/**
 * Seeds the sample SEO articles from prisma/sample-posts.ts.
 *
 *   npm run seed:posts                 create missing articles as drafts
 *   npm run seed:posts -- --publish    create missing articles as published
 *   npm run seed:posts -- --dry-run    convert and check only, write nothing
 *
 * An article whose slug already exists is skipped, so edits made in the
 * admin are never overwritten and the script can run more than once.
 */
import "dotenv/config";
import { PostStatus, PrismaClient } from "@prisma/client";
import { generateJSON } from "@tiptap/html";
import type { JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import Link from "@tiptap/extension-link";
import { samplePosts } from "./sample-posts";

// Same node types the post renderer and admin editor understand. Links get no
// default target/rel, so internal links open in place; external links in the
// HTML carry their own target="_blank".
const extensions = [
  StarterKit.configure({ heading: false }),
  Heading.configure({ levels: [1, 2, 3] }),
  Link.configure({ HTMLAttributes: { target: null, rel: null } }),
];

export function sampleHtmlToDoc(html: string): JSONContent {
  const doc = generateJSON(html.trim(), extensions);
  // The server-side DOM drops the language-* class of code blocks; restore it
  // in document order so highlighting does not have to guess the language.
  const languages = [...html.matchAll(/<pre><code(?: class="language-([\w-]+)")?>/g)].map((m) => m[1] ?? null);
  const visit = (node: JSONContent) => {
    if (node.type === "codeBlock") node.attrs = { ...node.attrs, language: languages.shift() ?? null };
    node.content?.forEach(visit);
  };
  visit(doc);
  return doc;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");
  const publish = args.has("--publish");

  const prepared = samplePosts.map((post) => ({
    post,
    body: JSON.stringify(sampleHtmlToDoc(post.html)),
  }));

  if (dryRun) {
    for (const { post, body } of prepared) {
      console.log(`• ${post.slug}  (${body.length} chars of Tiptap JSON)`);
    }
    console.log(`✅ Dry run: ${prepared.length} articles converted, nothing written.`);
    return;
  }

  const prisma = new PrismaClient();
  try {
    const now = Date.now();
    let created = 0;
    for (const [index, { post, body }] of prepared.entries()) {
      const existing = await prisma.post.findUnique({ where: { slug: post.slug }, select: { id: true } });
      if (existing) {
        console.log(`↷ skipped ${post.slug} (slug already exists)`);
        continue;
      }
      await prisma.post.create({
        data: {
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt,
          body,
          tags: post.tags,
          featured: post.featured ?? false,
          status: publish ? PostStatus.PUBLISHED : PostStatus.DRAFT,
          // A minute apart, so the list keeps the order of samplePosts.
          publishedAt: publish ? new Date(now - index * 60_000) : null,
        },
        // Read back only the id, so this also works on a database that has
        // not applied the newest optional Post columns yet.
        select: { id: true },
      });
      created += 1;
      console.log(`✓ created ${post.slug}`);
    }
    console.log(`✅ ${created} article(s) created as ${publish ? "published" : "drafts"}.`);
  } finally {
    await prisma.$disconnect();
  }
}

// Run only as a script, not when a test imports sampleHtmlToDoc.
if (process.argv[1]?.endsWith("seed-posts.ts")) {
  main().catch((err) => {
    console.error("❌ Seeding sample posts failed:", err);
    process.exit(1);
  });
}
