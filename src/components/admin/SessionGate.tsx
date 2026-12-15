"use client";

import { useEffect, useState } from "react";
import { getSession } from "@/lib/auth";

/**
 * Renders the admin UI only once the session cookie is confirmed. A missing or
 * expired session sends the browser to the login page (see apiFetch). Because
 * children render only on the client, browser-only editors are safe inside.
 */
export default function SessionGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getSession()
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-sm text-muted-foreground">
        Checking your session…
      </div>
    );
  }
  return <>{children}</>;
}
