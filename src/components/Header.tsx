import { Button } from "@/components/ui/button";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu } from "lucide-react";

const Header = () => {
  const location = useLocation();
  const isHomePage = location.pathname === "/";
  const navigate = useNavigate();

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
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
          <Link to="/" className="text-foreground hover:text-primary transition-colors text-sm">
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
              <div className="mt-6 space-y-4">
                <SheetClose asChild>
                  <Link to="/" className="block text-base font-medium text-foreground">
                    Home
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <a
                    href="/#about"
                    onClick={handleSectionClick("about")}
                    className="block text-base font-medium text-foreground"
                  >
                    About
                  </a>
                </SheetClose>
                <SheetClose asChild>
                  <a
                    href="/#services"
                    onClick={handleSectionClick("services")}
                    className="block text-base font-medium text-foreground"
                  >
                    Services
                  </a>
                </SheetClose>
                <SheetClose asChild>
                  <a
                    href="/#journey"
                    onClick={handleSectionClick("journey")}
                    className="block text-base font-medium text-foreground"
                  >
                    Journey
                  </a>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/blog" className="block text-base font-medium text-foreground">
                    Blog
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Button variant="hero" size="lg" className="w-full" onClick={handleContactClick}>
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
