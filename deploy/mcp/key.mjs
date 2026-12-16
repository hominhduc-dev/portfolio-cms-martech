import { createHash, randomBytes } from "node:crypto";

const scope = process.argv[2];
if (!["draft", "publish", "oauth"].includes(scope)) {
  throw new Error("Usage: node deploy/mcp/key.mjs draft|publish|oauth");
}
const token = randomBytes(32).toString("base64url");
const hash = createHash("sha256").update(token).digest("hex");
if (scope === "oauth") {
  console.log("ChatGPT Client ID: jenny-chatgpt");
  console.log("ChatGPT Client Secret (keep private): " + token);
  console.log("VPS only: MCP_OAUTH_SECRET_SHA256=" + hash);
  process.exit(0);
}
console.log("Client only (keep private): JENNY_MCP_TOKEN=" + token);
console.log("VPS only: MCP_" + scope.toUpperCase() + "_SHA256=" + hash);
