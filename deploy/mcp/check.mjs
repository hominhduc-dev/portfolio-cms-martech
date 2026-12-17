import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import assert from "node:assert/strict";

const url = new URL(process.env.JENNY_MCP_URL || "https://api.hohoangnhan.cv/mcp");
if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) {
  throw new Error("HTTPS required outside localhost.");
}
const token = process.env.JENNY_MCP_TOKEN;
assert.ok(token, "Set JENNY_MCP_TOKEN first.");
const response = await fetch(url, { method: "POST", redirect: "error" });
assert.equal(response.status, 401, "Unauthenticated POST must return 401.");
const client = new Client({ name: "jenny-smoke", version: "1" });
try {
  await client.connect(new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: "Bearer " + token }, redirect: "error" },
  }));
  const { tools } = await client.listTools();
  const names = tools.map(tool => tool.name);
  const expected = ["list_posts", "get_post", "create_draft", "update_draft", "update_post_hero_image",
    "update_post_seo", "update_post_content", "replace_post_link",
    "list_projects", "get_project", "create_project", "update_project",
    "list_media", "get_media", "get_media_usage", "upload_image"];
  if (process.argv[2] === "publish") expected.push("publish_post", "publish_project", "unpublish_project", "reorder_projects", "update_media");
  assert.deepEqual(names.sort(), expected.sort());
  console.log("OK", url.origin, names.length, "tools");
  for (const name of ["list_posts", "list_projects", "list_media"]) {
    const list = await client.callTool({ name, arguments: {} });
    assert.ok(!list.isError, name + " failed");
    console.log(name, JSON.parse(list.content[0].text).length);
  }
} finally {
  await client.close();
}
