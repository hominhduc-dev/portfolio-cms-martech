import { AdminProviders } from "@/components/admin/StudioShell";

// The post editor is full screen, without the studio sidebar.
export default function EditorLayout({ children }: { children: React.ReactNode }) {
  return <AdminProviders>{children}</AdminProviders>;
}
