"use client";
import type { Landing } from "@/lib/landing";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@/components/ThemeProvider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import ScrollToTopButton from "@/components/ScrollToTopButton";

export default function Providers({ children, defaultTheme }: {
  children: React.ReactNode;
  defaultTheme: Landing["design"]["defaultTheme"];
}) {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}>
    <ThemeProvider attribute="class" defaultTheme={defaultTheme} enableSystem>
      <TooltipProvider>{children}<Toaster /><Sonner /><ScrollToTopButton /></TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>;
}
