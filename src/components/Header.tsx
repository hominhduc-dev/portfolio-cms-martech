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

import { defaultContent, initialDesign } from "@/lib/landing";

const Header = ({
  brand = defaultContent.brand,
  menu = initialDesign.menu,
  contact = defaultContent.contactButton,
  logo = "",
}) => {
  const pathname = usePathname();
  const home = pathname === "/story-preview" ? "/story-preview" : "/";
  const handleContactClick = () => {
    window.location.href = home + "#contact";
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 masthead bg-background/95 backdrop-blur-md border-b">
      <div className="container mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
        <Link
          href={home}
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
              {contact}
            </Button>
          )}
          <Sheet>
            <SheetTrigger asChild>
              <Button
                aria-label="Menu"
                variant="outline"
                size="icon"
                className="lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-[90vw] max-w-sm bg-background"
            >
              <SheetHeader className="sr-only">
                <SheetTitle>Site navigation</SheetTitle>
                <SheetDescription>
                  Quick links to main sections
                </SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-4">
                {menu.map(({ href, label }, i) => (
                  <SheetClose key={i} asChild>
                    <Link href={href} className="block font-medium">
                      {label}
                    </Link>
                  </SheetClose>
                ))}
                {contact && (
                  <SheetClose asChild>
                    <Button onClick={handleContactClick}>{contact}</Button>
                  </SheetClose>
                )}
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
