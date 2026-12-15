import PostEditor from "@/components/admin/posts/PostEditor";

export const metadata = { title: "New post | Content studio" };

export default function Page() {
  return <PostEditor postId={null} />;
}
