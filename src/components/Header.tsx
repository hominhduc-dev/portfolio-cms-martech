import { Button } from "@/components/ui/button";

const Header = () => {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border/50">
      <div className="container mx-auto px-6 py-4 flex items-center justify-between">
        <a href="#" className="font-display text-xl font-semibold text-foreground">
          Nhan Ho
        </a>
        
        <nav className="hidden md:flex items-center gap-8">
          <a href="#about" className="text-muted-foreground hover:text-foreground transition-colors text-sm">
            About
          </a>
          <a href="#services" className="text-muted-foreground hover:text-foreground transition-colors text-sm">
            Services
          </a>
          <a href="#journey" className="text-muted-foreground hover:text-foreground transition-colors text-sm">
            Journey
          </a>
        </nav>

        <Button variant="heroOutline" size="sm">
          Work With Me
        </Button>
      </div>
    </header>
  );
};

export default Header;
