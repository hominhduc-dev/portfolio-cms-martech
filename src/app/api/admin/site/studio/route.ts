import { revalidatePath } from "next/cache";

async function proxy(request: Request) {
  const api = (
    process.env.API_URL ||
    process.env.VITE_API_URL ||
    "http://localhost:4000/api"
  ).replace(/\/$/, "");
  const response = await fetch(api + "/admin/site/studio", {
    method: request.method,
    headers: {
      "Content-Type": "application/json",
      Authorization: request.headers.get("authorization") || "",
    },
    body: request.method === "PUT" ? await request.text() : undefined,
    cache: "no-store",
  });
  if (request.method === "PUT" && response.ok) revalidatePath("/");
  return new Response(response.body, {
    status: response.status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export { proxy as GET, proxy as PUT };
