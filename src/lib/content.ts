import { cache } from "react";
import { notFound } from "next/navigation";

const base = (process.env.API_URL || process.env.VITE_API_URL || "http://localhost:4000/api").replace(/\/$/, "");

export const content = cache(async <T,>(path: string): Promise<T> => {
  const res = await fetch(base + path, { next: { revalidate: 60 } });
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error("Content API returned " + res.status);
  return res.json();
});
