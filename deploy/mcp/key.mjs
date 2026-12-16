import { createHash, randomBytes } from "node:crypto";

const scope = process.argv[2];
if (!["draft", "publish"].includes(scope)) {
  throw new Error("Usage: node deploy/mcp/key.mjs draft|publish");
}
const token = randomBytes(32).toString("base64url");
const hash = createHash("sha256").update(token).digest("hex");
console.log("Client only (keep private): JENNY_MCP_TOKEN=" + token);
console.log("VPS only: MCP_" + scope.toUpperCase() + "_SHA256=" + hash);
