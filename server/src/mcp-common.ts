export class ContentError extends Error {}
export type Access = "draft" | "publish";

export const result = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value) }] });
export const failure = (text: string) => ({ isError: true, content: [{ type: "text" as const, text }] });

// The SDK returns thrown messages to clients. Keep Prisma details on the server.
export async function guarded(run: () => Promise<ReturnType<typeof result>>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ContentError) return failure(error.message);
    if (error instanceof Error && "code" in error && error.code === "P2002") {
      return failure("Slug is in use. Check the existing post before retrying.");
    }
    console.error("MCP tool failed", error instanceof Error ? error.name : "unknown");
    return failure("Operation failed. Check the server logs.");
  }
}
