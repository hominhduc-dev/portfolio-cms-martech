"use client";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeSwitch";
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
import { ArrowText } from "@/components/ArrowText";

import { defaultContent, initialDesign } from "@/lib/landing";

const Header = ({
  brand = defaultContent.brand,
  menu = initialDesign.menu,
  contact = defaultContent.contactButton,
  logo = "",
}) => {
  const pathname = usePathname();
  const home = pathname === "/story-preview" ? "/story-preview" : "/";
  const handleHomeClick = (e: React.MouseEvent, href: string) => {
    if (href === "/" && pathname === "/") {
      e.preventDefault();
      if (window.location.hash) {
        window.history.replaceState(null, "", "/");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
  const handleContactClick = () => {
    window.location.href = home + "#contact";
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 masthead bg-background/95 backdrop-blur-md border-b">
      <div className="container mx-auto py-3 sm:py-4 flex items-center justify-between gap-3">
        <Link
          href={home}
          onClick={(e) => handleHomeClick(e, home)}
          className={
            logo ? "flex items-center gap-2 font-bold text-xl" : "brand"
          }
        >
          {logo && (
            <img src={logo} alt="" className="h-8 w-10 object-contain" />
          )}
          {brand}
        </Link>
        <nav className="hidden lg:flex items-center gap-8">
          {menu.map(({ href, label }, i) => (
            <Link
              key={i}
              href={href}
              onClick={(e) => handleHomeClick(e, href)}
              className={
                pathname === href
                  ? "text-primary text-sm"
                  : "text-sm hover:text-primary"
              }
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {contact && (
            <Button
              variant="default"
              size="sm"
              onClick={handleContactClick}
              className="hidden lg:inline-flex"
            >
              <ArrowText text={contact} />
            </Button>
          )}
          <Sheet>
            <SheetTrigger asChild>
              <Button
                aria-label="Menu"
                variant="outline"
                size="icon"
                className="lg:hidden h-11 w-11"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-[86vw] max-w-sm bg-background pt-14 px-5"
            >
              <SheetHeader className="text-left pb-4 border-b border-border/60">
                <SheetTitle className="font-display text-base font-bold tracking-tight">
                  {brand}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Quick links to main sections
                </SheetDescription>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="mt-4 flex flex-col gap-1">
                {menu.map(({ href, label }, i) => {
                  const isActive = pathname === href;
                  return (
                    <SheetClose key={i} asChild>
                      <Link
                        href={href}
                        aria-current={isActive ? "page" : undefined}
                        onClick={(e) => handleHomeClick(e, href)}
                        className={`flex min-h-[44px] items-center rounded-lg px-3 text-base font-medium transition-colors ${
                          isActive
                            ? "bg-primary/10 text-primary font-semibold"
                            : "text-foreground hover:bg-muted"
                        }`}
                      >
                        {label}
                      </Link>
                    </SheetClose>
                  );
                })}
                {contact && (
                  <SheetClose asChild>
                    <Button
                      onClick={handleContactClick}
                      className="mt-4 h-11 w-full text-base"
                    >
                      <ArrowText text={contact} />
                    </Button>
                  </SheetClose>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <div aria-hidden="true" className="scroll-progress" />
    </header>
  );
};

export default Header;
