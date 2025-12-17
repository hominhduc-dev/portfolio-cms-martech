import { Button } from "@/components/ui/button";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ThemeToggle } from "@/components/ThemeToggle";

const Header = () => {
  const location = useLocation();
  const isHomePage = location.pathname === "/";
  const navigate = useNavigate();

  const scrollToContact = () => {
    const el = document.getElementById("contact");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleContactClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isHomePage) {
      scrollToContact();
    } else {
      navigate("/", { replace: false });
      setTimeout(scrollToContact, 150);
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border/50">
      <div className="container mx-auto px-6 py-4 flex items-center justify-between">
        <Link to="/" className="font-display text-xl font-semibold text-foreground">
          Nhan Ho
        </Link>
        
        <nav className="hidden md:flex items-center gap-8">
          {isHomePage ? (
            <>
              <a href="#about" className="text-muted-foreground hover:text-foreground transition-colors text-sm">
                About
              </a>
              <a href="#services" className="text-muted-foreground hover:text-foreground transition-colors text-sm">
                Services
              </a>
              <a href="#journey" className="text-muted-foreground hover:text-foreground transition-colors text-sm">
                Journey
              </a>
            </>
          ) : (
            <Link to="/" className="text-muted-foreground hover:text-foreground transition-colors text-sm">
              Home
            </Link>
          )}
          <Link 
            to="/blog" 
            className={`transition-colors text-sm ${location.pathname === "/blog" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
          >
            Blog
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="heroOutline" size="sm" onClick={handleContactClick}>
            Work With Me
          </Button>
        </div>
      </div>
    </header>
  );
};

export default Header;
