import { Fragment } from "react";
import { ArrowUpRight } from "lucide-react";

const NE_ARROW = /(\u2197[\uFE0E\uFE0F]?)/g;

export function NorthEastArrow({ className = "" }: { className?: string }) {
  return (
    <ArrowUpRight
      aria-hidden="true"
      strokeWidth={2}
      className={`inline-block h-[1em] w-[1em] shrink-0 align-[-0.14em] ${className}`.trim()}
    />
  );
}

/** Replaces Unicode ↗ with a crisp SVG arrow so iOS Safari never renders Apple Color Emoji. */
export function ArrowText({ text }: { text: string }) {
  if (!text.includes("\u2197")) return <>{text}</>;
  const parts = text.split(NE_ARROW);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("\u2197") ? (
          <NorthEastArrow key={i} />
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
