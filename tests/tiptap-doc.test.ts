import test from "node:test";
import assert from "node:assert/strict";
import { linkHrefs, markdownLosses, parseDoc, replaceLinkHref } from "../server/src/tiptap-doc.ts";

test("Tiptap body helpers used by MCP edit tools", () => {
  assert.equal(parseDoc("not json"), null);
  assert.equal(parseDoc('{"type":"paragraph"}'), null);
  const link = (href: string, text: string) => ({ type: "text", text, marks: [{ type: "bold" }, { type: "link", attrs: { href, target: "_blank" } }] });
  const doc = parseDoc(JSON.stringify({ type: "doc", content: [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Title" }] },
    { type: "paragraph", content: [link("https://a.example/x", "one"), { type: "text", text: " and " }, link("https://a.example/x", "two")] },
    { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [link("/blog/b", "three")] }] }] },
    { type: "image", attrs: { src: "https://cdn.example/i.webp", width: null, height: null } },
  ] }))!;
  assert.deepEqual(markdownLosses(doc), []);
  assert.deepEqual(linkHrefs(doc), ["https://a.example/x", "/blog/b"]);
  assert.equal(replaceLinkHref(doc, "https://a.example/x", "https://b.example/y"), 2);
  assert.deepEqual(linkHrefs(doc), ["https://b.example/y", "/blog/b"]);
  const text = JSON.stringify(doc);
  assert.ok(text.includes('"target":"_blank"') && text.includes('"text":"two"') && text.includes('"type":"bold"'));
  assert.equal(replaceLinkHref(doc, "https://missing.example", "/x"), 0);

  const lossy = parseDoc(JSON.stringify({ type: "doc", content: [
    { type: "youtube", attrs: { src: "https://youtu.be/x" } },
    { type: "heading", attrs: { level: 4 }, content: [{ type: "text", text: "Deep", marks: [{ type: "underline" }] }] },
    { type: "image", attrs: { src: "https://cdn.example/i.webp", width: 320 } },
  ] }))!;
  assert.deepEqual(markdownLosses(lossy).sort(), ["heading level 4", "resized image", "underline formatting", "youtube"]);
});
