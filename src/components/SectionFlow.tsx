import type { ReactNode } from "react";

export default function SectionFlow({ id, children }: { id: "services" | "journey"; children: ReactNode }) {
  return (
    <section id={id} className="py-16 sm:py-24 px-4 sm:px-6">
      {children}
    </section>
  );
}
