import { defaultContent, initialDesign } from "@/lib/landing";

export default function Footer({
  copy = defaultContent,
  links = initialDesign.footer,
}) {
  return (
    <footer className="pt-10 pb-20 sm:py-12 px-4 sm:px-6 border-t border-primary/30">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center justify-between gap-4 sm:gap-6">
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
          <p className="text-sm text-muted-foreground mt-1">{copy.footerLine}</p>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-1">
          {links.map(({ href, label }, i) => (
            <a
              key={i}
              href={href}
              className="inline-flex min-h-[44px] items-center text-sm hover:text-primary"
            >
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
