import { Button } from "@/components/ui/button";
import { Link, useLocation, useNavigate } from "react-router-dom";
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
  const location = useLocation();
  const isHomePage = location.pathname === "/";
  const navigate = useNavigate();

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const header = document.querySelector("header");
    const offset = header ? header.getBoundingClientRect().height + 16 : 120;
    const top = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top, behavior: "smooth" });
  };

  const handleContactClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isHomePage) {
      scrollToSection("contact");
    } else {
      navigate("/", { replace: false });
      setTimeout(() => scrollToSection("contact"), 150);
    }
  };

  const handleHomeClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isHomePage) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    navigate("/", { replace: false });
    setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 150);
  };

  const handleMobileNavigate = (target: "home" | "contact" | "blog" | "section", sectionId?: string) => {
    const delay = 140;
    if (target === "home") {
      if (isHomePage) {
        setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), delay);
      } else {
        navigate("/", { replace: false });
        setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), delay);
      }
      return;
    }

    if (target === "contact") {
      if (isHomePage) {
        setTimeout(() => scrollToSection("contact"), delay);
      } else {
        navigate("/", { replace: false });
        setTimeout(() => scrollToSection("contact"), delay);
      }
      return;
    }

    if (target === "section" && sectionId) {
      if (isHomePage) {
        setTimeout(() => scrollToSection(sectionId), delay);
      } else {
        navigate("/", { replace: false });
        setTimeout(() => scrollToSection(sectionId), delay);
      }
    }
  };

  const handleSectionClick = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    if (isHomePage) {
      scrollToSection(id);
    } else {
      navigate("/", { replace: false });
      setTimeout(() => scrollToSection(id), 150);
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-primary/10 via-background/95 to-primary/10 backdrop-blur-md border-b border-primary/30 shadow-elevated ring-1 ring-primary/15">
      <div className="container mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
        <Link to="/" className="font-display text-xl font-semibold text-gradient">
          Nhan Ho
        </Link>
        
        <nav className="hidden md:flex items-center gap-8">
          <Link to="/" onClick={handleHomeClick} className="text-foreground hover:text-primary transition-colors text-sm">
            Home
          </Link>
          <a href="/#about" onClick={handleSectionClick("about")} className="text-foreground hover:text-primary transition-colors text-sm">
            About
          </a>
          <a href="/#services" onClick={handleSectionClick("services")} className="text-foreground hover:text-primary transition-colors text-sm">
            Services
          </a>
          <a href="/#journey" onClick={handleSectionClick("journey")} className="text-foreground hover:text-primary transition-colors text-sm">
            Journey
          </a>
          <Link
            to="/projects"
            className={`transition-colors text-sm ${location.pathname === "/projects" ? "text-primary" : "text-foreground hover:text-primary"}`}
          >
            Projects
          </Link>
          <Link 
            to="/blog" 
            className={`transition-colors text-sm ${location.pathname === "/blog" ? "text-primary" : "text-foreground hover:text-primary"}`}
          >
            Blog
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="heroOutline" size="sm" onClick={handleContactClick} className="hidden md:inline-flex">
            Work With Me
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="md:hidden">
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
                    to="/"
                    onClick={() => handleMobileNavigate("home")}
                    className="block text-base font-medium text-foreground"
                  >
                    Home
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <a
                    href="/#about"
                    onClick={() => handleMobileNavigate("section", "about")}
                    className="block text-base font-medium text-foreground"
                  >
                    About
                  </a>
                </SheetClose>
                <SheetClose asChild>
                  <a
                    href="/#services"
                    onClick={() => handleMobileNavigate("section", "services")}
                    className="block text-base font-medium text-foreground"
                  >
                    Services
                  </a>
                </SheetClose>
                <SheetClose asChild>
                  <a
                    href="/#journey"
                    onClick={() => handleMobileNavigate("section", "journey")}
                    className="block text-base font-medium text-foreground"
                  >
                    Journey
                  </a>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/projects" className="block text-base font-medium text-foreground">
                    Projects
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/blog" className="block text-base font-medium text-foreground">
                    Blog
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Button
                    variant="hero"
                    size="lg"
                    className="w-full"
                    onClick={() => handleMobileNavigate("contact")}
                  >
                    Work With Me
                  </Button>
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />
    </header>
  );
};

export default Header;
