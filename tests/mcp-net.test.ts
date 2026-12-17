import test from "node:test";
import assert from "node:assert/strict";

test("public https URL and address checks used by MCP image tools", async () => {
  process.env.DATABASE_URL ||= "postgresql://localhost:1/unused";
  process.env.JWT_SECRET ||= "test-only";
  const { isPublicAddress, isPublicHttpsUrl, downloadPublicFile } = await import("../server/src/mcp-net.ts");

  for (const ok of [
    "https://cdn.example.org/media/cover.webp",
    "https://abc.supabase.co/storage/v1/object/public/blog/a.png?v=2",
    "https://8.8.8.8/a.png",
    "https://[2606:4700::1111]/a.png",
  ]) assert.ok(isPublicHttpsUrl(ok), ok);

  for (const bad of [
    "http://cdn.example.org/a.png", "ftp://example.org/a.png", "javascript:alert(1)", "data:image/png;base64,AAAA",
    "not a url", "https://user:pw@example.org/a.png", "https://localhost/a.png", "https://app.localhost/a.png",
    "https://printer.local/a.png", "https://intranet/a.png", "https://127.0.0.1/a.png", "https://10.1.2.3/a.png",
    "https://172.20.0.1/a.png", "https://192.168.1.1/a.png", "https://169.254.169.254/latest/meta-data",
    "https://100.64.0.1/a.png", "https://0.0.0.0/a.png", "https://[::1]/a.png", "https://[fd00::1]/a.png",
    "https://[fe80::1]/a.png", "https://[::ffff:127.0.0.1]/a.png",
  ]) assert.ok(!isPublicHttpsUrl(bad), bad);

  assert.ok(isPublicAddress("1.1.1.1"));
  assert.ok(!isPublicAddress("127.0.0.53"));
  assert.ok(!isPublicAddress("::ffff:10.0.0.1"));
  assert.ok(!isPublicAddress("not-an-ip"));

  // Refused before any socket is opened.
  await assert.rejects(downloadPublicFile("http://example.org/a.png", 1024), /public https URL/);
  await assert.rejects(downloadPublicFile("https://127.0.0.1/a.png", 1024), /public https URL/);
  await assert.rejects(downloadPublicFile("https://localhost/a.png", 1024), /public https URL/);
});

test("link targets accepted by replace_post_link", async () => {
  const { isSafeLinkUrl } = await import("../server/src/mcp-net.ts");
  for (const ok of ["https://example.org/a?b=1#c", "http://example.org", "mailto:hi@example.org", "/blog/slug", "#section"]) {
    assert.ok(isSafeLinkUrl(ok), ok);
  }
  for (const bad of ["javascript:alert(1)", "//evil.example", "https://u:p@example.org/", "data:text/html,x",
    "ftp://example.org/a", "vbscript:x", "https://localhost-without-dot", "/a b", "relative/path"]) {
    assert.ok(!isSafeLinkUrl(bad), bad);
  }
});
