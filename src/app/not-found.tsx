// Next adds the noindex robots tag to not-found responses itself.
export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center studio">
      <div className="text-center">
        <h1 className="mb-4 text-8xl text-primary font-bold">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">This page could not be found.</p>
        <a href="/" className="action">
          Return to Home
        </a>
      </div>
    </div>
  );
};

