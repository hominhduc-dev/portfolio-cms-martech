import type { ReactNode } from "react";

export default function SectionFlow({ id, children }: { id: "services" | "journey"; children: ReactNode }) {
  return (
    <section id={id} className="py-12 sm:py-24">
      {children}
    </section>
  );
}
