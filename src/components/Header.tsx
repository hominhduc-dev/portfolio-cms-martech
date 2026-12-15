"use client";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Menu } from "lucide-react";

const Header = () => {
  const pathname = usePathname();
  const handleContactClick = () => { window.location.href = "/#contact"; };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 masthead bg-background/95 backdrop-blur-md border-b">
      <div className="container mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
        <Link href="/" className="brand">
          Nhan Ho
        </Link>
        
        <nav className="hidden lg:flex items-center gap-8">
          <Link href="/" className="text-foreground hover:text-primary transition-colors text-sm">
            Home
          </Link>
          <a href="/#about" className="text-foreground hover:text-primary transition-colors text-sm">
            About
          </a>
          <a href="/#services" className="text-foreground hover:text-primary transition-colors text-sm">
            Services
          </a>
          <a href="/#journey" className="text-foreground hover:text-primary transition-colors text-sm">
            Journey
          </a>
          <Link
            href="/projects"
            className={`transition-colors text-sm ${pathname === "/projects" ? "text-primary" : "text-foreground hover:text-primary"}`}
          >
            Work
          </Link>
          <Link 
            href="/blog"
            className={`transition-colors text-sm ${pathname === "/blog" ? "text-primary" : "text-foreground hover:text-primary"}`}
          >
            Insights
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="default" size="sm" onClick={handleContactClick} className="hidden lg:inline-flex">
            Let’s talk ↗
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button aria-label="Menu" variant="outline" size="icon" className="lg:hidden">
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[90vw] max-w-sm bg-background">
              <SheetHeader className="sr-only">
                <SheetTitle>Site navigation</SheetTitle>
                <SheetDescription>Quick links to main sections</SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-4">
                <SheetClose asChild>
                  <Link
                    href="/"
                    className="block text-base font-medium text-foreground"
                  >
                    Home
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <a
                    href="/#about"
                    className="block text-base font-medium text-foreground"
                  >
                    About
                  </a>
                </SheetClose>
                <SheetClose asChild>
                  <a
                    href="/#services"
                    className="block text-base font-medium text-foreground"
                  >
                    Services
                  </a>
                </SheetClose>
                <SheetClose asChild>
                  <a
                    href="/#journey"
                    className="block text-base font-medium text-foreground"
                  >
                    Journey
                  </a>
                </SheetClose>
                <SheetClose asChild>
                  <Link href="/projects" className="block text-base font-medium text-foreground">
                    Work
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link href="/blog"className="block text-base font-medium text-foreground">
                    Insights
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Button
                    variant="hero"
                    size="lg"
                    className="w-full"
                    onClick={handleContactClick}
                  >
                    Let’s talk ↗
                  </Button>
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <div aria-hidden="true" className="scroll-progress" />
    </header>
  );
};

export default Header;
