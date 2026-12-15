"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  Briefcase,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  KeyRound,
  LayoutTemplate,
  LogOut,
  Mail,
  PenSquare,
  Tags,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { storageKey as landingDraftKey } from "@/components/LandingEditor";
import { logout } from "@/lib/auth";
import SessionGate from "./SessionGate";
import { MediaPickerProvider } from "./MediaPicker";
import { GuardedLink, UnsavedChangesProvider, useAnyUnsaved, useGuard } from "./unsaved";
import { usePosts, useUnreadCount } from "./queries";

const NAV = [
  { href: "/admin/posts", label: "Posts", icon: FileText },
  { href: "/admin/tags", label: "Tags", icon: Tags },
  { href: "/admin/projects", label: "Projects", icon: Briefcase },
  { href: "/admin/landing", label: "Landing studio", icon: LayoutTemplate },
  { href: "/admin/media", label: "Media library", icon: ImageIcon },
  { href: "/admin/contacts", label: "Contacts", icon: Mail },
  { href: "/admin/account", label: "Account", icon: KeyRound },
] as const;

/** Providers every admin page needs: session check, unsaved-changes guard, media picker. */
export function AdminProviders({ children }: { children: React.ReactNode }) {
  return (
    <SessionGate>
      <UnsavedChangesProvider>
        <MediaPickerProvider>{children}</MediaPickerProvider>
      </UnsavedChangesProvider>
    </SessionGate>
  );
}

export default function StudioShell({ children }: { children: React.ReactNode }) {
  return (
    <AdminProviders>
      <StudioFrame>{children}</StudioFrame>
    </AdminProviders>
  );
}

function StudioFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const guard = useGuard();
  const anyUnsaved = useAnyUnsaved();
  const posts = usePosts({ page: 1, pageSize: 1 });
  const unread = useUnreadCount();

  const counts: Record<string, number | undefined> = {
    "/admin/posts": posts.data?.meta.total,
    "/admin/contacts": unread.data || undefined,
  };
  const active = NAV.find((item) => pathname?.startsWith(item.href));

  const handleLogout = () =>
    guard(async () => {
      sessionStorage.removeItem(landingDraftKey);
      await logout();
      router.push("/admin/login");
    });

  return (
    <div className="min-h-screen bg-gradient-subtle text-foreground admin-shell">
      <SidebarProvider defaultOpen>
        <Sidebar collapsible="icon" className="border-r border-sidebar-border/80">
          <SidebarHeader className="border-b border-sidebar-border/60 px-3 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img src="/nh-icon.svg" alt="" className="h-8 w-8 shrink-0 rounded-lg border border-sidebar-border/60" />
              <div className="min-w-0 group-data-[collapsible=icon]:hidden">
                <p className="font-display text-sm font-bold leading-tight truncate">Content Studio</p>
                <p className="text-[11px] text-muted-foreground truncate">hohoangnhan.cv</p>
              </div>
            </div>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup className="pt-3 pb-1">
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      tooltip="New post"
                      className="h-9 justify-center bg-primary text-primary-foreground font-medium shadow-sm hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground"
                    >
                      <GuardedLink href="/admin/posts/new">
                        <PenSquare className="h-4 w-4 shrink-0" />
                        <span>New post</span>
                      </GuardedLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>Workspace</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {NAV.map((item) => {
                    const Icon = item.icon;
                    const isActive = active?.href === item.href;
                    const count = counts[item.href];
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          asChild
                          isActive={isActive}
                          tooltip={item.label}
                          className={
                            isActive
                              ? "data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
                              : undefined
                          }
                        >
                          <GuardedLink href={item.href}>
                            <Icon />
                            <span>{item.label}</span>
                          </GuardedLink>
                        </SidebarMenuButton>
                        {typeof count === "number" && <SidebarMenuBadge>{count}</SidebarMenuBadge>}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-sidebar-border/60 p-2">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Live site">
                  <a href="/" target="_blank" rel="noreferrer">
                    <ExternalLink />
                    <span>Live site</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  type="button"
                  tooltip="Log out"
                  onClick={handleLogout}
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <LogOut />
                  <span>Log out</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
          <SidebarRail />
        </Sidebar>

        <SidebarInset className="bg-gradient-subtle min-w-0">
          <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border/60 bg-background/90 backdrop-blur px-4 sm:px-6">
            <div className="flex items-center gap-2.5 min-w-0">
              <SidebarTrigger className="-ml-1" />
              <Separator orientation="vertical" className="h-4" />
              <span className="font-display text-sm sm:text-base font-semibold truncate">
                {active?.label ?? "Content Studio"}
              </span>
              {anyUnsaved && (
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Unsaved changes
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" className="h-8 gap-1.5 sm:hidden" asChild>
                <GuardedLink href="/admin/posts/new">
                  <PenSquare className="h-3.5 w-3.5" />
                  New
                </GuardedLink>
              </Button>
              <ThemeToggle />
            </div>
          </header>

          <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 grid gap-6 items-start">
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
