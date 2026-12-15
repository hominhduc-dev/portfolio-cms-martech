import { defaultContent, initialDesign } from "@/lib/landing";

export default function Footer({
  copy = defaultContent,
  links = initialDesign.footer,
}) {
  return (
    <footer className="py-12 px-6 border-t border-primary/30">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-6">
        <div>
          <p
            className={
              copy.logoUrl
                ? "flex items-center gap-2 text-xl font-bold"
                : "brand"
            }
          >
            {copy.logoUrl && (
              <img
                src={copy.logoUrl}
                alt=""
                className="w-10 h-8 object-contain"
              />
            )}
            {copy.brand}
          </p>
          <p className="text-sm text-muted-foreground">{copy.footerLine}</p>
        </div>
        <nav className="flex flex-wrap gap-6">
          {links.map(({ href, label }, i) => (
            <a key={i} href={href} className="text-sm hover:text-primary">
              {label}
            </a>
          ))}
        </nav>
        <p className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} {copy.copyright}
        </p>
      </div>
    </footer>
  );
}
