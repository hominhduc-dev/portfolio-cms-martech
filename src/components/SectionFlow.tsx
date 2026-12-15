"use client";

import { useEffect, useRef, type ReactNode } from "react";

export default function SectionFlow({ id, children }: { id: "services" | "journey"; children: ReactNode }) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!root.current || !("IntersectionObserver" in window)) return;
    const section = root.current;
    const items = section.querySelectorAll(id === "journey" ? ".journey-card" : ".service-heading, .service-card");
    const observer = new IntersectionObserver(entries => {
      let order = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (id === "journey" && entry.target instanceof HTMLElement) {
          entry.target.style.setProperty("--fly-delay", Math.min(order++, 3) * 150 + "ms");
        }
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      }
    });
    section.classList.add("flow-ready");
    items.forEach(item => observer.observe(item));
    return () => {
      observer.disconnect();
      section.classList.remove("flow-ready");
    };
  }, [id]);

  return (
    <section ref={root} id={id} className="py-16 sm:py-24 px-4 sm:px-6">
      {children}
    </section>
  );
}
