import { notFound } from "next/navigation";
import PostEditor from "@/components/admin/posts/PostEditor";

export const metadata = { title: "Edit post | Content studio" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  // Remount the editor when moving between posts.
  return <PostEditor key={id} postId={id} />;
}
