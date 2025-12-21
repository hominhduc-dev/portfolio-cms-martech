const Footer = () => {
  return (
    <footer className="relative py-12 px-4 sm:px-6 border-t border-primary/30 bg-gradient-to-b from-primary/5 via-background to-background">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />
      <div className="container mx-auto max-w-6xl">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-center md:text-left">
            <p className="font-display text-xl font-semibold text-gradient mb-1">
              Nhan Ho
            </p>
            <p className="text-sm text-foreground/70">
              Marketing Operations & Software Engineering
            </p>
          </div>
          
          <nav className="flex items-center gap-6">
            <a href="#about" className="text-sm text-foreground hover:text-primary transition-colors">
              About
            </a>
            <a href="#services" className="text-sm text-foreground hover:text-primary transition-colors">
              Services
            </a>
            <a href="#journey" className="text-sm text-foreground hover:text-primary transition-colors">
              Journey
            </a>
          </nav>
          
          <p className="text-sm text-foreground/70">
            © {new Date().getFullYear()} All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
