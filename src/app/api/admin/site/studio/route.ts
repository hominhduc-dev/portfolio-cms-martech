import { getBackendApiBase, revalidateTargets } from "@/lib/server-api";

async function proxy(request: Request) {
  const response = await fetch(`${getBackendApiBase()}/admin/site/studio`, {
    method: request.method,
    headers: {
      "Content-Type": "application/json",
      Authorization: request.headers.get("authorization") || "",
    },
    body: request.method === "PUT" ? await request.text() : undefined,
    cache: "no-store",
  });
  if (request.method === "PUT" && response.ok) {
    revalidateTargets(["home", "blog", "projects"]);
  }
  return new Response(response.body, {
    status: response.status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export { proxy as GET, proxy as PUT };
